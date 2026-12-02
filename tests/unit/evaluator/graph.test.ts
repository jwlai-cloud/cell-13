import { describe, expect, it } from 'vitest';
import { analyseGraph, buildGraph } from '../../../src/evaluator/graph';
import type { CellAddress, Expr } from '../../../src/evaluator/types';

const ref = (address: CellAddress): Expr => ({ type: 'reference', address });
const lit = (value: number): Expr => ({ type: 'literal', value });
const empty: Expr = { type: 'empty' };

function graphOf(entries: [CellAddress, Expr][]) {
  return buildGraph(new Map(entries));
}

describe('buildGraph', () => {
  it('gives a reference one edge and literals and empty Cells none', () => {
    const graph = graphOf([['A1', lit(5)], ['B1', ref('A1')], ['C1', empty]]);
    expect([...graph]).toEqual([
      ['A1', []],
      ['B1', ['A1']],
      ['C1', []],
    ]);
  });
});

describe('analyseGraph', () => {
  it('orders a three-reference chain so each Cell follows the Cell it reads', () => {
    const graph = graphOf([['D1', ref('C1')], ['C1', ref('B1')], ['B1', ref('A1')], ['A1', lit(7)]]);
    const { order, cycleAffected } = analyseGraph(graph, ['D1', 'C1', 'B1', 'A1']);
    expect(order).toEqual(['A1', 'B1', 'C1', 'D1']);
    expect(cycleAffected.size).toBe(0);
  });

  it('marks a self-reference as a cycle', () => {
    const graph = graphOf([['A1', ref('A1')]]);
    const { cycleMembers, cycleAffected } = analyseGraph(graph, ['A1']);
    expect([...cycleMembers]).toEqual(['A1']);
    expect([...cycleAffected]).toEqual(['A1']);
  });

  it('marks both Cells of a two-Cell cycle', () => {
    const graph = graphOf([['A1', ref('B1')], ['B1', ref('A1')]]);
    const { cycleMembers } = analyseGraph(graph, ['A1', 'B1']);
    expect([...cycleMembers].sort()).toEqual(['A1', 'B1']);
  });

  it('marks a dependant of a cycle as affected but not as a member', () => {
    for (const roots of [['A1', 'B1', 'C1'], ['C1', 'B1', 'A1']]) {
      const graph = graphOf([['A1', ref('B1')], ['B1', ref('A1')], ['C1', ref('A1')]]);
      const { cycleMembers, cycleAffected } = analyseGraph(graph, roots);
      expect(cycleMembers.has('C1')).toBe(false);
      expect([...cycleAffected].sort()).toEqual(['A1', 'B1', 'C1']);
    }
  });

  it('treats an edge to an address outside the graph as a leaf', () => {
    const graph = graphOf([['A1', ref('Z9')]]);
    expect(analyseGraph(graph, ['A1']).order).toEqual(['A1']);
  });
});

describe('buildGraph with SUM', () => {
  const sum = (from: CellAddress, to: CellAddress): Expr => ({ type: 'sum', from, to });

  it('adds one edge per Cell of a row range, in range order', () => {
    const graph = graphOf([['D1', sum('A1', 'C1')]]);
    expect(graph.get('D1')).toEqual(['A1', 'B1', 'C1']);
  });

  it('adds one edge per Cell of a column range, top to bottom', () => {
    const graph = graphOf([['B1', sum('A1', 'A3')]]);
    expect(graph.get('B1')).toEqual(['A1', 'A2', 'A3']);
  });

  it('orders every range Cell before the SUM Cell', () => {
    const graph = graphOf([['D1', sum('A1', 'C1')], ['C1', ref('B1')], ['B1', lit(2)], ['A1', lit(1)]]);
    const { order } = analyseGraph(graph, ['D1', 'C1', 'B1', 'A1']);
    expect(order.indexOf('D1')).toBeGreaterThan(order.indexOf('A1'));
    expect(order.indexOf('D1')).toBeGreaterThan(order.indexOf('B1'));
    expect(order.indexOf('D1')).toBeGreaterThan(order.indexOf('C1'));
    expect(order.indexOf('C1')).toBeGreaterThan(order.indexOf('B1'));
  });

  it('marks a SUM over its own Cell as a cycle', () => {
    const graph = graphOf([['B1', sum('A1', 'C1')]]);
    const { cycleMembers } = analyseGraph(graph, ['B1']);
    expect([...cycleMembers]).toEqual(['B1']);
  });
});
