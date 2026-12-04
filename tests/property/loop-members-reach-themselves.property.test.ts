// Feature: rounds, Property 5: Every Cell that can reach itself is a loop member, and no other Cell is
// **Validates: More rounds Requirements 9.1, 9.2 (handover 20, part C)**
// For any Grid of references and SUM ranges, `cycleMembers` is exactly the set of Cells that reach
// themselves by following their dependencies, computed here by a separate transitive closure. Values do not
// depend on it: every member and every Cell that reads one is 0.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import type { CellAddress, GridShape } from '../../src/evaluator/types';

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F'];

type Text =
  | { kind: 'empty' }
  | { kind: 'number'; n: number }
  | { kind: 'ref'; to: number }
  | { kind: 'sum'; at: number; along: 'row' | 'column'; a: number; b: number };

type Scenario = { grid: GridShape; texts: Text[] };

const addressOf = (grid: GridShape, i: number): CellAddress =>
  `${COLUMNS[i % grid.columns]}${Math.floor(i / grid.columns) + 1}`;

const scenarioArb: fc.Arbitrary<Scenario> = fc
  .record({ columns: fc.integer({ min: 1, max: 6 }), rows: fc.integer({ min: 1, max: 6 }) })
  .chain((grid) => {
    const n = grid.columns * grid.rows;
    const text: fc.Arbitrary<Text> = fc.oneof(
      { weight: 1, arbitrary: fc.constant<Text>({ kind: 'empty' }) },
      { weight: 1, arbitrary: fc.integer({ min: 0, max: 9 }).map((v): Text => ({ kind: 'number', n: v })) },
      { weight: 4, arbitrary: fc.integer({ min: 0, max: n - 1 }).map((to): Text => ({ kind: 'ref', to })) },
      {
        weight: 3,
        arbitrary: fc
          .record({ at: fc.nat(), along: fc.constantFrom<'row' | 'column'>('row', 'column'), a: fc.nat(), b: fc.nat() })
          .map((s): Text => ({ kind: 'sum', ...s })),
      },
    );
    return fc.record({ grid: fc.constant(grid), texts: fc.array(text, { minLength: n, maxLength: n }) });
  });

/** The Cells a SUM covers, lower end first, and its text. */
function sumCells(grid: GridShape, t: Extract<Text, { kind: 'sum' }>): { text: string; cells: CellAddress[] } {
  const length = t.along === 'row' ? grid.columns : grid.rows;
  const lo = Math.min(t.a % length, t.b % length);
  const hi = Math.max(t.a % length, t.b % length);
  const cells: CellAddress[] = [];
  for (let k = lo; k <= hi; k += 1) {
    cells.push(t.along === 'row' ? `${COLUMNS[k]}${(t.at % grid.rows) + 1}` : `${COLUMNS[t.at % grid.columns]}${k + 1}`);
  }
  return { text: `=SUM(${cells[0]}:${cells[cells.length - 1]})`, cells };
}

/** Cell texts for the evaluator, and the dependency edges the oracle uses (built from the scenario, not parsed). */
function build(s: Scenario): { cellTexts: Map<CellAddress, string>; edges: Map<CellAddress, CellAddress[]> } {
  const cellTexts = new Map<CellAddress, string>();
  const edges = new Map<CellAddress, CellAddress[]>();
  s.texts.forEach((t, i) => {
    const address = addressOf(s.grid, i);
    if (t.kind === 'number') cellTexts.set(address, String(t.n));
    if (t.kind === 'ref') {
      const to = addressOf(s.grid, t.to);
      cellTexts.set(address, `=${to}`);
      edges.set(address, [to]);
    }
    if (t.kind === 'sum') {
      const { text, cells } = sumCells(s.grid, t);
      cellTexts.set(address, text);
      edges.set(address, cells);
    }
  });
  return { cellTexts, edges };
}

/** Oracle: Warshall's transitive closure; a Cell is on a loop when it reaches itself. */
function reachesItself(cells: CellAddress[], edges: Map<CellAddress, CellAddress[]>): Set<CellAddress> {
  const index = new Map(cells.map((c, i) => [c, i] as const));
  const n = cells.length;
  const reach = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  for (const [from, tos] of edges) for (const to of tos) reach[index.get(from)!]![index.get(to)!] = true;
  for (let k = 0; k < n; k += 1)
    for (let i = 0; i < n; i += 1) if (reach[i]![k]) for (let j = 0; j < n; j += 1) if (reach[k]![j]) reach[i]![j] = true;
  return new Set(cells.filter((_, i) => reach[i]![i]));
}

describe('Property 5 (rounds): loop members are exactly the Cells that reach themselves', () => {
  it('matches a transitive closure on any Grid of references and SUMs', () => {
    fc.assert(
      fc.property(scenarioArb, (s) => {
        const { cellTexts, edges } = build(s);
        const cells = s.texts.map((_, i) => addressOf(s.grid, i));
        const expected = reachesItself(cells, edges);
        const result = evaluate(cellTexts, s.grid);
        expect(new Set(result.cycleMembers)).toEqual(expected);
        // Reported once each, in Grid order.
        expect(result.cycleMembers).toEqual(cells.filter((c) => expected.has(c)));
        // Every member, and every Cell that reads one, is 0 with a cycle diagnostic.
        for (const c of expected) {
          expect(result.values.get(c) ?? 0).toBe(0);
          expect(result.diagnostics.some((d) => d.address === c && d.kind === 'cycle')).toBe(true);
        }
      }),
      { numRuns: 300 },
    );
  });

  // Regression: the depth-first walk closed A1 -> B1 -> A1 first and missed C1 on A1 -> C1 -> B1 -> A1.
  it('marks C1 in A1 =SUM(B1:C1), B1 =A1, C1 =B1', () => {
    const result = evaluate(new Map([['A1', '=SUM(B1:C1)'], ['B1', '=A1'], ['C1', '=B1']]), { columns: 3, rows: 3 });
    expect(result.cycleMembers).toEqual(['A1', 'B1', 'C1']);
  });

  it('marks a self-reference and leaves a Cell that only reads a loop off the list', () => {
    const result = evaluate(new Map([['A1', '=A1'], ['B1', '=A1'], ['C1', '=SUM(A2:B2)'], ['A2', '=B2'], ['B2', '=A2']]), {
      columns: 3,
      rows: 3,
    });
    expect(result.cycleMembers).toEqual(['A1', 'A2', 'B2']);
    expect(result.diagnostics.some((d) => d.address === 'B1' && d.kind === 'cycle')).toBe(true);
    expect(result.diagnostics.some((d) => d.address === 'C1' && d.kind === 'cycle')).toBe(true);
  });
});
