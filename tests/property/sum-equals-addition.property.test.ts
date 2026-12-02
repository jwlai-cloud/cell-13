// Property 13: SUM equals manual addition
// **Validates: Requirements 19.6, 19.8, 19.10**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import type { CellAddress, GridShape } from '../../src/evaluator/types';

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F'];

type Scenario = {
  grid: GridShape;
  range: CellAddress[];
  values: Map<CellAddress, number>;
  sumCell: CellAddress;
};

// A grid with a spare row 6/column holding the SUM Cell outside the Range,
// a single-row or single-column Range, and integer contents for its Cells.
const scenarioArb: fc.Arbitrary<Scenario> = fc
  .tuple(
    fc.constantFrom('row', 'column'),
    fc.integer({ min: 0, max: 5 }),
    fc.integer({ min: 0, max: 4 }),
    fc.integer({ min: 0, max: 5 }),
    fc.array(fc.integer({ min: 0, max: 999 }), { minLength: 6, maxLength: 6 }),
    fc.boolean(),
  )
  .map(([orientation, fixed, a, b, values, large]): Scenario => {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const range: CellAddress[] = [];
    for (let i = lo; i <= hi; i += 1) {
      range.push(orientation === 'row' ? `${COLUMNS[i]}${Math.min(fixed, 4) + 1}` : `${COLUMNS[fixed]}${i + 1}`);
    }
    const map = new Map<CellAddress, number>();
    range.forEach((address, i) => map.set(address, large ? Math.max(values[i]!, 500) : values[i]!));
    // Row 6 is never part of a row range (fixed <= 4) and the SUM Cell sits in
    // column F row 6, which a column range could include only for column F.
    return { grid: { columns: 6, rows: 6 }, range, values: map, sumCell: 'F6' };
  })
  .filter(({ range, sumCell }) => !range.includes(sumCell));

describe('Property 13: SUM equals manual addition', () => {
  it('gives min(999, sum of the Range values)', () => {
    fc.assert(
      fc.property(scenarioArb, ({ grid, range, values, sumCell }) => {
        const texts = new Map<CellAddress, string>();
        for (const [address, value] of values) texts.set(address, String(value));
        texts.set(sumCell, `=SUM(${range[0]}:${range[range.length - 1]})`);
        const result = evaluate(texts, grid);
        const expected = Math.min(
          999,
          range.reduce((total, address) => total + (values.get(address) ?? 0), 0),
        );
        expect(result.values.get(sumCell)).toBe(expected);
        expect(result.diagnostics).toEqual([]);
      }),
      { numRuns: 300 },
    );
  });

  it('clamps a total above 999 (regression: 999 + 999)', () => {
    const texts = new Map<CellAddress, string>([
      ['A1', '999'],
      ['B1', '999'],
      ['C1', '=SUM(A1:B1)'],
    ]);
    expect(evaluate(texts, { columns: 3, rows: 1 }).values.get('C1')).toBe(999);
  });
});
