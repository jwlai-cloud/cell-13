// Property 7: Cycles are always caught and never hang
// **Validates: Requirements 10.5**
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

type Role =
  | { kind: 'dependant'; pick: number }
  | { kind: 'dependantSum'; pick: number }
  | { kind: 'unrelatedRef'; pick: number }
  | { kind: 'unrelatedText'; text: string }
  | { kind: 'absent' };

const roleArb: fc.Arbitrary<Role> = fc.oneof(
  { weight: 3, arbitrary: fc.nat().map((pick): Role => ({ kind: 'dependant', pick })) },
  { weight: 2, arbitrary: fc.nat().map((pick): Role => ({ kind: 'dependantSum', pick })) },
  { weight: 2, arbitrary: fc.nat().map((pick): Role => ({ kind: 'unrelatedRef', pick })) },
  {
    weight: 2,
    arbitrary: fc
      .oneof(
        fc.integer({ min: 0, max: 999 }).map(String),
        fc.constantFrom('', '=G1', '=A7', '1000', '-1', 'hello', '='),
      )
      .map((text): Role => ({ kind: 'unrelatedText', text })),
  },
  { weight: 1, arbitrary: fc.constant<Role>({ kind: 'absent' }) },
);

interface Scenario {
  grid: GridShape;
  cellTexts: Map<CellAddress, string>;
  cycle: CellAddress[];
  dependants: CellAddress[];
  unrelated: CellAddress[];
}

// A Grid, a cycle of 1 to 6 distinct in-grid Cells, dependant chains pointing
// into the cycle, and unrelated Cells that only reference each other acyclically.
const scenarioArb: fc.Arbitrary<Scenario> = gridArb.chain((grid) => {
  const addresses = inGridAddresses(grid);
  const n = addresses.length;
  return fc
    .tuple(
      fc.shuffledSubarray(addresses, { minLength: n, maxLength: n }),
      fc.integer({ min: 1, max: Math.min(6, n) }),
      fc.array(roleArb, { minLength: n, maxLength: n }),
    )
    .map(([order, cycleLength, roles]): Scenario => {
      const cellTexts = new Map<CellAddress, string>();
      const cycle = order.slice(0, cycleLength);
      cycle.forEach((address, i) => {
        cellTexts.set(address, `=${cycle[(i + 1) % cycle.length]}`);
      });

      const tainted: CellAddress[] = [...cycle];
      const dependants: CellAddress[] = [];
      const unrelated: CellAddress[] = [];
      const unrelatedRefTargets: CellAddress[] = [];
      order.slice(cycleLength).forEach((address, i) => {
        const role = roles[i]!;
        if (role.kind === 'dependant') {
          cellTexts.set(address, `=${tainted[role.pick % tainted.length]}`);
          tainted.push(address);
          dependants.push(address);
          return;
        }
        if (role.kind === 'dependantSum') {
          // A SUM over one tainted Cell, or a row/column of two tainted-or-not Cells.
          const target = tainted[role.pick % tainted.length]!;
          cellTexts.set(address, `=SUM(${target}:${target})`);
          tainted.push(address);
          dependants.push(address);
          return;
        }
        if (role.kind === 'unrelatedRef' && unrelatedRefTargets.length > 0) {
          cellTexts.set(address, `=${unrelatedRefTargets[role.pick % unrelatedRefTargets.length]}`);
        } else if (role.kind === 'unrelatedText') {
          cellTexts.set(address, role.text);
        } else if (role.kind === 'unrelatedRef') {
          cellTexts.set(address, '7');
        }
        unrelated.push(address);
        unrelatedRefTargets.push(address);
      });
      return { grid, cellTexts, cycle, dependants, unrelated };
    });
});

function cycleDiagnostics(result: Evaluation_Result, address: CellAddress) {
  return result.diagnostics.filter((d) => d.address === address && d.kind === 'cycle');
}

describe('Property 7: Cycles are always caught and never hang', () => {
  it('marks every cycle Cell and dependant with one cycle diagnostic and value 0, and no unrelated Cell', () => {
    fc.assert(
      fc.property(scenarioArb, ({ grid, cellTexts, cycle, dependants, unrelated }) => {
        const result = evaluate(cellTexts, grid);

        for (const address of [...cycle, ...dependants]) {
          expect(cycleDiagnostics(result, address)).toHaveLength(1);
          expect(result.values.get(address)).toBe(0);
        }
        for (const address of unrelated) {
          expect(cycleDiagnostics(result, address)).toHaveLength(0);
        }
      }),
      { numRuns: 300 },
    );
  });
});
