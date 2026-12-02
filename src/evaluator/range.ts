// Range helper (design section A). Pure, never throws, bounded work.

import type { CellAddress } from './types';

type Parts = { column: number; row: number };

const CHAR_A = 'A'.charCodeAt(0);

/** Reads an address such as "B3" into 1-based column and row numbers, or null if it is not one. */
function readAddress(address: CellAddress): Parts | null {
  if (typeof address !== 'string' || address.length < 2 || address.length > 4) return null;
  const letter = address.charAt(0).toUpperCase();
  if (letter < 'A' || letter > 'Z') return null;
  const digits = address.slice(1);
  for (let i = 0; i < digits.length; i += 1) {
    const ch = digits.charAt(i);
    if (ch < '0' || ch > '9') return null;
  }
  const row = Number(digits);
  if (!Number.isInteger(row) || row < 1) return null;
  return { column: letter.charCodeAt(0) - CHAR_A + 1, row };
}

function write(parts: Parts): CellAddress {
  return `${String.fromCharCode(CHAR_A + parts.column - 1)}${parts.row}`;
}

/**
 * Orders two addresses top-to-bottom, left-to-right. Returns null when they are
 * not in one row or one column (or are not addresses).
 */
export function normaliseRange(
  a: CellAddress,
  b: CellAddress,
): { from: CellAddress; to: CellAddress } | null {
  const first = readAddress(a);
  const second = readAddress(b);
  if (first === null || second === null) return null;
  if (first.row !== second.row && first.column !== second.column) return null;
  const swap = first.row > second.row || (first.row === second.row && first.column > second.column);
  const low = swap ? second : first;
  const high = swap ? first : second;
  return { from: write(low), to: write(high) };
}

/**
 * Every Cell of a normalised range: a row range runs left to right, a column
 * range runs top to bottom. Returns [] for a range that is not one row or one column.
 */
export function rangeCells(from: CellAddress, to: CellAddress): CellAddress[] {
  const start = readAddress(from);
  const end = readAddress(to);
  if (start === null || end === null) return [];
  if (start.row !== end.row && start.column !== end.column) return [];
  const cells: CellAddress[] = [];
  if (start.row === end.row) {
    const lo = Math.min(start.column, end.column);
    const hi = Math.max(start.column, end.column);
    for (let column = lo; column <= hi && cells.length < 26; column += 1) {
      cells.push(write({ column, row: start.row }));
    }
  } else {
    const lo = Math.min(start.row, end.row);
    const hi = Math.max(start.row, end.row);
    for (let row = lo; row <= hi && row - lo < 26; row += 1) {
      cells.push(write({ column: start.column, row }));
    }
  }
  return cells;
}
