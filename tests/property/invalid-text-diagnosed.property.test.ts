// Property 9: Out-of-range and malformed text always produces a diagnostic naming the Cell
// **Validates: Requirements 9.4, 9.5**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import type { CellAddress, GridShape } from '../../src/evaluator/types';

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F'];

const gridArb: fc.Arbitrary<GridShape> = fc.record({
  columns: fc.integer({ min: 1, max: 6 }),
  rows: fc.integer({ min: 1, max: 6 }),
});

// Numbers above 999, without leading zeros: "1000" to "99999".
const tooBigArb = fc.integer({ min: 1000, max: 99999 }).map((n) => String(n));
const negativeArb = fc.integer({ min: 1, max: 999 }).map((n) => `-${n}`);
const decimalArb = fc
  .tuple(fc.integer({ min: 0, max: 999 }), fc.integer({ min: 0, max: 999 }))
  .map(([a, b]) => `${a}.${b}`);
const malformedArb = fc.constantFrom(
  '=',
  '=A',
  '=1',
  '=A0',
  '==A1',
  'abc',
  'hello',
  'A1',
  '=A1+1',
  '= ',
  '#REF!',
  // Malformed SUM: diagonal range, past the Grid edge, missing pieces.
  '=SUM(A1:B2)',
  '=SUM(A1:G1)',
  '=SUM(A1:A1',
  '=SUM(A1:)',
  '=SUM()',
);

// A reference one or more columns or rows past the edge of the given Grid.
function outOfGridArb(grid: GridShape): fc.Arbitrary<string> {
  const pastRow = fc
    .tuple(fc.integer({ min: 0, max: grid.columns - 1 }), fc.integer({ min: grid.rows + 1, max: 99 }))
    .map(([c, r]) => `=${COLUMNS[c]!}${r}`);
  if (grid.columns >= 6) return pastRow;
  const pastColumn = fc
    .tuple(fc.integer({ min: grid.columns, max: 5 }), fc.integer({ min: 1, max: grid.rows }))
    .map(([c, r]) => `=${COLUMNS[c]!}${r}`);
  return fc.oneof(pastColumn, pastRow);
}

interface Scenario {
  grid: GridShape;
  address: CellAddress;
  text: string;
  othersValid: Map<CellAddress, string>;
}

const scenarioArb: fc.Arbitrary<Scenario> = gridArb.chain((grid) =>
  fc
    .tuple(
      fc.integer({ min: 0, max: grid.columns - 1 }),
      fc.integer({ min: 1, max: grid.rows }),
      fc.oneof(tooBigArb, negativeArb, decimalArb, malformedArb, outOfGridArb(grid)),
      fc.integer({ min: 0, max: 999 }),
    )
    .map(([c, r, text, other]): Scenario => {
      const address = `${COLUMNS[c]!}${r}`;
      const othersValid = new Map<CellAddress, string>();
      // Every other Cell holds a valid literal, so only `address` can be at fault.
      for (let row = 1; row <= grid.rows; row += 1) {
        for (let column = 0; column < grid.columns; column += 1) {
          const other_address = `${COLUMNS[column]!}${row}`;
          if (other_address !== address) othersValid.set(other_address, String(other));
        }
      }
      return { grid, address, text, othersValid };
    }),
);

describe('Property 9: Out-of-range and malformed text always produces a diagnostic naming the Cell', () => {
  it('gives the Cell exactly one non-empty diagnostic carrying its address, and value 0', () => {
    fc.assert(
      fc.property(scenarioArb, ({ grid, address, text, othersValid }) => {
        const cellTexts = new Map(othersValid);
        cellTexts.set(address, text);
        const result = evaluate(cellTexts, grid);

        const own = result.diagnostics.filter((d) => d.address === address);
        expect(own).toHaveLength(1);
        expect(own[0]!.reason.length).toBeGreaterThan(0);
        expect(['parse', 'range']).toContain(own[0]!.kind);
        expect(result.values.get(address)).toBe(0);
        // No other Cell is blamed for this Cell's text.
        expect(result.diagnostics).toHaveLength(1);
      }),
      { numRuns: 300 },
    );
  });

  // Regression anchors: one fixed case per class of invalid text.
  it.each([
    ['1000', 'above 999'],
    ['-5', 'negative'],
    ['1.5', 'decimal'],
    ['=G1', 'outside the Grid'],
    ['=A7', 'outside the Grid'],
    ['=', 'Cell reference'],
  ])('diagnoses %s', (text) => {
    const result = evaluate(new Map([['B2', text]]), { columns: 6, rows: 6 });
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]!.address).toBe('B2');
    expect(result.diagnostics[0]!.reason.length).toBeGreaterThan(0);
  });
});
