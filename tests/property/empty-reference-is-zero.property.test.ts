// Property 8: Empty and absent references resolve to zero
// **Validates: Requirements 9.3, 10.3**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import type { CellAddress, GridShape } from '../../src/evaluator/types';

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

interface Scenario {
  grid: GridShape;
  cellTexts: Map<CellAddress, string>;
  emptyCells: CellAddress[]; // empty string or absent from the map
  referrers: Array<{ address: CellAddress; target: CellAddress }>;
  chain: CellAddress[]; // chain[0] is empty, each later Cell references the previous one
}

// Splits the Grid into empty Cells (some written as '', some absent) and
// referrer Cells that point at an empty Cell, plus one reference chain that
// ends at an empty Cell.
const scenarioArb: fc.Arbitrary<Scenario> = gridArb.chain((grid) => {
  const addresses = inGridAddresses(grid);
  const n = addresses.length;
  return fc
    .tuple(
      fc.shuffledSubarray(addresses, { minLength: n, maxLength: n }),
      fc.integer({ min: 1, max: n }),
      fc.array(fc.boolean(), { minLength: n, maxLength: n }),
      fc.array(fc.nat(), { minLength: n, maxLength: n }),
    )
    .map(([order, emptyCount, writtenAsBlank, picks]): Scenario => {
      const cellTexts = new Map<CellAddress, string>();
      const emptyCells = order.slice(0, emptyCount);
      emptyCells.forEach((address, i) => {
        if (writtenAsBlank[i]) cellTexts.set(address, '');
      });

      const rest = order.slice(emptyCount);
      const referrers: Array<{ address: CellAddress; target: CellAddress }> = [];
      const chain: CellAddress[] = [emptyCells[0]!];
      rest.forEach((address, i) => {
        if (i % 2 === 0) {
          // Chain link: reference the previous Cell in the chain.
          cellTexts.set(address, `=${chain[chain.length - 1]}`);
          chain.push(address);
        } else {
          const target = emptyCells[picks[i]! % emptyCells.length]!;
          cellTexts.set(address, `=${target}`);
          referrers.push({ address, target });
        }
      });
      return { grid, cellTexts, emptyCells, referrers, chain };
    });
});

describe('Property 8: Empty and absent references resolve to zero', () => {
  it('gives value 0 to empty Cells, absent Cells, references to them, and chains ending at them', () => {
    fc.assert(
      fc.property(scenarioArb, ({ grid, cellTexts, emptyCells, referrers, chain }) => {
        const result = evaluate(cellTexts, grid);

        for (const address of emptyCells) {
          expect(result.values.get(address)).toBe(0);
        }
        for (const { address, target } of referrers) {
          expect(result.values.get(address)).toBe(0);
          expect(result.dependencies.get(address)).toEqual([target]);
          expect(result.diagnostics.filter((d) => d.address === address)).toHaveLength(0);
        }
        for (const address of chain) {
          expect(result.values.get(address)).toBe(0);
          expect(result.diagnostics.filter((d) => d.address === address)).toHaveLength(0);
        }
      }),
      { numRuns: 200 },
    );
  });

  // Regression anchor: a reference to a Cell that is simply not in the map.
  it('resolves =A1 to 0 when A1 is absent from the Cell map', () => {
    const result = evaluate(new Map([['B1', '=A1']]), { columns: 2, rows: 1 });
    expect(result.values.get('A1')).toBe(0);
    expect(result.values.get('B1')).toBe(0);
    expect(result.diagnostics).toHaveLength(0);
  });
});
