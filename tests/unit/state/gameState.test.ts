import { describe, expect, it } from 'vitest';
import level1 from '../../../levels/level-1.json?raw';
import level2 from '../../../levels/level-2.json?raw';
import level4 from '../../../levels/level-4.json?raw';
import sandbox from '../../../levels/sandbox.json?raw';
import {
  createGameState,
  START_SELECTION,
  levelStampText,
  type GameState,
  type Renderers,
  type Snapshot,
} from '../../../src/state/gameState';


// Fake renderers record every Snapshot they receive. They stand in for the real Ledger, Hotel,
// Audio engine and Night Auditor.
function makeFakes() {
  const calls = { ledger: [] as Snapshot[], hotel: [] as Snapshot[], audio: [] as Snapshot[], auditor: [] as Snapshot[] };
  const renderers: Renderers = {
    ledger: { render: (s) => void calls.ledger.push(s) },
    hotel: { render: (s) => void calls.hotel.push(s) },
    audio: { render: (s) => void calls.audio.push(s) },
    auditor: { render: (s) => void calls.auditor.push(s) },
  };
  return { calls, renderers };
}

function start() {
  const fakes = makeFakes();
  const created = createGameState([level1, level2], fakes.renderers);
  if (!created.ok) throw new Error(`level rejected at ${created.fieldPath}`);
  return { ...fakes, game: created.game as GameState };
}

describe('createGameState', () => {
  it('opens on Level 1 with B2 selected and the opening note, and renders every renderer once', () => {
    const { game, calls } = start();
    const s = game.getSnapshot();
    expect(s.level.id).toBe('level-1');
    expect(s.levelIndex).toBe(0);
    expect(s.selection).toBe(START_SELECTION);
    expect(s.selection).toBe('B2');
    expect(s.note).toBe(s.level.notes.opening);
    expect(s.scene.rooms.every((r) => !r.lit)).toBe(true);
    for (const list of Object.values(calls)) expect(list).toHaveLength(1);
  });

  it('commit runs evaluate, objectives and scene state, then notifies all four renderers', () => {
    const { game, calls } = start();
    game.commit('B2', '5');
    const s = game.getSnapshot();
    expect(s.result.values.get('B2')).toBe(5);
    expect(s.objectives.allMet).toBe(true);
    expect(s.scene.rooms[0]).toMatchObject({ roomId: 'room-b2', lit: true, value: 5 });
    expect(s.scene.levelComplete).toBe(true);
    for (const list of Object.values(calls)) {
      expect(list).toHaveLength(2);
      expect(list[1]).toBe(s);
    }
    expect(game.getCellText('B2')).toBe('5');
  });

  it('returns the Room to dark when the Cell is cleared or set to 0', () => {
    const { game } = start();
    game.commit('B2', '5');
    game.commit('B2', '0');
    expect(game.getSnapshot().scene.rooms[0]!.lit).toBe(false);
    game.commit('B2', '5');
    game.commit('B2', '');
    expect(game.getSnapshot().scene.rooms[0]!.lit).toBe(false);
    expect(game.getCellText('B2')).toBe('');
  });

  it('reports diagnostics for invalid text without throwing', () => {
    const { game } = start();
    game.commit('B2', '-3');
    const s = game.getSnapshot();
    expect(s.result.diagnostics.some((d) => d.address === 'B2')).toBe(true);
    expect(s.scene.rooms[0]!.lit).toBe(false);
  });

  it('ignores commits and selections outside the grid', () => {
    const { game, calls } = start();
    game.commit('Z9', '5');
    game.select('F6');
    game.select('nonsense');
    expect(game.getSnapshot().selection).toBe('B2');
    expect(calls.hotel).toHaveLength(1);
  });

  it('select moves the selection and notifies without re-evaluating cell text', () => {
    const { game, calls } = start();
    const before = game.getSnapshot().result;
    game.select('A1');
    const s = game.getSnapshot();
    expect(s.selection).toBe('A1');
    expect(s.result).toBe(before);
    expect(calls.ledger).toHaveLength(2);
  });

  it('holds the reduced-motion and mute flags and passes them to renderers', () => {
    const { game, calls } = start();
    expect(game.getSnapshot()).toMatchObject({ reducedMotion: false, muted: false });
    game.setReducedMotion(true);
    game.setMuted(true);
    expect(calls.hotel.at(-1)).toMatchObject({ reducedMotion: true, muted: true });
  });

  it('honours the initial flags from options', () => {
    const fakes = makeFakes();
    const created = createGameState([level1], fakes.renderers, { reducedMotion: true });
    expect(created.ok && created.game.getSnapshot().reducedMotion).toBe(true);
  });

  it('never gives renderers raw cell text', () => {
    const { game } = start();
    game.commit('B2', '5');
    expect(JSON.stringify(Object.keys(game.getSnapshot()))).not.toContain('cellTexts');
  });

  it('rejects an invalid Level with the exact field path instead of throwing', () => {
    const bad = JSON.parse(level1) as { rooms: Array<{ cell: string }> };
    bad.rooms[0]!.cell = 'Z9';
    const { renderers, calls } = makeFakes();
    const created = createGameState([JSON.stringify(bad)], renderers);
    expect(created.ok).toBe(false);
    if (!created.ok) expect(created.fieldPath).toBe('rooms[0].cell');
    expect(calls.hotel).toHaveLength(0);
  });
});

