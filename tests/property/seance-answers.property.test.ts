// Feature: rounds, Property 3: The Séance is solved exactly when the loop is gone and B2 totals 13
// **Validates: More rounds brief, Level 7 "The Séance"**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import level7Text from '../../levels/level-7.json?raw';

const loaded = loadLevelFromJson(level7Text);
if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
const level = loaded.level;

/** Row-1 ranges B2 can sum (the row the ghosts sit in). */
const ROW1 = [
  { text: 'A1:B1', cells: ['A1', 'B1'] },
  { text: 'B1:C1', cells: ['B1', 'C1'] },
  { text: 'A1:C1', cells: ['A1', 'B1', 'C1'] },
];

function run(b1: string | null, b2: string) {
  const cells = new Map(Object.entries({ ...level.initialCells, B2: b2 }));
  if (b1 === null) cells.delete('B1');
  else cells.set('B1', b1);
  const result = evaluate(cells, level.grid);
  return { result, report: checkObjectives(level, result) };
}

const b1Arb = fc.option(fc.integer({ min: 0, max: 999 }), { nil: null });

describe('Property 3 (rounds): The Séance', () => {
  it('with B1 cleared or a plain number, B2 =SUM over row 1 solves the Level exactly when the total is 13', () => {
    fc.assert(
      fc.property(b1Arb, fc.constantFrom(...ROW1), (b1, range) => {
        const { result, report } = run(b1 === null ? null : String(b1), `=SUM(${range.text})`);
        const value = (c: string): number => (c === 'B1' ? (b1 ?? 0) : Number(level.initialCells[c] ?? 0));
        const t = Math.min(999, range.cells.reduce((sum, c) => sum + value(c), 0));
        expect(result.cycleMembers).toEqual([]);
        expect(result.values.get('B2')).toBe(t);
        expect(report.allMet).toBe(t === 13);
      }),
      { numRuns: 200 },
    );
  });

  it('while B1 still sums its own row, nothing in B2 solves the Level', () => {
    fc.assert(
      fc.property(fc.constantFrom('=SUM(A1:C1)', '=SUM(A1:B1)', '=SUM(B1:C1)'), fc.constantFrom(...ROW1), (b1, range) => {
        const { result, report } = run(b1, `=SUM(${range.text})`);
        expect(result.cycleMembers).toContain('B1');
        expect(report.allMet).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  it('at least two different B2 formulas solve it', () => {
    const solving = new Set<string>();
    for (const b1 of [null, ...Array.from({ length: 14 }, (_, i) => i)]) {
      for (const range of ROW1) if (run(b1 === null ? null : String(b1), `=SUM(${range.text})`).report.allMet) solving.add(range.text);
    }
    expect(solving.size).toBeGreaterThanOrEqual(2);
  });
});
