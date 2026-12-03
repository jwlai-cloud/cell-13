import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import type { CellAddress, GridShape } from '../../../src/evaluator/types';

const grid: GridShape = { columns: 6, rows: 6 };

function run(entries: [CellAddress, string][], shape: GridShape = grid) {
  return evaluate(new Map(entries), shape);
}

describe('evaluate', () => {
  it('passes a value along a three-reference chain', () => {
    const result = run([['D1', '=C1'], ['C1', '=B1'], ['B1', '=A1'], ['A1', '42']]);
    expect(['A1', 'B1', 'C1', 'D1'].map((a) => result.values.get(a))).toEqual([42, 42, 42, 42]);
    expect(result.dependencies.get('D1')).toEqual(['C1']);
    expect(result.diagnostics).toEqual([]);
  });

  it('gives a reference to a literal the literal value', () => {
    const result = run([['A1', '7'], ['B2', '=A1']]);
    expect(result.values.get('B2')).toBe(7);
    expect(result.dependencies.get('B2')).toEqual(['A1']);
    expect(result.dependencies.get('A1')).toEqual([]);
  });

  it('gives a reference to an empty or absent Cell the value 0', () => {
    const result = run([['A1', ''], ['B1', '=A1'], ['C1', '=F6']]);
    expect(result.values.get('B1')).toBe(0);
    expect(result.values.get('C1')).toBe(0);
    expect(result.diagnostics).toEqual([]);
  });

  it('marks a self-reference with a cycle diagnostic and value 0', () => {
    const result = run([['A1', '=A1']]);
    expect(result.values.get('A1')).toBe(0);
    expect(result.diagnostics).toEqual([
      { address: 'A1', kind: 'cycle', reason: expect.stringContaining('A1') },
    ]);
  });

  it('marks both Cells of a two-Cell cycle', () => {
    const result = run([['B1', '=A1'], ['A1', '=B1']]);
    expect(result.values.get('A1')).toBe(0);
    expect(result.values.get('B1')).toBe(0);
    expect(result.diagnostics.map((d) => [d.address, d.kind])).toEqual([
      ['A1', 'cycle'],
      ['B1', 'cycle'],
    ]);
  });

  it('marks a dependant of a cycle with a cycle diagnostic and value 0', () => {
    const result = run([['A1', '=B1'], ['B1', '=A1'], ['C2', '=A1'], ['D2', '5']]);
    expect(result.values.get('C2')).toBe(0);
    expect(result.values.get('D2')).toBe(5);
    expect(result.diagnostics.map((d) => [d.address, d.kind])).toEqual([
      ['A1', 'cycle'],
      ['B1', 'cycle'],
      ['C2', 'cycle'],
    ]);
  });

  it('gives a Cell with a parse diagnostic 0, and its dependant reads 0 without a diagnostic', () => {
    const result = run([['A1', '-1'], ['B1', '=A1'], ['C1', '=Z9']]);
    expect(result.values.get('A1')).toBe(0);
    expect(result.values.get('B1')).toBe(0);
    expect(result.dependencies.get('C1')).toEqual([]);
    expect(result.diagnostics.map((d) => [d.address, d.kind])).toEqual([
      ['A1', 'parse'],
      ['C1', 'range'],
    ]);
  });

  it('has an entry for every in-grid Cell and ignores keys outside the Grid', () => {
    const result = run([['A1', '3'], ['Z9', '5'], ['a1', '9']], { columns: 2, rows: 2 });
    expect([...result.values.keys()]).toEqual(['A1', 'B1', 'A2', 'B2']);
    expect([...result.dependencies.keys()]).toEqual(['A1', 'B1', 'A2', 'B2']);
    expect(result.values.get('A1')).toBe(3);
    expect(result.values.has('Z9')).toBe(false);
  });

  it('gives the same result whatever the insertion order of cellTexts', () => {
    const entries: [CellAddress, string][] = [['C1', '=A1'], ['A1', '=C1'], ['B3', 'x'], ['E5', '=B3']];
    const forward = run(entries);
    const backward = run([...entries].reverse());
    expect(backward).toEqual(forward);
    expect([...backward.values.keys()]).toEqual([...forward.values.keys()]);
  });
});

