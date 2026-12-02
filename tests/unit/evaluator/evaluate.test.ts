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
