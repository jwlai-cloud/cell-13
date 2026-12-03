// Level 6 "The Tower" (More rounds brief): SUM down a column, feeding another formula.
import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import { checkObjectives } from '../../../src/level/objectives';
import { loadLevelFromJson } from '../../../src/level/validate';
import level6Text from '../../../levels/level-6.json?raw';

const loaded = loadLevelFromJson(level6Text);
if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
const level = loaded.level;

function play(edits: Record<string, string>) {
  const cells = new Map(Object.entries({ ...level.initialCells, ...edits }));
  const result = evaluate(cells, level.grid);
  const report = checkObjectives(level, result);
  return { result, report, met: report.statuses.map((s) => s.met) };
}

describe('Level 6 "The Tower"', () => {
  it('adds the tower A1:A3 into B2 as 8', () => {
    const s = play({ B2: '=SUM(A1:A3)' });
    expect(s.result.values.get('B2')).toBe(8);
    expect(s.met).toEqual([true, false]);
  });

  it('sends the total and the cellar to the roof: C3 =SUM(B1:B2) gives 12 and solves the Level', () => {
    const s = play({ B2: '=SUM(A1:A3)', C3: '=SUM(B1:B2)' });
    expect(s.result.values.get('C3')).toBe(12);
    expect(s.report.allMet).toBe(true);
  });

  it('also accepts =SUM(B1:B3) on the roof, since B3 is empty', () => {
    expect(play({ B2: '=SUM(A1:A3)', C3: '=SUM(B1:B3)' }).report.allMet).toBe(true);
  });

  it('needs the tower first: C3 cannot reach 12 while B2 is empty', () => {
    expect(play({ C3: '=SUM(B1:B2)' }).met).toEqual([false, false]);
  });

  it('does not count typed numbers or a short tower', () => {
    expect(play({ B2: '8', C3: '12' }).met).toEqual([false, false]);
    expect(play({ B2: '=SUM(A1:A2)' }).met[0]).toBe(false);
    expect(play({ B2: '=SUM(A2:A3)' }).met[0]).toBe(false);
  });

  it('has a tidy answer only through references and SUM: no initial Cell holds 8 or 12', () => {
    for (const text of Object.values(level.initialCells)) expect(['8', '12']).not.toContain(text);
  });
});
