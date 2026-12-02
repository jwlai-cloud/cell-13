// Property 2: Parser never throws and always returns a result
// **Validates: Requirements 9.10, 17.2**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { parse, type ParseOutcome } from '../../src/evaluator/parser';
import type { GridShape } from '../../src/evaluator/types';

const MAX_TEXT = 64;
// Reason the parser's defensive catch returns. Seeing it would mean the body threw.
const FALLBACK_REASON = 'the Cell text could not be read';

const gridArb: fc.Arbitrary<GridShape> = fc.record({
  columns: fc.integer({ min: 1, max: 6 }),
  rows: fc.integer({ min: 1, max: 6 }),
});

// Any code point (including lone surrogates), cut to 64 UTF-16 characters.
const fullUnicodeText = fc
  .string({ unit: 'binary', maxLength: MAX_TEXT })
  .map((s) => s.slice(0, MAX_TEXT));

// Text built from the characters the grammar cares about, so many samples get close to valid input.
const asciiHeavyText = fc.string({
  unit: fc.constantFrom(
    ...'=0123456789ABCDEFGHZabcz-.+* \t()#!$:'.split(''),
  ),
  maxLength: MAX_TEXT,
});

const plainAsciiText = fc.string({ unit: 'grapheme-ascii', maxLength: MAX_TEXT });

const textArb = fc.oneof(fullUnicodeText, asciiHeavyText, plainAsciiText);

const cellAddressArb = fc.oneof(
  fc.constant(''),
  fc.tuple(fc.constantFrom('A', 'B', 'C', 'D', 'E', 'F'), fc.integer({ min: 1, max: 6 })).map(
    ([column, row]) => `${column}${row}`,
  ),
);

function columnNumber(letter: string): number {
  return letter.charCodeAt(0) - 'A'.charCodeAt(0) + 1;
}

function assertWellFormed(outcome: ParseOutcome, grid: GridShape, address: string): void {
  expect(typeof outcome).toBe('object');
  expect(outcome).not.toBeNull();
  if (outcome.ok) {
    expect(Object.keys(outcome).sort()).toEqual(['expr', 'ok']);
    const expr = outcome.expr;
    switch (expr.type) {
      case 'empty':
        expect(Object.keys(expr)).toEqual(['type']);
        break;
      case 'literal':
        expect(Number.isInteger(expr.value)).toBe(true);
        expect(expr.value).toBeGreaterThanOrEqual(0);
        expect(expr.value).toBeLessThanOrEqual(999);
        break;
      case 'reference': {
        const match = /^([A-Z])([1-9][0-9]*)$/.exec(expr.address);
        expect(match).not.toBeNull();
        if (match) {
          expect(columnNumber(match[1] ?? '')).toBeLessThanOrEqual(grid.columns);
          expect(Number(match[2])).toBeLessThanOrEqual(grid.rows);
        }
        break;
      }
      case 'sum': {
        const from = /^([A-Z])([1-9][0-9]*)$/.exec(expr.from);
        const to = /^([A-Z])([1-9][0-9]*)$/.exec(expr.to);
        expect(from).not.toBeNull();
        expect(to).not.toBeNull();
        if (from && to) {
          expect(columnNumber(from[1] ?? '')).toBeLessThanOrEqual(columnNumber(to[1] ?? ''));
          expect(Number(from[2])).toBeLessThanOrEqual(Number(to[2]));
          expect(columnNumber(to[1] ?? '')).toBeLessThanOrEqual(grid.columns);
          expect(Number(to[2])).toBeLessThanOrEqual(grid.rows);
          expect(from[1] === to[1] || from[2] === to[2]).toBe(true);
        }
        break;
      }
      default:
        throw new Error(`unknown expression type ${JSON.stringify(expr)}`);
    }
  } else {
    expect(outcome.ok).toBe(false);
    expect(Object.keys(outcome).sort()).toEqual(['diagnostic', 'ok']);
    const { diagnostic } = outcome;
    expect(diagnostic.address).toBe(address);
    // Cycles are found by the graph, never by the parser.
    expect(['parse', 'range']).toContain(diagnostic.kind);
    expect(typeof diagnostic.reason).toBe('string');
    expect(diagnostic.reason.length).toBeGreaterThan(0);
    expect(diagnostic.reason).not.toBe(FALLBACK_REASON);
  }
}

describe('Property 2: Parser never throws and always returns a result', () => {
  it('returns a well-formed outcome for any text of up to 64 characters on any Grid from 1x1 to 6x6', () => {
    fc.assert(
      fc.property(textArb, gridArb, cellAddressArb, (text, grid, address) => {
        expect(text.length).toBeLessThanOrEqual(MAX_TEXT);
        let outcome: ParseOutcome | undefined;
        expect(() => {
          outcome = parse(text, grid, address);
        }).not.toThrow();
        assertWellFormed(outcome as ParseOutcome, grid, address);
      }),
      { numRuns: 500 },
    );
  });
});
