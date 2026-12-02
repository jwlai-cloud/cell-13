// Parser (design Component 2). Pure, never throws, bounded work.
// Grammar in this spec: empty | integer(0..999) | "=" CellAddress (inside the Grid).

import { tokenize, type Token } from './tokenizer';
import type { CellAddress, Diagnostic, Expr, GridShape } from './types';

export type ParseOutcome =
  | { ok: true; expr: Expr }
  | { ok: false; diagnostic: Diagnostic };

const MAX_LITERAL = 999;
const MAX_LITERAL_DIGITS = 3;

function fail(address: CellAddress, kind: Diagnostic['kind'], reason: string): ParseOutcome {
  return { ok: false, diagnostic: { address, kind, reason } };
}

function isPositiveInteger(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n > 0;
}

/** Column letter for a 1-based column index (1 -> "A"). Only single letters exist in a 6x6 Grid. */
function columnIndex(letters: string): number {
  // Multi-letter columns ("AA") are always outside a Grid of at most 26 columns.
  if (letters.length !== 1) return Number.POSITIVE_INFINITY;
  return letters.charCodeAt(0) - 'A'.charCodeAt(0) + 1;
}

function parseReference(raw: string, address: CellAddress, grid: GridShape): ParseOutcome {
  const upper = raw.toUpperCase();
  let split = 0;
  while (split < upper.length && upper.charAt(split) >= 'A' && upper.charAt(split) <= 'Z') split += 1;
  const letters = upper.slice(0, split);
  const digits = upper.slice(split);

  if (digits.length === 0) {
    return fail(address, 'parse', `"=${raw}" is missing a row number; write a Cell address such as =A1`);
  }
  if (digits.charAt(0) === '0') {
    return fail(address, 'parse', `"=${raw}" has a row number starting with 0; rows start at 1`);
  }

  const column = columnIndex(letters);
  // Row digits are bounded by the 64-character input cap; compare lengths first so huge rows stay cheap.
  const row = digits.length > 3 ? Number.POSITIVE_INFINITY : Number(digits);

  if (!isPositiveInteger(grid.columns) || !isPositiveInteger(grid.rows)) {
    return fail(address, 'range', `"=${upper}" cannot be checked because the Grid has no valid size`);
  }
  if (column > grid.columns || row > grid.rows) {
    return fail(address, 'range', `"=${upper}" is outside the Grid`);
  }
  return { ok: true, expr: { type: 'reference', address: `${letters}${digits}` } };
}

function describeNonLiteral(tokens: Token[], text: string): string {
  const first = tokens[0];
  const second = tokens[1];
  const third = tokens[2];
  if (first?.kind === 'invalid' && first.raw === '-' && second?.kind === 'number') {
    return `"${text}" is a negative number; only whole numbers from 0 to 999 are allowed`;
  }
  if (
    first?.kind === 'number' &&
    second?.kind === 'invalid' &&
    second.raw === '.' &&
    third?.kind === 'number'
  ) {
    return `"${text}" is a decimal number; only whole numbers from 0 to 999 are allowed`;
  }
  return `"${text}" is not a number from 0 to 999 or a reference such as =A1`;
}

/**
 * Parses one Cell's text. Never throws: every failure is returned as a Diagnostic.
 *
 * `address` names the Cell being parsed and is copied into any Diagnostic. It is
 * optional so the design signature `parse(text, grid)` still works; callers that
 * parse a Grid Cell (the Evaluator) always pass it.
 */
export function parse(text: string, grid: GridShape, address: CellAddress = ''): ParseOutcome {
  try {
    const source = typeof text === 'string' ? text : '';
    if (source.length === 0) return { ok: true, expr: { type: 'empty' } };

    const tokens = tokenize(source);
    const first = tokens[0];
    const second = tokens[1];
    const third = tokens[2];

    if (first?.kind === 'number' && second?.kind === 'eof') {
      if (first.raw.length > MAX_LITERAL_DIGITS) {
        return fail(address, 'parse', `"${source}" is above 999; only whole numbers from 0 to 999 are allowed`);
      }
      const value = Number(first.raw);
      if (value > MAX_LITERAL) {
        return fail(address, 'parse', `"${source}" is above 999; only whole numbers from 0 to 999 are allowed`);
      }
      return { ok: true, expr: { type: 'literal', value } };
    }

    if (first?.kind === 'equals') {
      if (second?.kind === 'identifier' && third?.kind === 'eof') {
        return parseReference(second.raw, address, grid);
      }
      return fail(address, 'parse', `"${source}" is not a Cell reference; write = followed by an address such as =A1`);
    }

    return fail(address, 'parse', describeNonLiteral(tokens, source));
  } catch {
    // Defensive only: nothing above is expected to throw, but parse must never throw.
    return fail(address, 'parse', 'the Cell text could not be read');
  }
}
