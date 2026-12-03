import { describe, expect, it } from 'vitest';
import { createGameState, type Snapshot } from '../../../src/state/gameState';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';
import level4Text from '../../../levels/level-4.json?raw';

function start(index = 1) {
  const seen: Snapshot[] = [];
  const r = { render: (s: Snapshot) => seen.push(s) };
  const quiet = { render: () => undefined };
  const made = createGameState([level1Text, level2Text, level4Text], { ledger: r, hotel: quiet, audio: quiet, auditor: quiet }, { startLevelIndex: index });
  if (!made.ok) throw new Error(made.reason);
  return { game: made.game, seen };
}

describe('store: clickCell and setDraft (Mansion design E)', () => {
  it('setDraft fills the preview and changes no Cell, objective, note, touch or tick', () => {
    const { game } = start(1);
    const before = game.getSnapshot();
    game.setDraft('B1', '=A1');
    const after = game.getSnapshot();
    expect(after.scene.guide.preview).toMatchObject({ cell: 'B1', lit: true });
    expect(after.guide.draft).toEqual({ cell: 'B1', text: '=A1' });
    expect(game.getCellText('B1')).toBe('');
    expect(after.result).toBe(before.result);
    expect(after.objectives).toBe(before.objectives);
    expect(after.note).toBe(before.note);
    expect(after.touched).toBe(before.touched);
    expect(after.levelStartTick).toBe(before.levelStartTick);
    expect(after.scene.corridors).toBe(before.scene.corridors);
    game.setDraft('B1', null);
    expect(game.getSnapshot().scene.guide.preview).toBeNull();
  });

  it('a repeated Draft does not notify again', () => {
    const { game, seen } = start(1);
    game.setDraft('B1', '=A1');
    const n = seen.length;
    game.setDraft('B1', '=A1');
    expect(seen.length).toBe(n);
  });

  it('a commit clears the Draft preview', () => {
    const { game } = start(1);
    game.setDraft('B1', '=A1');
    game.commit('B1', '=A1');
    expect(game.getSnapshot().scene.guide.preview).toBeNull();
    expect(game.getSnapshot().guide.draft).toBeNull();
  });

  it('clickCell selects, works on the selected Cell too, and drops a Draft of another Cell', () => {
    const { game, seen } = start(1);
    game.clickCell('C3');
    expect(game.getSnapshot().selection).toBe('C3');
    const n = seen.length;
    game.clickCell('C3');
    expect(seen.length).toBe(n + 1);
    game.setDraft('C3', '5');
    game.clickCell('A1');
    expect(game.getSnapshot().guide.draft).toBeNull();
    game.clickCell('Z9');
    expect(game.getSnapshot().selection).toBe('A1');
  });

  it('the Snapshot carries the Level guide mode and buttons', () => {
    expect(start(0).game.getSnapshot().guide).toMatchObject({ mode: 'steps', hint: null, alert: null, draft: null });
    expect(start(0).game.getSnapshot().guide.buttons.map((b) => b.kind)).toContain('digit');
    expect(start(2).game.getSnapshot().guide.buttons.map((b) => b.kind)).toEqual(['=', 'SUM(', ')', 'backspace', 'enter']);
  });
});
