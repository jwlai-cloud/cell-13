import { describe, expect, it } from 'vitest';
import level1 from '../../../levels/level-1.json?raw';
import level2 from '../../../levels/level-2.json?raw';
import {
  createGameState,
  START_SELECTION,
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