describe('evaluate SUM', () => {
  it('adds a row range (the Level 3 solution)', () => {
    const result = run([['A1', '4'], ['B1', '7'], ['C1', '9'], ['B2', '=SUM(A1:C1)']]);
    expect(result.values.get('B2')).toBe(20);
    expect(result.dependencies.get('B2')).toEqual(['A1', 'B1', 'C1']);
    expect(result.diagnostics).toEqual([]);
  });

  it('adds a column range top to bottom', () => {
    const result = run([['A1', '1'], ['A2', '2'], ['A3', '3'], ['B1', '=SUM(A3:A1)']]);
    expect(result.values.get('B1')).toBe(6);
    expect(result.dependencies.get('B1')).toEqual(['A1', 'A2', 'A3']);
  });

  it('clamps the total at 999', () => {
    const result = run([['A1', '600'], ['B1', '600'], ['C1', '=SUM(A1:B1)']]);
    expect(result.values.get('C1')).toBe(999);
  });

  it('counts empty Cells as 0', () => {
    const result = run([['A1', '5'], ['C1', '6'], ['D1', '=SUM(A1:C1)']]);
    expect(result.values.get('D1')).toBe(11);
  });

  it('adds a single-Cell range', () => {
    expect(run([['A1', '8'], ['B1', '=SUM(A1:A1)']]).values.get('B1')).toBe(8);
  });

  it('reads another SUM and a reference inside a range (nested)', () => {
    const result = run([
      ['A1', '1'],
      ['B1', '2'],
      ['A2', '=SUM(A1:B1)'],
      ['B2', '=A1'],
      ['A3', '=SUM(A2:B2)'],
    ]);
    expect(result.values.get('A2')).toBe(3);
    expect(result.values.get('A3')).toBe(4);
  });

  it('marks a range that includes its own Cell as a cycle with value 0', () => {
    const result = run([['A1', '5'], ['B1', '=SUM(A1:C1)'], ['C1', '3'], ['A2', '=B1']]);
    expect(result.values.get('B1')).toBe(0);
    expect(result.values.get('A2')).toBe(0);
    expect(result.diagnostics.map((d) => [d.address, d.kind])).toEqual([
      ['B1', 'cycle'],
      ['A2', 'cycle'],
    ]);
  });

  it('marks two SUMs over each other as a cycle', () => {
    const result = run([['A1', '=SUM(A2:B2)'], ['A2', '=SUM(A1:B1)']]);
    expect(result.diagnostics.filter((d) => d.kind === 'cycle')).toHaveLength(2);
  });

  it('gives a SUM with a bad range 0 and a diagnostic', () => {
    const result = run([['A1', '=SUM(A2:B3)']]);
    expect(result.values.get('A1')).toBe(0);
    expect(result.diagnostics).toHaveLength(1);
  });
});

describe('evaluate cycleMembers', () => {
  it('is empty when there is no cycle', () => {
    expect(run([['A1', '4'], ['B1', '=A1']]).cycleMembers).toEqual([]);
    expect(run([]).cycleMembers).toEqual([]);
  });

  it('lists the cells on the cycle in Grid order, not their dependants', () => {
    const result = run([['C2', '=A2'], ['A2', '=B2'], ['B2', '=C2'], ['D2', '=A2'], ['A1', '3']]);
    expect(result.cycleMembers).toEqual(['A2', 'B2', 'C2']);
    expect(result.diagnostics.filter((d) => d.kind === 'cycle').map((d) => d.address)).toEqual(['A2', 'B2', 'C2', 'D2']);
  });

  it('counts a self reference as a cycle of one', () => {
    expect(run([['B2', '=B2']]).cycleMembers).toEqual(['B2']);
  });

  it('finds a cycle that runs through a SUM range', () => {
    const result = run([['A1', '=SUM(A2:A3)'], ['A3', '=A1']]);
    expect(result.cycleMembers).toEqual(['A1', 'A3']);
  });

  it('clears when the loop is broken with a plain number', () => {
    expect(run([['A2', '=B2'], ['B2', '=C2'], ['C2', '5']]).cycleMembers).toEqual([]);
  });
});
