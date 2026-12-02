import { describe, expect, it } from 'vitest';
import { evaluate } from '../../src/evaluator/evaluate';
import type { CellAddress, GridShape } from '../../src/evaluator/types';

// Requirement 10.7: a full 36-Cell Grid with a reference chain evaluates in under 16 ms.
const grid: GridShape = { columns: 6, rows: 6 };
const BUDGET_MS = 16;

function addresses(): CellAddress[] {
  const out: CellAddress[] = [];
  for (let row = 1; row <= grid.rows; row += 1) {
    for (let col = 0; col < grid.columns; col += 1) {
      out.push(`${String.fromCharCode(65 + col)}${row}`);
    }
  }
  return out;
}

// A1 holds 42; every later Cell references the one before it (a 35-link chain).
function forwardChain(): Map<CellAddress, string> {
  const all = addresses();
  const texts = new Map<CellAddress, string>();
  all.forEach((address, i) => {
    texts.set(address, i === 0 ? '42' : `=${all[i - 1]!}`);
  });
  return texts;
}

// Same chain, but each Cell references the one after it, so the root is the last Cell.
function reverseChain(): Map<CellAddress, string> {
  const all = addresses();
  const texts = new Map<CellAddress, string>();
  all.forEach((address, i) => {
    texts.set(address, i === all.length - 1 ? '42' : `=${all[i + 1]!}`);
  });
  return texts;
}

function timeOnce(texts: Map<CellAddress, string>): number {
  const start = performance.now();
  evaluate(texts, grid);
  return performance.now() - start;
}

describe('evaluate performance (36-Cell Grid)', () => {
  it('evaluates a grid full of SUM Cells in under the budget', () => {
    const texts = new Map<CellAddress, string>();
    for (let col = 0; col < 6; col += 1) texts.set(`${String.fromCharCode(65 + col)}1`, String(col + 1));
    // Row r sums the whole row above it (A..F), so 5 chained SUMs of 6 Cells.
    for (let row = 2; row <= 6; row += 1) {
      for (let col = 0; col < 6; col += 1) {
        texts.set(`${String.fromCharCode(65 + col)}${row}`, `=SUM(A${row - 1}:F${row - 1})`);
      }
    }
    const start = performance.now();
    const result = evaluate(texts, grid);
    const cold = performance.now() - start;
    expect(cold).toBeLessThan(BUDGET_MS);
    expect(result.diagnostics).toEqual([]);
    expect(result.values.get('A2')).toBe(21);
    expect(result.values.get('A3')).toBe(126);
    const runs = Array.from({ length: 50 }, () => timeOnce(texts)).sort((a, b) => a - b);
    expect(runs[25]!).toBeLessThan(BUDGET_MS);
  });

  for (const [name, build] of [
    ['forward reference chain', forwardChain],
    ['reverse reference chain', reverseChain],
  ] as const) {
    it(`evaluates a ${name} in under ${BUDGET_MS} ms`, () => {
      const texts = build();
      // The first call is cold (JIT not warmed), and it must also fit the budget.
      const start = performance.now();
      const result = evaluate(texts, grid);
      const cold = performance.now() - start;
      expect(cold).toBeLessThan(BUDGET_MS);
      expect(result.values.size).toBe(36);
      expect(result.diagnostics).toEqual([]);
      expect([...result.values.values()].every((v) => v === 42)).toBe(true);

      const runs = Array.from({ length: 50 }, () => timeOnce(texts)).sort((a, b) => a - b);
      const median = runs[Math.floor(runs.length / 2)]!;
      expect(median).toBeLessThan(BUDGET_MS);
    });
  }
});
