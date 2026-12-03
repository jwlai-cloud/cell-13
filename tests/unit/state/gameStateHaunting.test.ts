import { describe, expect, it } from 'vitest';
import level1 from '../../../levels/level-1.json?raw';
import level2 from '../../../levels/level-2.json?raw';
import level8 from '../../../levels/level-8.json?raw';
import sandbox from '../../../levels/sandbox.json?raw';
import {
  createGameState,
  type GameState,
  type Renderers,
  type Snapshot,
} from '../../../src/state/gameState';

// A Level that opens haunted: three rooms in a loop. Any plain number in one Cell breaks it.
const LOOP_LEVEL = JSON.stringify({
  schemaVersion: 1,
  id: 'loop-test',
  name: 'Loop test',
  grid: { columns: 3, rows: 3 },
  initialCells: { A2: '=C2', B2: '=A2', C2: '=B2' },
  rooms: [
    { id: 'room-a2', cell: 'A2', position: { col: 0, floor: 1 } },
    { id: 'room-b2', cell: 'B2', position: { col: 1, floor: 1 } },
    { id: 'room-c2', cell: 'C2', position: { col: 2, floor: 1 } },
  ],
  guests: [{ id: 'ghost-a', roomId: 'room-a2', trait: 'hat' }],
  objectives: [
    { kind: 'noCycle' },
    { kind: 'roomsLit', roomIds: ['room-a2', 'room-b2', 'room-c2'] },
  ],
  storedSolution: [{ cell: 'C2', text: '5' }],
  notes: { opening: 'Open. Press Enter.', hint: 'Hint. Press Enter.', solved: 'Done. Click Next room.' },
});

// Level 1 with a finale flag: solving it goes straight to the end phase.
const FINALE_LEVEL = JSON.stringify({ ...JSON.parse(level1), id: 'finale-test', finale: 'thirteenthRoom' });

function make(texts: string[], options: Parameters<typeof createGameState>[2] = {}) {
  const snapshots: Snapshot[] = [];
  const renderers: Renderers = {
    ledger: { render: (s) => void snapshots.push(s) },
    hotel: { render: () => {} },
    audio: { render: () => {} },
    auditor: { render: () => {} },
  };
  const solved: Snapshot[] = [];
  const created = createGameState(texts, renderers, { ...options, hooks: { onSolved: (s) => void solved.push(s) } });
  if (!created.ok) throw new Error(`level rejected at ${created.fieldPath}: ${created.reason}`);
  return { game: created.game as GameState, solved, snapshots };
}

describe('start cell on every load', () => {
  it('selects the target Cell of the first unmet objective, so Level 2 starts on B1', () => {
    const { game } = make([level1, level2]);
    expect(game.getSnapshot().selection).toBe('B2');
    game.commit('B2', '5');
    game.completeLevel();
    expect(game.next()).toEqual({ ok: true });
    expect(game.getSnapshot().selection).toBe('B1');
  });

  it('selects B1 again on restart, even after the Player moved the selection', () => {
    const { game } = make([level2]);
    expect(game.getSnapshot().selection).toBe('B1');
    game.select('C3');
    game.restart();
    expect(game.getSnapshot().selection).toBe('B1');
  });

  it('starts a Level with no target (the loop) on B2', () => {
    const { game } = make([LOOP_LEVEL]);
    expect(game.getSnapshot().selection).toBe('B2');
  });

  it('raises levelStartTick on Level load, restart and Start', () => {
    const { game } = make([level1, level2], { startPhase: 'title' });
    const first = game.getSnapshot().levelStartTick;
    game.startPlaying();
    const afterStart = game.getSnapshot().levelStartTick;
    expect(afterStart).toBeGreaterThan(first);
    game.restart();
    const afterRestart = game.getSnapshot().levelStartTick;
    expect(afterRestart).toBeGreaterThan(afterStart);
    game.commit('B2', '5');
    game.completeLevel();
    game.next();
    expect(game.getSnapshot().levelStartTick).toBeGreaterThan(afterRestart);
  });

  it('does not raise levelStartTick on a commit or a selection', () => {
    const { game } = make([level1]);
    const tick = game.getSnapshot().levelStartTick;
    game.select('A1');
    game.commit('B2', '5');
    expect(game.getSnapshot().levelStartTick).toBe(tick);
  });
});

