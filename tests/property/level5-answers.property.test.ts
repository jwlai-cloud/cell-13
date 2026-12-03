// Property 28: Level 5 has at least two reference-and-SUM answers
// **Validates: Requirements 9.4, 9.5, 9.6**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import level5Text from '../../levels/level-5.json?raw';

const loaded = loadLevelFromJson(level5Text);
if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
const level = loaded.level;

const columns = ['A', 'B', 'C'];
const rows = [1, 2, 3];
type Range = { text: string; cells: string[] };
const ranges: Range[] = [];
for (const c of columns)
  for (let r1 = 1; r1 <= 3; r1++)
    for (let r2 = r1 + 1; r2 <= 3; r2++) {
      const cells = rows.filter((r) => r >= r1 && r <= r2).map((r) => `${c}${r}`);
      ranges.push({ text: `${c}${r1}:${c}${r2}`, cells });
    }
for (const r of rows)
  for (let c1 = 0; c1 < 3; c1++)
    for (let c2 = c1 + 1; c2 < 3; c2++) {
      const cells = columns.slice(c1, c2 + 1).map((c) => `${c}${r}`);
      ranges.push({ text: `${columns[c1]}${r}:${columns[c2]}${r}`, cells });
    }
const usable = ranges.filter((r) => !r.cells.includes('C3'));

function evalC3(text: string) {
  const cells = new Map(Object.entries(level.initialCells));
  cells.set('C3', text);
  const result = evaluate(cells, level.grid);
  return { result, report: checkObjectives(level, result) };
}

function total(range: Range): number {
  return Math.min(999, range.cells.reduce((sum, c) => sum + Number(level.initialCells[c] ?? 0), 0));
}

describe('Property 28: Level 5 answers', () => {
  it('SUM of any range outside C3 gives its total, and meets the objective exactly when the total is 13', () => {
    fc.assert(
      fc.property(fc.constantFrom(...usable), (range) => {
        const { result, report } = evalC3(`=SUM(${range.text})`);
        expect(result.values.get('C3')).toBe(total(range));
        expect(report.allMet).toBe(total(range) === 13);
      }),
      { numRuns: 100 },
    );
  });

  it('at least two ranges total 13 and no initial cell holds 13', () => {
    expect(usable.filter((r) => total(r) === 13).length).toBeGreaterThanOrEqual(2);
    for (const text of Object.values(level.initialCells)) expect(Number(text)).not.toBe(13);
  });
});
