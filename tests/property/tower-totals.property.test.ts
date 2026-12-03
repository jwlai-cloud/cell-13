// Feature: rounds, Property 2: The Tower goals are met exactly when the SUM totals are 8 and 12
// **Validates: More rounds brief, Level 6 "The Tower"**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import level6Text from '../../levels/level-6.json?raw';

const loaded = loadLevelFromJson(level6Text);
if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
const level = loaded.level;

type Range = { text: string; cells: string[] };
const columns = ['A', 'B', 'C'];
const ranges: Range[] = [];
for (const c of columns)
  for (let r1 = 1; r1 <= 3; r1++)
    for (let r2 = r1 + 1; r2 <= 3; r2++) {
      const cells = [1, 2, 3].filter((r) => r >= r1 && r <= r2).map((r) => `${c}${r}`);
      ranges.push({ text: `${c}${r1}:${c}${r2}`, cells });
    }
for (let r = 1; r <= 3; r++)
  for (let c1 = 0; c1 < 3; c1++)
    for (let c2 = c1 + 1; c2 < 3; c2++) {
      const cells = columns.slice(c1, c2 + 1).map((c) => `${c}${r}`);
      ranges.push({ text: `${columns[c1]}${r}:${columns[c2]}${r}`, cells });
    }

const SOLVED_B2 = '=SUM(A1:A3)';

function run(b2: string, c3: string | null) {
  const cells = new Map(Object.entries({ ...level.initialCells, B2: b2 }));
  if (c3 !== null) cells.set('C3', c3);
  const result = evaluate(cells, level.grid);
  return { result, met: checkObjectives(level, result).statuses.map((s) => s.met) };
}

/** Totals with B2 solved (8); a range touching the summing Cell itself is a cycle and totals nothing. */
function total(range: Range, self: string, b2Value: number): number | null {
  if (range.cells.includes(self)) return null;
  const value = (c: string): number => (c === 'B2' ? b2Value : Number(level.initialCells[c] ?? 0));
  return Math.min(999, range.cells.reduce((sum, c) => sum + value(c), 0));
}

describe('Property 2 (rounds): The Tower totals', () => {
  it('B2 meets the first goal exactly when its SUM totals 8', () => {
    fc.assert(
      fc.property(fc.constantFrom(...ranges), (range) => {
        const { result, met } = run(`=SUM(${range.text})`, null);
        const t = total(range, 'B2', 0);
        if (t !== null) expect(result.values.get('B2')).toBe(t);
        expect(met[0]).toBe(t === 8);
      }),
      { numRuns: 100 },
    );
  });

  it('with the tower in B2, C3 meets the second goal exactly when its SUM totals 12', () => {
    fc.assert(
      fc.property(fc.constantFrom(...ranges), (range) => {
        const { result, met } = run(SOLVED_B2, `=SUM(${range.text})`);
        const t = total(range, 'C3', 8);
        if (t !== null) expect(result.values.get('C3')).toBe(t);
        expect(met[1]).toBe(t === 12);
        expect(met[0]).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it('a typed number never meets either goal', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 999 }), fc.integer({ min: 0, max: 999 }), (b2, c3) => {
        const { met } = run(String(b2), String(c3));
        expect(met).toEqual([false, false]);
      }),
      { numRuns: 100 },
    );
  });
});
