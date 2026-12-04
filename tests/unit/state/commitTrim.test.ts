// Spaces round committed text (handover 20, A5): `=A1 `, ` 5` and ` 13` behave exactly like the text
// without spaces, and a single space counts as an empty Cell.
import { describe, expect, it } from 'vitest';
import level1 from '../../../levels/level-1.json?raw';
import level2 from '../../../levels/level-2.json?raw';
import level8 from '../../../levels/level-8.json?raw';
import { createGameState, type GameState, type Renderers, type Snapshot } from '../../../src/state/gameState';

function start(levelIndex: number): { game: GameState; solved: Snapshot[] } {
  const none = { render: () => {} };
  const renderers: Renderers = { ledger: none, hotel: none, audio: none, auditor: none };
  const solved: Snapshot[] = [];
  const created = createGameState([level1, level2, level8], renderers, {
    startLevelIndex: levelIndex,
    now: () => 0,
    hooks: { onSolved: (s) => void solved.push(s) },
  });
  if (!created.ok) throw new Error(`level rejected at ${created.fieldPath}`);
  return { game: created.game, solved };
}

/** What a commit leaves behind that the Player can see. */
function outcome(levelIndex: number, cell: string, text: string) {
  const { game, solved } = start(levelIndex);
  game.commit(cell, text);
  const s = game.getSnapshot();
  return {
    cellText: game.getCellText(cell),
    value: s.result.values.get(cell) ?? 0,
    diagnostics: s.result.diagnostics.filter((d) => d.address === cell).map((d) => d.kind),
    allMet: s.objectives.allMet,
    solvedHooks: solved.length,
    note: s.note,
    alert: s.guide.alert,
    wrongTries: s.guide.wrongTries,
    easterEgg: s.scene.easterEggFlickerTick,
    corridors: s.scene.corridors.map((c) => `${c.fromRoomId}->${c.toRoomId}`),
  };
}

describe('commit trims the text first', () => {
  it('treats "=A1 " like "=A1": the corridor grows and Level 2 is solved', () => {
    const spaced = outcome(1, 'B1', '=A1 ');
    expect(spaced).toEqual(outcome(1, 'B1', '=A1'));
    expect(spaced.cellText).toBe('=A1');
    expect(spaced.diagnostics).toEqual([]);
    expect(spaced.allMet).toBe(true);
    expect(spaced.corridors.length).toBe(1);
  });

  it('treats " 5" like "5": the room lights and Level 1 is solved', () => {
    const spaced = outcome(0, 'B2', ' 5');
    expect(spaced).toEqual(outcome(0, 'B2', '5'));
    expect(spaced.cellText).toBe('5');
    expect(spaced.value).toBe(5);
    expect(spaced.allMet).toBe(true);
    expect(spaced.solvedHooks).toBe(1);
  });

  it('treats " 13" like "13": the Easter egg fires and a plain 13 still does not solve Level 8', () => {
    const spaced = outcome(2, 'C3', ' 13');
    expect(spaced).toEqual(outcome(2, 'C3', '13'));
    expect(spaced.cellText).toBe('13');
    expect(spaced.value).toBe(13);
    expect(spaced.easterEgg).toBe(1);
    expect(spaced.allMet).toBe(false);
  });

  it('treats a single space as an empty Cell', () => {
    const { game } = start(0);
    game.commit('B2', '5');
    game.commit('B2', ' ');
    const s = game.getSnapshot();
    expect(game.getCellText('B2')).toBe('');
    expect(s.result.values.get('B2') ?? 0).toBe(0);
    expect(s.result.diagnostics.filter((d) => d.address === 'B2')).toEqual([]);
    expect(outcome(0, 'B2', ' ')).toEqual(outcome(0, 'B2', ''));
  });
});