describe('haunting and the solved hook', () => {
  it('a Level that opens in a loop is haunted from the first snapshot', () => {
    const { game } = make([LOOP_LEVEL]);
    const s = game.getSnapshot();
    expect(s.scene.haunted.active).toBe(true);
    expect(s.scene.haunted.startTick).toBe(1);
    expect(s.scene.haunted.loopRoomIds).toEqual(['room-a2', 'room-b2', 'room-c2']);
  });

  it('breaking the loop ends the haunting, raises endTick and fires the solved hook once', () => {
    const { game, solved } = make([LOOP_LEVEL]);
    game.commit('C2', '5');
    const s = game.getSnapshot();
    expect(s.scene.haunted.active).toBe(false);
    expect(s.scene.haunted.endTick).toBe(1);
    expect(s.objectives.allMet).toBe(true);
    expect(solved).toHaveLength(1);
    game.commit('C2', '6');
    expect(solved).toHaveLength(1);
  });

  it('holds the solved hook while a loop haunts the hotel, then fires when it ends', () => {
    const { game, solved } = make([level1]);
    game.commit('A1', '=C1');
    game.commit('C1', '=A1');
    expect(game.getSnapshot().scene.haunted.active).toBe(true);
    game.commit('B2', '5');
    expect(game.getSnapshot().objectives.allMet).toBe(true);
    expect(solved).toHaveLength(0);
    game.commit('C1', '3');
    expect(game.getSnapshot().scene.haunted.active).toBe(false);
    expect(solved).toHaveLength(1);
  });

  it('forceHaunted shows the haunting until the first commit, then ends it', () => {
    const { game } = make([level1], { forceHaunted: true });
    const s = game.getSnapshot();
    expect(s.scene.haunted.active).toBe(true);
    expect(s.scene.haunted.startTick).toBe(1);
    expect(s.scene.haunted.loopRoomIds).toEqual(['room-b2']);
    game.commit('A1', '2');
    const after = game.getSnapshot();
    expect(after.scene.haunted.active).toBe(false);
    expect(after.scene.haunted.endTick).toBe(1);
  });

  it('without forceHaunted a calm Level never haunts', () => {
    const { game } = make([level1]);
    expect(game.getSnapshot().scene.haunted).toMatchObject({ active: false, startTick: 0, endTick: 0 });
  });
});

describe('finale and the solved flow event', () => {
  it('a Level with a finale goes from playing straight to the end phase', () => {
    const { game } = make([FINALE_LEVEL]);
    game.commit('B2', '5');
    expect(game.getSnapshot().scene.finale).toEqual({ kind: 'thirteenthRoom', active: true });
    game.completeLevel();
    expect(game.getSnapshot().phase).toBe('end');
  });

  it('a Level without a finale goes to the complete phase', () => {
    const { game } = make([level1]);
    game.commit('B2', '5');
    game.completeLevel();
    expect(game.getSnapshot().phase).toBe('complete');
  });
});

describe('Level 5 ending (Haunting 10.6, 10.7, 10.8)', () => {
  it('solves into the end phase without a Complete_Card, and nothing advances by itself', () => {
    const { game, solved } = make([level8], { sandboxText: sandbox });
    expect(game.getSnapshot().scene.finale).toEqual({ kind: 'thirteenthRoom', active: false });
    game.commit('C3', '13');
    expect(game.getSnapshot().scene.finale.active).toBe(false);
    expect(solved).toHaveLength(0);
    game.commit('C3', '=SUM(B1:B2)');
    expect(game.getSnapshot().scene.finale.active).toBe(true);
    expect(solved).toHaveLength(1);
    expect(game.getSnapshot().phase).toBe('playing');
    game.completeLevel();
    expect(game.getSnapshot().phase).toBe('end');
    expect(game.next()).toEqual({ ok: false, reason: 'not-available' });
  });

  it('plays again from the end phase: back to Level 1 of the run, no finale, no haunting', () => {
    const { game } = make([level8], { sandboxText: sandbox });
    game.commit('C3', '=SUM(B1:B2)');
    game.completeLevel();
    expect(game.startSandbox()).toEqual({ ok: false, reason: 'not-available' });
    expect(game.playAgain()).toEqual({ ok: true });
    const s = game.getSnapshot();
    expect(s.phase).toBe('playing');
    expect(s.level.id).toBe('level-8');
    expect(s.objectives.allMet).toBe(false);
    expect(s.scene.finale.active).toBe(false);
    expect(s.scene.haunted.active).toBe(false);
  });

  it('opens the sandbox from the title with no finale, so the room and the figure are gone', () => {
    const { game } = make([level8], { sandboxText: sandbox, startPhase: 'title' });
    expect(game.startSandbox()).toEqual({ ok: true });
    const s = game.getSnapshot();
    expect(s.phase).toBe('sandbox');
    expect(s.level.finale).toBeUndefined();
    expect(s.scene.finale).toEqual({ kind: null, active: false });
    expect(s.scene.haunted.active).toBe(false);
    expect(s.level.grid).toEqual({ columns: 6, rows: 6 });
  });

  it('starts solved (debug) with the finale active and no solved hook', () => {
    const { game, solved } = make([level8], { solved: true });
    expect(game.getSnapshot().scene.finale.active).toBe(true);
    expect(solved).toHaveLength(0);
  });
});
