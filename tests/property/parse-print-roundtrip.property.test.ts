// Property 3: Parse-print round trip
// **Validates: Requirements 9.9, 17.2**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { parse } from '../../src/evaluator/parser';
import { print } from '../../src/evaluator/printer';
import type { Expr, GridShape } from '../../src/evaluator/types';

const COLUMNS = 'ABCDEF';

const gridArb: fc.Arbitrary<GridShape> = fc.record({
  columns: fc.integer({ min: 1, max: 6 }),
  rows: fc.integer({ min: 1, max: 6 }),
});

/** A valid Cell text for the Grid, paired with its canonical printed form. */
interface ValidText {
  text: string;
  canonical: string;
}

// Integer 0-999, written with up to three digits, so "007" and "07" appear as well as "7".
const literalArb: fc.Arbitrary<ValidText> = fc
  .integer({ min: 0, max: 999 })
  .chain((value) => {
    const digits = String(value);
    return fc
      .integer({ min: digits.length, max: 3 })
      .map((width) => ({ text: digits.padStart(width, '0'), canonical: digits }));
  });

// In-bounds reference, with the column letter in either case ("=b2" or "=B2").
function referenceArb(grid: GridShape): fc.Arbitrary<ValidText> {
  return fc
    .tuple(
      fc.integer({ min: 1, max: grid.columns }),
      fc.integer({ min: 1, max: grid.rows }),
      fc.boolean(),
    )
    .map(([column, row, lower]) => {
      const letter = COLUMNS.charAt(column - 1);
      const written = lower ? letter.toLowerCase() : letter;
      return { text: `=${written}${row}`, canonical: `=${letter}${row}` };
    });
}

// In-bounds SUM over one row or one column, written in either order and either case.
function sumArb(grid: GridShape): fc.Arbitrary<ValidText> {
  const rowRange = fc
    .tuple(
      fc.integer({ min: 1, max: grid.rows }),
      fc.integer({ min: 1, max: grid.columns }),
      fc.integer({ min: 1, max: grid.columns }),
    )
    .map(([row, c1, c2]) => ({
      a: `${COLUMNS.charAt(c1 - 1)}${row}`,
      b: `${COLUMNS.charAt(c2 - 1)}${row}`,
      from: `${COLUMNS.charAt(Math.min(c1, c2) - 1)}${row}`,
      to: `${COLUMNS.charAt(Math.max(c1, c2) - 1)}${row}`,
    }));
  const columnRange = fc
    .tuple(
      fc.integer({ min: 1, max: grid.columns }),
      fc.integer({ min: 1, max: grid.rows }),
      fc.integer({ min: 1, max: grid.rows }),
    )
    .map(([column, r1, r2]) => ({
      a: `${COLUMNS.charAt(column - 1)}${r1}`,
      b: `${COLUMNS.charAt(column - 1)}${r2}`,
      from: `${COLUMNS.charAt(column - 1)}${Math.min(r1, r2)}`,
      to: `${COLUMNS.charAt(column - 1)}${Math.max(r1, r2)}`,
    }));
  return fc.tuple(fc.oneof(rowRange, columnRange), fc.boolean()).map(([range, lower]) => {
    const name = lower ? 'sum' : 'SUM';
    const a = lower ? range.a.toLowerCase() : range.a;
    const b = lower ? range.b.toLowerCase() : range.b;
    return { text: `=${name}(${a}:${b})`, canonical: `=SUM(${range.from}:${range.to})` };
  });
}

function validTextArb(grid: GridShape): fc.Arbitrary<ValidText> {
  return fc.oneof(
    fc.constant({ text: '', canonical: '' }),
    literalArb,
    referenceArb(grid),
    sumArb(grid),
  );
}

const caseArb = gridArb.chain((grid) => validTextArb(grid).map((valid) => ({ grid, valid })));

function parseOk(text: string, grid: GridShape): Expr {
  const outcome = parse(text, grid);
  if (!outcome.ok) {
    throw new Error(`expected "${text}" to parse, got ${JSON.stringify(outcome.diagnostic)}`);
  }
  return outcome.expr;
}

describe('Property 3: Parse-print round trip', () => {
  it('parse, then print, then parse gives an equal Expr for every valid Cell text', () => {
    fc.assert(
      fc.property(caseArb, ({ grid, valid }) => {
        const first = parseOk(valid.text, grid);
        const printed = print(first);
        expect(printed).toBe(valid.canonical);
        expect(parseOk(printed, grid)).toEqual(first);
      }),
      { numRuns: 500 },
    );
  });

  it('print(parse(canonical)) returns the canonical text unchanged', () => {
    fc.assert(
      fc.property(caseArb, ({ grid, valid }) => {
        expect(print(parseOk(valid.canonical, grid))).toBe(valid.canonical);
      }),
      { numRuns: 500 },
    );
  });
});
