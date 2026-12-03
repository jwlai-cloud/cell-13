// Property 27: A plain number never meets cellEqualsViaFormula
// **Validates: Requirements 7.3, 7.4, 7.5**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { checkObjectives } from '../../src/level/objectives';
import type { LevelSchema } from '../../src/level/schema';

const level: LevelSchema = {
  schemaVersion: 1,
  id: 'p27',
  name: 'P27',
  grid: { columns: 3, rows: 3 },
  initialCells: { A1: '4', B1: '7', C1: '9', A2: '2', B2: '6', C2: '4' },
  rooms: [{ id: 'c3', cell: 'C3', position: { col: 2, floor: 2 } }],
  guests: [],
  objectives: [{ kind: 'cellEqualsViaFormula', cell: 'C3', value: 13 }],
  storedSolution: [{ cell: 'C3', text: '=SUM(B1:B2)' }],
  notes: { opening: 'o', hint: 'h', solved: 's' },
};

function run(text: string) {
  const cells = new Map(Object.entries(level.initialCells));
  cells.set('C3', text);
  const result = evaluate(cells, level.grid);
  return { result, met: checkObjectives(level, result).allMet };
}

describe('Property 27: a plain number never meets cellEqualsViaFormula', () => {
  it('is unmet for any integer text, including the target value', () => {
    fc.assert(
      fc.property(fc.oneof(fc.integer({ min: 0, max: 999 }), fc.constant(13)), (n) => {
        expect(run(String(n)).met).toBe(false);
      }),
      { numRuns: 200 },
    );
  });

  it('for a reference or SUM it is met exactly when the value is 13 and there is no cycle', () => {
    const columns = ['A', 'B', 'C'];
    const address = fc.tuple(fc.constantFrom(...columns), fc.integer({ min: 1, max: 3 })).map(([c, r]) => `${c}${r}`);
    const formula = fc.oneof(
      address.map((a) => `=${a}`),
      fc.tuple(address, address).filter(([a, b]) => a[0] === b[0] || a[1] === b[1]).map(([a, b]) => `=SUM(${a}:${b})`),
    );
    fc.assert(
      fc.property(formula, (text) => {
        const { result, met } = run(text);
        const cyclic = result.diagnostics.some((d) => d.kind === 'cycle' && d.address === 'C3');
        const expected = result.values.get('C3') === 13 && !cyclic;
        expect(met).toBe(expected);
      }),
      { numRuns: 300 },
    );
  });
});
