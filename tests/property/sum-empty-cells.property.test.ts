// Property 14: Empty Cells count as zero in a SUM
// **Validates: Requirements 19.7**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import type { CellAddress } from '../../src/evaluator/types';

const grid = { columns: 6, rows: 6 };
const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F'];

// Row 1 range A1..<last>, with some Cells empty; the SUM sits in A2.
const scenarioArb = fc
  .integer({ min: 1, max: 5 })
  .chain((length) =>
    fc.tuple(
      fc.constant(length),
      fc.array(fc.integer({ min: 0, max: 999 }), { minLength: length, maxLength: length }),
      fc.array(fc.boolean(), { minLength: length, maxLength: length }),
    ),
  );

describe('Property 14: Empty Cells count as zero in a SUM', () => {
  it('equals the SUM with those Cells set to 0', () => {
    fc.assert(
      fc.property(scenarioArb, ([length, values, blanks]) => {
        const formula = `=SUM(A1:${COLUMNS[length - 1]}1)`;
        const withEmpty = new Map<CellAddress, string>([['A2', formula]]);
        const withZero = new Map<CellAddress, string>([['A2', formula]]);
        for (let i = 0; i < length; i += 1) {
          const address = `${COLUMNS[i]}1`;
          if (blanks[i]) {
            withZero.set(address, '0');
          } else {
            withEmpty.set(address, String(values[i]));
            withZero.set(address, String(values[i]));
          }
        }
        expect(evaluate(withEmpty, grid).values.get('A2')).toBe(evaluate(withZero, grid).values.get('A2'));
      }),
      { numRuns: 200 },
    );
  });
});
