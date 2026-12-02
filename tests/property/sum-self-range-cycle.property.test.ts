// Property 15: A Range including its own Cell is a cycle
// **Validates: Requirements 19.9, 19.13**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import type { CellAddress } from '../../src/evaluator/types';

const grid = { columns: 6, rows: 6 };
const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F'];

// Row 1 range from column lo..hi, the SUM Cell inside it; a dependant chain in row 2.
const scenarioArb = fc
  .tuple(fc.integer({ min: 0, max: 4 }), fc.integer({ min: 1, max: 5 }))
  .chain(([lo, extra]) => {
    const hi = Math.min(5, lo + extra);
    return fc.tuple(
      fc.constant(lo),
      fc.constant(hi),
      fc.integer({ min: lo, max: hi }),
      fc.integer({ min: 0, max: 5 }),
      fc.integer({ min: 0, max: 999 }),
    );
  });

describe('Property 15: A Range including its own Cell is a cycle', () => {
  it('gives the Cell and its dependants a cycle diagnostic and value 0', () => {
    fc.assert(
      fc.property(scenarioArb, ([lo, hi, own, dependantColumn, other]) => {
        const sumCell = `${COLUMNS[own]}1`;
        const texts = new Map<CellAddress, string>();
        for (let i = lo; i <= hi; i += 1) texts.set(`${COLUMNS[i]}1`, String(other));
        texts.set(sumCell, `=SUM(${COLUMNS[lo]}1:${COLUMNS[hi]}1)`);
        texts.set(`${COLUMNS[dependantColumn]}2`, `=${sumCell}`);
        const result = evaluate(texts, grid);

        for (const address of [sumCell, `${COLUMNS[dependantColumn]}2`]) {
          expect(result.values.get(address)).toBe(0);
          expect(result.diagnostics.filter((d) => d.address === address && d.kind === 'cycle')).toHaveLength(1);
        }
      }),
      { numRuns: 200 },
    );
  });
});
