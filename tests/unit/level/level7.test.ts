// Level 7 "The Séance" (More rounds brief): a loop hidden inside a SUM. B1 =SUM(A1:C1) counts itself.
import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import { checkObjectives } from '../../../src/level/objectives';
import { loadLevelFromJson } from '../../../src/level/validate';
import { hintFor } from '../../../src/guide/hints';
import { createGameState } from '../../../src/state/gameState';
import level7Text from '../../../levels/level-7.json?raw';

const loaded = loadLevelFromJson(level7Text);
if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
const level = loaded.level;

function play(edits: Record<string, string>) {
  const cells = new Map(Object.entries({ ...level.initialCells, ...edits }));
  for (const [k, v] of cells) if (v === '') cells.delete(k);
  const result = evaluate(cells, level.grid);
  const report = checkObjectives(level, result);
  return { result, report, met: report.statuses.map((s) => s.met) };
}

describe('Level 7 "The Séance"', () => {
  it('opens haunted: B1 is on a cycle because its SUM includes B1', () => {
    const s = play({});
    expect(s.result.cycleMembers).toContain('B1');
    expect(s.met).toEqual([false, false]);
  });

  it('opens the game haunted when the store starts on it', () => {
    const quiet = { render: () => undefined };
    const made = createGameState([level7Text], { ledger: quiet, hotel: quiet, audio: quiet, auditor: quiet });
    if (!made.ok) throw new Error(made.reason);
    expect(made.game.getSnapshot().scene.haunted.active).toBe(true);
  });

  it('a SUM in B2 is not enough while the loop is still there', () => {
    expect(play({ B2: '=SUM(A1:C1)' }).met).toEqual([false, false]);
  });

  it('has at least two answers', () => {
    const answers: Array<Record<string, string>> = [
      { B1: '', B2: '=SUM(A1:C1)' },
      { B1: '0', B2: '=SUM(A1:C1)' },
      { B1: '7', B2: '=SUM(A1:B1)' },
      { B1: '6', B2: '=SUM(B1:C1)' },
    ];
    for (const a of answers) expect(play(a).report.allMet, JSON.stringify(a)).toBe(true);
  });

  it('breaking the loop alone, or typing 13, does not solve it', () => {
    expect(play({ B1: '' }).met).toEqual([true, false]);
    expect(play({ B1: '', B2: '13' }).met).toEqual([true, false]);
    expect(play({ B1: '5', B2: '=SUM(A1:C1)' }).met).toEqual([true, false]);
  });

  it('Hint gives the nudge first, then the answer on the second press', () => {
    const first = hintFor(level.guide!.mode, 1, level.notes, level.guide!.answer);
    const second = hintFor(level.guide!.mode, 2, level.notes, level.guide!.answer);
    expect(first.startsWith('One room is counting itself.')).toBe(true);
    expect(first).not.toMatch(/=\s*[A-Za-z]/);
    expect(second).toContain('=SUM(A1:C1)');
  });
});