describe('Level progression', () => {
  function startWithHook() {
    const fakes = makeFakes();
    const solved: Snapshot[] = [];
    const created = createGameState([level1, level2], fakes.renderers, {
      hooks: { onSolved: (s) => void solved.push(s) },
    });
    if (!created.ok) throw new Error(`level rejected at ${created.fieldPath}`);
    return { ...fakes, solved, game: created.game as GameState };
  }

  it('fires onSolved once when the objective is met, not on every later commit', () => {
    const { game, solved } = startWithHook();
    game.commit('B2', '5');
    game.commit('B2', '6');
    expect(solved).toHaveLength(1);
    expect(solved[0]!.level.id).toBe('level-1');
  });

  it('does not fire onSolved for a Level that starts already solved', () => {
    const fakes = makeFakes();
    const solved: Snapshot[] = [];
    const created = createGameState([level1, level2], fakes.renderers, {
      solved: true,
      hooks: { onSolved: (s) => void solved.push(s) },
    });
    expect(created.ok).toBe(true);
    expect(solved).toHaveLength(0);
  });

  it('advances to Level 2: cells reset to initialCells, start cell B1 selected, opening note shown, renderers notified', () => {
    const { game, calls } = startWithHook();
    game.commit('B2', '5');
    game.select('C3');
    const before = calls.hotel.length;
    expect(game.advance()).toEqual({ ok: true });
    const s = game.getSnapshot();
    expect(s.level.id).toBe('level-2');
    expect(s.levelIndex).toBe(1);
    expect(s.selection).toBe('B1');
    expect(s.note).toBe(s.level.notes.opening);
    expect(game.getCellText('B2')).toBe('');
    expect(game.getCellText('A1')).toBe('7');
    expect(s.objectives.allMet).toBe(false);
    expect(calls.hotel).toHaveLength(before + 1);
  });

  it('Level 2 solved fires the hook and stays on its solved state: advance declines, no ending', () => {
    const { game, solved } = startWithHook();
    game.advance();
    game.commit('B1', '=A1');
    expect(solved.map((s) => s.level.id)).toEqual(['level-2']);
    expect(game.advance()).toEqual({ ok: false, reason: 'last-level' });
    const s = game.getSnapshot();
    expect(s.level.id).toBe('level-2');
    expect(s.objectives.allMet).toBe(true);
  });

  it('refuses to advance into an invalid Level and names the field, keeping the current Level', () => {
    const bad = JSON.parse(level2) as { rooms: Array<{ cell: string }> };
    bad.rooms[1]!.cell = 'Z9';
    const fakes = makeFakes();
    const created = createGameState([level1, JSON.stringify(bad)], fakes.renderers);
    if (!created.ok) throw new Error('level 1 should load');
    const result = created.game.advance();
    expect(result.ok).toBe(false);
    if (!result.ok && 'fieldPath' in result) expect(result.fieldPath).toBe('rooms[1].cell');
    expect(created.game.getSnapshot().level.id).toBe('level-1');
  });
});

