// Feature: mansion, Property 33: A dragged range is always a valid one-direction range
// **Validates: Requirements 13.3, 13.4**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { dragRange } from '../../src/guide/draftEdit';
import { parse } from '../../src/evaluator/parser';

const split = (a: string) => ({ col: a.charCodeAt(0) - 65, row: Number(a.slice(1)) });

const caseArb = fc
  .record({ columns: fc.integer({ min: 1, max: 6 }), rows: fc.integer({ min: 1, max: 6 }) })
  .chain((grid) => {
    const cell = fc
      .tuple(fc.integer({ min: 0, max: grid.columns - 1 }), fc.integer({ min: 1, max: grid.rows }))
      .map(([c, r]) => `${String.fromCharCode(65 + c)}${r}`);
    return fc.record({ grid: fc.constant(grid), from: cell, to: cell });
  });

describe('Property 33: dragged ranges', () => {
  it('is one Cell when equal, else a one-row or one-column range in the Grid, lowest first, holding the press Cell', () => {
    fc.assert(
      fc.property(caseArb, ({ grid, from, to }) => {
        const got = dragRange(from, to, grid);
        if (from === to) {
          expect(got).toBe(from);
          return;
        }
        const [x, y] = got.split(':');
        expect(y).toBeDefined();
        const a = split(x!);
        const b = split(y!);
        expect(a.col === b.col || a.row === b.row).toBe(true);
        expect(a.col <= b.col && a.row <= b.row).toBe(true);
        for (const p of [a, b]) {
          expect(p.col).toBeGreaterThanOrEqual(0);
          expect(p.col).toBeLessThan(grid.columns);
          expect(p.row).toBeGreaterThanOrEqual(1);
          expect(p.row).toBeLessThanOrEqual(grid.rows);
        }
        const press = split(from);
        expect(press.col >= a.col && press.col <= b.col && press.row >= a.row && press.row <= b.row).toBe(true);
        // Sharing a row or a column: the range spans exactly from one Cell to the other.
        const release = split(to);
        if (press.col === release.col || press.row === release.row) {
          expect([x, y].sort()).toEqual([from, to].sort());
        }
        const parsed = parse(`=SUM(${got})`, grid);
        expect(parsed.ok).toBe(true);
      }),
      { numRuns: 300 },
    );
  });
});
