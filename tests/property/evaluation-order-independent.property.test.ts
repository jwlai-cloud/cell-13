// Property 5: Evaluation is independent of Cell order
// **Validates: Requirements 10.6, 17.2**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import type { CellAddress, Evaluation_Result, GridShape } from '../../src/evaluator/types';

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F'];

const gridArb: fc.Arbitrary<GridShape> = fc.record({
  columns: fc.integer({ min: 1, max: 6 }),
  rows: fc.integer({ min: 1, max: 6 }),
});

function inGridAddresses(grid: GridShape): CellAddress[] {
  const addresses: CellAddress[] = [];
  for (let row = 1; row <= grid.rows; row += 1) {
    for (let column = 0; column < grid.columns; column += 1) {
      addresses.push(`${COLUMNS[column]}${row}`);
    }
  }
  return addresses;
}

// Reference-heavy texts: with every Cell likely pointing at another in-grid
// Cell, chains, self-references and longer cycles are common.
function cellTextArb(grid: GridShape): fc.Arbitrary<string> {
  const inGrid = fc.constantFrom(...inGridAddresses(grid));
  return fc.oneof(
    { weight: 8, arbitrary: inGrid.map((a) => `=${a}`) },
    { weight: 4, arbitrary: fc.tuple(inGrid, inGrid).map(([a, b]) => `=SUM(${a}:${b})`) },
    { weight: 1, arbitrary: inGrid.map((a) => ` = ${a.toLowerCase()} `) },
    { weight: 1, arbitrary: fc.constantFrom('=G1', '=A7', '=Z9') },
    { weight: 2, arbitrary: fc.integer({ min: 0, max: 999 }).map(String) },
    { weight: 1, arbitrary: fc.constantFrom('13', '1000', '-1', '1.5', '=', '=A1B2', 'hello') },
    { weight: 1, arbitrary: fc.constant('') },
  );
}

// A Grid, the Cell entries in address order, and two permutations of them.
const scenarioArb = gridArb.chain((grid) => {
  const addresses = inGridAddresses(grid);
  return fc
    .array(fc.option(cellTextArb(grid), { nil: undefined }), {
      minLength: addresses.length,
      maxLength: addresses.length,
    })
    .chain((texts) => {
      const entries: [CellAddress, string][] = [];
      addresses.forEach((address, i) => {
        const text = texts[i];
        if (text !== undefined) entries.push([address, text]);
      });
      const n = entries.length;
      const permutation = fc.shuffledSubarray(entries, { minLength: n, maxLength: n });
      return fc.tuple(permutation, permutation).map(([first, second]) => ({
        grid,
        entries,
        first,
        second,
      }));
    });
});

/** Plain, order-preserving snapshot so equality also checks Map entry order. */
function snapshot(result: Evaluation_Result) {
  return {
    values: [...result.values.entries()],
    dependencies: [...result.dependencies.entries()],
    diagnostics: result.diagnostics.map((d) => ({ ...d })),
  };
}

describe('Property 5: Evaluation is independent of Cell order', () => {
  it('gives the same values, dependencies and diagnostics, in the same order, for any insertion order', () => {
    fc.assert(
      fc.property(scenarioArb, ({ grid, entries, first, second }) => {
        const baseline = snapshot(evaluate(new Map(entries), grid));
        expect(snapshot(evaluate(new Map(first), grid))).toStrictEqual(baseline);
        expect(snapshot(evaluate(new Map(second), grid))).toStrictEqual(baseline);
      }),
      { numRuns: 300 },
    );
  });
});