describe('levelStampText', () => {
  it('names the exact field and the reason', () => {
    expect(levelStampText('rooms[1].cell', 'outside the grid')).toBe(
      'Level rejected at rooms[1].cell: outside the grid',
    );
  });

  it('names the file when there is no field path', () => {
    expect(levelStampText('', 'not valid JSON')).toBe('Level rejected at (file): not valid JSON');
  });

describe('snapshot goal list (Requirements 3.2, 3.4)', () => {
  it('carries the goal list, level count and phase', () => {
    const { game } = start();
    const s = game.getSnapshot();
    expect(s.goals.levelNumber).toBe(1);
    expect(s.goals.levelCount).toBe(2);
    expect(s.levelCount).toBe(2);
    expect(s.phase).toBe('playing');
    expect(s.goals.levelName).toBe('Lights On');
    expect(s.goals.items).toHaveLength(s.level.objectives.length);
    expect(s.goals.items.every((item) => !item.done)).toBe(true);
  });

  it('ticks an item exactly when its objective is met and unticks it again', () => {
    const { game } = start();
    game.commit('B2', '5');
    expect(game.getSnapshot().goals.items.map((i) => i.done)).toEqual(
      game.getSnapshot().objectives.statuses.map((st) => st.met),
    );
    expect(game.getSnapshot().goals.allDone).toBe(true);
    game.commit('B2', '');
    expect(game.getSnapshot().goals.allDone).toBe(false);
  });

  it('follows the Level when it advances', () => {
    const { game } = start();
    game.advance();
    const s = game.getSnapshot();
    expect(s.goals.levelNumber).toBe(2);
    expect(s.goals.levelName).toBe('The Corridor');
  });
});
});

describe('touch', () => {
  it('records a typed Cell once and notifies', () => {
    const { game, calls } = start();
    expect(game.getSnapshot().touched.size).toBe(0);
    game.touch('B2');
    expect([...game.getSnapshot().touched]).toEqual(['B2']);
    expect(calls.ledger).toHaveLength(2);
    game.touch('B2');
    expect(calls.ledger).toHaveLength(2);
  });

  it('ignores addresses outside the Grid and clears on the next Level', () => {
    const { game } = start();
    game.touch('Z9');
    expect(game.getSnapshot().touched.size).toBe(0);
    game.touch('B2');
    game.commit('B2', '5');
    expect([...game.getSnapshot().touched]).toEqual(['B2']);
    game.advance();
    expect(game.getSnapshot().touched.size).toBe(0);
  });
});

describe('phase and startPlaying', () => {
  function startAt(startPhase?: 'title' | 'playing') {
    const fakes = makeFakes();
    const created = createGameState([level1, level2], fakes.renderers, startPhase ? { startPhase } : {});
    if (!created.ok) throw new Error('rejected');
    return { game: created.game, calls: fakes.calls };
  }

  it('starts in playing by default and in title when asked', () => {
    expect(startAt().game.getSnapshot().phase).toBe('playing');
    expect(startAt('title').game.getSnapshot().phase).toBe('title');
  });

  it('startPlaying moves title to playing, selects B2 and notifies every renderer', () => {
    const { game, calls } = startAt('title');
    game.select('C3');
    const before = calls.ledger.length;
    game.startPlaying();
    const s = game.getSnapshot();
    expect(s.phase).toBe('playing');
    expect(s.selection).toBe('B2');
    expect(calls.ledger).toHaveLength(before + 1);
    expect(calls.hotel).toHaveLength(before + 1);
  });

  it('startPlaying does nothing when not on the title', () => {
    const { game, calls } = startAt();
    const before = calls.ledger.length;
    game.startPlaying();
    expect(calls.ledger).toHaveLength(before);
    expect(game.getSnapshot().phase).toBe('playing');
  });
});

