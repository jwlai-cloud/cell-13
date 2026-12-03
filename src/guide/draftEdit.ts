// Draft editing for the mouse path (Mansion design B). Pure: no DOM, no evaluator, no Level values.
// The Ledger owns the Draft; these helpers only compute the next text and cursor.
import type { CellAddress } from '../evaluator/types';
import type { GuideButton, LevelGuide } from '../level/schema';

export type DraftEdit = { draft: string; cursor: number };

/** The Cell text limit (tech.md: at most 64 characters per Cell). */
export const MAX_DRAFT = 64;

const clampIndex = (n: number, max: number): number => Math.min(max, Math.max(0, Math.floor(Number.isFinite(n) ? n : 0)));

/** Put `text` over the selection `[selStart, selEnd)`. Null when the result would pass 64 characters. */
export function insertAt(draft: string, selStart: number, selEnd: number, text: string): DraftEdit | null {
  const a = clampIndex(Math.min(selStart, selEnd), draft.length);
  const b = clampIndex(Math.max(selStart, selEnd), draft.length);
  const next = draft.slice(0, a) + text + draft.slice(b);
  if (next.length > MAX_DRAFT) return null;
  return { draft: next, cursor: a + text.length };
}

/** Delete the selection, or else the character before a collapsed cursor. The cursor never goes below 0. */
export function backspaceAt(draft: string, selStart: number, selEnd: number): DraftEdit {
  const a = clampIndex(Math.min(selStart, selEnd), draft.length);
  const b = clampIndex(Math.max(selStart, selEnd), draft.length);
  if (a !== b) return { draft: draft.slice(0, a) + draft.slice(b), cursor: a };
  if (a === 0) return { draft, cursor: 0 };
  return { draft: draft.slice(0, a - 1) + draft.slice(a), cursor: a - 1 };
}

/** A Draft that is a formula: it starts with `=` (leading spaces ignored). */
export function isFormulaDraft(draft: string): boolean {
  return draft.trimStart().startsWith('=');
}

function split(address: CellAddress): { col: number; row: number } {
  return { col: address.charCodeAt(0) - 65, row: Number(address.slice(1)) };
}

function join(col: number, row: number): CellAddress {
  return `${String.fromCharCode(65 + col)}${row}`;
}

/**
 * The range a drag from `from` to `to` writes. Same Cell: that Cell. Otherwise the release Cell snaps to
 * the longer of the two distances from the press Cell (ties keep the row), is clamped to the Grid, and
 * the Cell with the lower column letter or row number comes first.
 */
export function dragRange(from: CellAddress, to: CellAddress, grid: { columns: number; rows: number }): string {
  const a = split(from);
  const b = split(to);
  let col = Math.min(grid.columns - 1, Math.max(0, b.col));
  let row = Math.min(grid.rows, Math.max(1, b.row));
  if (col !== a.col && row !== a.row) {
    if (Math.abs(col - a.col) >= Math.abs(row - a.row)) row = a.row;
    else col = a.col;
  }
  if (col === a.col && row === a.row) return from;
  const first = col < a.col || row < a.row ? join(col, row) : from;
  const last = first === from ? join(col, row) : from;
  return `${first}:${last}`;
}

/** One Formula_Button. `digit` buttons carry their digit. */
export type FormulaButton =
  | { kind: 'digit'; digit: number }
  | { kind: '=' }
  | { kind: 'SUM(' }
  | { kind: ')' }
  | { kind: 'backspace' }
  | { kind: 'enter' };

/** The text a symbol button inserts. */
export function buttonText(button: 'digit' | '=' | 'SUM(' | ')', digit = 0): string {
  return button === 'digit' ? String(clampIndex(digit, 9)) : button;
}

const ALL_GROUPS: readonly GuideButton[] = ['digits', '=', 'SUM(', ')'];

/** Buttons for a Level: digits 0 to 9, `=`, `SUM(`, `)` as the guide asks (all without one), then ⌫ and Enter. */
export function visibleButtons(guide: LevelGuide | undefined): FormulaButton[] {
  const groups = new Set<GuideButton>(guide?.buttons ?? ALL_GROUPS);
  const out: FormulaButton[] = [];
  if (groups.has('digits')) for (let d = 0; d <= 9; d += 1) out.push({ kind: 'digit', digit: d });
  for (const g of ['=', 'SUM(', ')'] as const) if (groups.has(g)) out.push({ kind: g });
  out.push({ kind: 'backspace' }, { kind: 'enter' });
  return out;
}
