// Property 16: SUM parse-print round trip (extends Property 3)
// **Validates: Requirements 19.1, 19.11, 19.12**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { parse } from '../../src/evaluator/parser';
import { print } from '../../src/evaluator/printer';
import { tokenize } from '../../src/evaluator/tokenizer';
import type { Expr, GridShape } from '../../src/evaluator/types';

const COLUMNS = 'ABCDEF';
const MAX_TEXT = 64;

const gridArb: fc.Arbitrary<GridShape> = fc.record({
  columns: fc.integer({ min: 1, max: 6 }),
  rows: fc.integer({ min: 1, max: 6 }),
});

const sumCaseArb = gridArb.chain((grid) =>
  fc
    .tuple(
      fc.integer({ min: 1, max: grid.columns }),
      fc.integer({ min: 1, max: grid.rows }),
      fc.integer({ min: 1, max: grid.columns }),
      fc.integer({ min: 1, max: grid.rows }),
      fc.boolean(),
      fc.boolean(),
    )
    .map(([c1, r1, c2, r2, byRow, lower]) => {
      // Same row when byRow, otherwise same column.
      const endColumn = byRow ? c2 : c1;
      const endRow = byRow ? r1 : r2;
      const a = `${COLUMNS.charAt(c1 - 1)}${r1}`;
      const b = `${COLUMNS.charAt(endColumn - 1)}${endRow}`;
      const from = `${COLUMNS.charAt(Math.min(c1, endColumn) - 1)}${Math.min(r1, endRow)}`;
      const to = `${COLUMNS.charAt(Math.max(c1, endColumn) - 1)}${Math.max(r1, endRow)}`;
      const text = lower ? `=sum(${a.toLowerCase()}:${b.toLowerCase()})` : `=SUM(${a}:${b})`;
      return { grid, text, from, to };
    }),
);

function parseOk(text: string, grid: GridShape): Expr {
  const outcome = parse(text, grid);
  if (!outcome.ok) {
    throw new Error(`expected "${text}" to parse, got ${JSON.stringify(outcome.diagnostic)}`);
  }
  return outcome.expr;
}

describe('Property 16: SUM parse-print round trip', () => {
  it('parse, print, parse gives an equal sum, printed as upper-case =SUM(from:to) with from <= to', () => {
    fc.assert(
      fc.property(sumCaseArb, ({ grid, text, from, to }) => {
        const first = parseOk(text, grid);
        expect(first).toEqual({ type: 'sum', from, to });
        const printed = print(first);
        expect(printed).toBe(`=SUM(${from}:${to})`);
        expect(parseOk(printed, grid)).toEqual(first);
      }),
      { numRuns: 500 },
    );
  });

  it('tokenize and parse never throw for text with ( ) and : up to 64 characters', () => {
    const textArb = fc.string({
      unit: fc.constantFrom(...'=()::SUMsumABCabc123 +-.,'.split('')),
      maxLength: MAX_TEXT,
    });
    fc.assert(
      fc.property(textArb, gridArb, (text, grid) => {
        expect(() => tokenize(text)).not.toThrow();
        expect(() => parse(text, grid, 'A1')).not.toThrow();
        const outcome = parse(text, grid, 'A1');
        expect(typeof outcome.ok).toBe('boolean');
      }),
      { numRuns: 500 },
    );
  });
});