describe('complete, end and sandbox flow', () => {
  function startFlow(texts: string[] = [level1, level2]) {
    const fakes = makeFakes();
    const solved: Snapshot[] = [];
    const created = createGameState(texts, fakes.renderers, {
      sandboxText: sandbox,
      hooks: { onSolved: (s) => void solved.push(s) },
    });
    if (!created.ok) throw new Error(`level rejected at ${created.fieldPath}`);
    return { ...fakes, solved, game: created.game as GameState };
  }

  it('does not advance by itself when a Level is solved', () => {
    const { game, solved } = startFlow();
    game.commit('B2', '5');
    expect(solved).toHaveLength(1);
    const s = game.getSnapshot();
    expect(s.level.id).toBe('level-1');
    expect(s.phase).toBe('playing');
  });

  it('completeLevel moves playing to complete and notifies; it does nothing twice', () => {
    const { game, calls } = startFlow();
    game.commit('B2', '5');
    const before = calls.ledger.length;
    game.completeLevel();
    expect(game.getSnapshot().phase).toBe('complete');
    expect(calls.ledger).toHaveLength(before + 1);
    game.completeLevel();
    expect(calls.ledger).toHaveLength(before + 1);
  });

  it('next loads the next Level and returns to playing', () => {
    const { game } = startFlow();
    game.commit('B2', '5');
    game.completeLevel();
    expect(game.next()).toEqual({ ok: true });
    const s = game.getSnapshot();
    expect(s.level.id).toBe('level-2');
    expect(s.phase).toBe('playing');
    expect(s.note).toBe(s.level.notes.opening);
  });

  it('next is refused outside the complete phase', () => {
    const { game } = startFlow();
    expect(game.next()).toEqual({ ok: false, reason: 'not-available' });
    expect(game.getSnapshot().level.id).toBe('level-1');
  });

  it('after the last Level, next goes to the end phase and the Level stays', () => {
    const { game } = startFlow();
    game.advance();
    game.commit('B1', '=A1');
    game.completeLevel();
    expect(game.next()).toEqual({ ok: true });
    expect(game.getSnapshot().phase).toBe('end');
    expect(game.getSnapshot().level.id).toBe('level-2');
  });

  it('startSandbox loads the 6 by 6 sandbox from the title (the Free play link), with Free play and no objectives', () => {
    const fakes = makeFakes();
    const created = createGameState([level1, level2], fakes.renderers, { sandboxText: sandbox, startPhase: 'title' });
    if (!created.ok) throw new Error('rejected');
    const game = created.game;
    expect(game.startSandbox()).toEqual({ ok: true });
    const s = game.getSnapshot();
    expect(s.phase).toBe('sandbox');
    expect(s.level.id).toBe('sandbox');
    expect(s.level.grid).toEqual({ columns: 6, rows: 6 });
    expect(s.selection).toBe('B2');
    expect(s.goals.levelNumber).toBeNull();
    expect(s.goals.items).toEqual([]);
    expect(s.levelCount).toBe(2);
    expect(s.objectives.allMet).toBe(false);
    expect(s.scene.levelComplete).toBe(false);
  });

  it('the sandbox lights rooms and never completes', () => {
    const fakes = makeFakes();
    const solved: Snapshot[] = [];
    const created = createGameState([level1], fakes.renderers, {
      sandboxText: sandbox,
      startPhase: 'title',
      hooks: { onSolved: (s) => void solved.push(s) },
    });
    if (!created.ok) throw new Error('rejected');
    const game = created.game;
    game.startSandbox();
    game.commit('C4', '9');
    expect(game.getSnapshot().scene.rooms.find((r) => r.roomId === 'room-c4')?.lit).toBe(true);
    expect(solved).toHaveLength(0);
    expect(game.getSnapshot().phase).toBe('sandbox');
  });

  it('startSandbox is refused in play and on the end card (handover 18: the end card has no sandbox)', () => {
    const { game } = startFlow();
    expect(game.startSandbox()).toEqual({ ok: false, reason: 'not-available' });
    game.commit('B2', '5');
    game.completeLevel();
    game.next();
    game.commit('B1', '=A1');
    game.completeLevel();
    game.next();
    expect(game.getSnapshot().phase).toBe('end');
    expect(game.startSandbox()).toEqual({ ok: false, reason: 'not-available' });
    expect(game.getSnapshot().phase).toBe('end');
  });

  it('startSandbox reports an invalid sandbox file and stays on the title', () => {
    const fakes = makeFakes();
    const bad = JSON.parse(sandbox) as { rooms: Array<{ cell: string }> };
    bad.rooms[0]!.cell = 'Z9';
    const created = createGameState([level1], fakes.renderers, { sandboxText: JSON.stringify(bad), startPhase: 'title' });
    if (!created.ok) throw new Error('rejected');
    const result = created.game.startSandbox();
    expect(result.ok).toBe(false);
    if (!result.ok && 'fieldPath' in result) expect(result.fieldPath).toBe('rooms[0].cell');
    expect(created.game.getSnapshot().phase).toBe('title');
  });

  it('playAgain goes from the end card back to Level 1 in play, with fresh Cells and the Stars reset', () => {
    const { game } = startFlow();
    expect(game.playAgain()).toEqual({ ok: false, reason: 'not-available' });
    game.commit('B2', '5');
    game.completeLevel();
    game.next();
    game.commit('B1', '=A1');
    game.completeLevel();
    game.next();
    expect(game.getSnapshot().phase).toBe('end');
    expect(game.getSnapshot().guide.total.stars).toBeGreaterThan(0);
    expect(game.playAgain()).toEqual({ ok: true });
    const s = game.getSnapshot();
    expect(s.phase).toBe('playing');
    expect(s.level.id).toBe('level-1');
    expect(s.levelIndex).toBe(0);
    expect(game.getCellText('B2')).toBe('');
    expect(s.objectives.allMet).toBe(false);
    expect(s.guide.total).toEqual({ stars: 0, max: 6 });
    expect(s.guide.lastStars).toBeNull();
    expect(s.goals.levelNumber).toBe(1);
  });

  it('after playAgain the Level can be solved again and the solved hook fires again', () => {
    const { game, solved } = startFlow([level1]);
    game.commit('B2', '5');
    game.completeLevel();
    game.next();
    expect(game.getSnapshot().phase).toBe('end');
    game.playAgain();
    game.commit('B2', '5');
    expect(solved).toHaveLength(2);
    expect(game.getSnapshot().guide.total.stars).toBeGreaterThan(0);
  });

  it('restart resets the Cells, selection and note and keeps the phase', () => {
    const { game, calls } = startFlow();
    game.commit('B2', '5');
    game.select('C3');
    game.touch('C3');
    const before = calls.hotel.length;
    game.restart();
    const s = game.getSnapshot();
    expect(game.getCellText('B2')).toBe('');
    expect(s.selection).toBe('B2');
    expect(s.note).toBe(s.level.notes.opening);
    expect(s.touched.size).toBe(0);
    expect(s.objectives.allMet).toBe(false);
    expect(s.phase).toBe('playing');
    expect(calls.hotel).toHaveLength(before + 1);
  });

  it('after restart the Level can be solved and fires the solved hook again', () => {
    const { game, solved } = startFlow();
    game.commit('B2', '5');
    game.restart();
    game.commit('B2', '7');
    expect(solved).toHaveLength(2);
  });

  it('restart does nothing on the complete phase', () => {
    const { game } = startFlow();
    game.commit('B2', '5');
    game.completeLevel();
    game.restart();
    expect(game.getCellText('B2')).toBe('5');
  });
});

describe('target pulse, hint and restart (Requirements 4.1 to 4.4, 6.12)', () => {
  function startPlay() {
    const fakes = makeFakes();
    const created = createGameState([level1, level2], fakes.renderers, { sandboxText: sandbox });
    if (!created.ok) throw new Error(`level rejected at ${created.fieldPath}`);
    return { ...fakes, game: created.game as GameState };
  }

  it('pulses the target Cell from the start of Level 1', () => {
    const { game } = startPlay();
    expect(game.getSnapshot().targetCell).toBe('B2');
  });

  it('stops pulsing on the first type', () => {
    const { game } = startPlay();
    game.touch('B2');
    expect(game.getSnapshot().targetCell).toBeNull();
  });

  it('stops pulsing on a commit even without a prior touch', () => {
    const { game } = startPlay();
    game.commit('B2', '0');
    expect(game.getSnapshot().targetCell).toBeNull();
  });

  it('pulses the next target on Level 2 and again after restart', () => {
    const { game } = startPlay();
    game.commit('B2', '5');
    game.advance();
    expect(game.getSnapshot().targetCell).toBe('B1');
    game.touch('B1');
    expect(game.getSnapshot().targetCell).toBeNull();
    game.restart();
    expect(game.getSnapshot().targetCell).toBe('B1');
  });

  it('showHint writes the Level hint note at once', () => {
    const { game, calls } = startPlay();
    const before = calls.auditor.length;
    game.showHint();
    const s = game.getSnapshot();
    expect(s.note).toBe(s.level.notes.hint);
    expect(calls.auditor).toHaveLength(before + 1);
  });

  it('restart shows the opening note again after a hint', () => {
    const { game } = startPlay();
    game.showHint();
    game.restart();
    const s = game.getSnapshot();
    expect(s.note).toBe(s.level.notes.opening);
    expect(s.selection).toBe('B2');
  });

  it('has no target Cell in the sandbox', () => {
    const fakes = makeFakes();
    const created = createGameState([level1, level2], fakes.renderers, { sandboxText: sandbox, startPhase: 'title' });
    if (!created.ok) throw new Error('rejected');
    const game = created.game;
    game.startSandbox();
    expect(game.getSnapshot().phase).toBe('sandbox');
    expect(game.getSnapshot().targetCell).toBeNull();
  });
});

describe('invalid commits (Charm 13)', () => {
  it('raises the invalid tick and names the Room when a commit leaves a parse diagnostic on the Cell', () => {
    const { game } = start();
    expect(game.getSnapshot().scene.invalid).toEqual({ tick: 0, roomId: null });
    game.commit('B2', 'abc');
    const roomId = game.getSnapshot().level.rooms.find((r) => r.cell === 'B2')?.id ?? null;
    expect(game.getSnapshot().scene.invalid).toEqual({ tick: 1, roomId });
    game.commit('B2', '-4');
    expect(game.getSnapshot().scene.invalid.tick).toBe(2);
  });

  it('raises the tick for a range diagnostic and gives roomId null for a Cell without a Room', () => {
    const { game } = start();
    game.commit('A1', '=Z9');
    expect(game.getSnapshot().scene.invalid).toEqual({ tick: 1, roomId: null });
  });

  it('keeps the tick for valid commits, empty commits, selecting and restarting', () => {
    const { game } = start();
    game.commit('B2', 'abc');
    game.commit('B2', '5');
    game.commit('B2', '');
    game.select('A1');
    game.restart();
    expect(game.getSnapshot().scene.invalid.tick).toBe(1);
  });
});



describe('Level 3 plays through to the Complete_Card and the End_Card (Charm 20.8, 20.13)', () => {
  it('seats the three Guests on =SUM(A1:C1), completes, then ends after the last Level', () => {
    const fakes = makeFakes();
    const created = createGameState([level1, level2, level4], fakes.renderers, { sandboxText: sandbox });
    if (!created.ok) throw new Error(`level rejected at ${created.fieldPath}`);
    const game = created.game as GameState;
    game.commit('B2', '5');
    game.completeLevel();
    expect(game.next()).toEqual({ ok: true });
    game.commit('B1', '=A1');
    game.completeLevel();
    expect(game.next()).toEqual({ ok: true });
    expect(game.getSnapshot().level.id).toBe('level-4');

    // A plain number equal to the total widens nothing and seats nobody.
    game.commit('B2', '20');
    let s = game.getSnapshot();
    expect(s.scene.levelComplete).toBe(false);
    expect(s.scene.guests.every((g) => g.seat === -1)).toBe(true);
    expect(s.scene.rooms.find((r) => r.roomId === 'dining')!.seats).toBe(0);

    game.commit('B2', '=SUM(A1:C1)');
    s = game.getSnapshot();
    expect(s.scene.levelComplete).toBe(true);
    expect(s.scene.rooms.find((r) => r.roomId === 'dining')).toMatchObject({ lit: true, value: 20, seats: 3 });
    expect(s.scene.guests.map((g) => [g.roomId, g.seat])).toEqual([['dining', 0], ['dining', 1], ['dining', 2]]);

    game.completeLevel();
    expect(game.getSnapshot().phase).toBe('complete');
    expect(game.next()).toEqual({ ok: true });
    expect(game.getSnapshot().phase).toBe('end');
    expect(game.getSnapshot().level.id).toBe('level-4');
  });
});
