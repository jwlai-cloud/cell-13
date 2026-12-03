// Ledger editing model and flash helpers. Pure logic: no DOM, so it is unit-tested directly.
// The DOM Ledger (Ledger.ts) feeds it key presses and clicks and draws the state it reports.
// It never parses or evaluates formulas: it hands raw text to `commit` and the pipeline does the rest.
import type { CellAddress, Diagnostic, GridShape } from '../../evaluator/types';

/** Longest text a Cell accepts, matching the Evaluator's bound. */
export const MAX_CELL_CHARS = 64;

/** Milliseconds between neighbouring steps of a dependency-order flash. */
export const FLASH_STEP_MS = 120;

export type LedgerGrid = GridShape;

export function addressOf(column: number, row: number): CellAddress {
  return `${String.fromCharCode(65 + column)}${row}`;
}

/** Column and row (0-based column, 1-based row) of an in-grid address, or null. */
export function locate(address: CellAddress, grid: LedgerGrid): { column: number; row: number } | null {
  const m = /^([A-Z])([1-9][0-9]*)$/.exec(address);
  if (!m) return null;
  const column = m[1]!.charCodeAt(0) - 65;
  const row = Number(m[2]);
  if (column >= grid.columns || row > grid.rows) return null;
  return { column, row };
}

/** All in-grid addresses in reading order. */
export function gridAddresses(grid: LedgerGrid): CellAddress[] {
  const out: CellAddress[] = [];
  for (let row = 1; row <= grid.rows; row += 1) {
    for (let column = 0; column < grid.columns; column += 1) out.push(addressOf(column, row));
  }
  return out;
}

export type KeyInfo = { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean };

export type LedgerModelDeps = {
  grid: () => LedgerGrid;
  getText: (address: CellAddress) => string;
  getSelection: () => CellAddress;
  select: (address: CellAddress) => void;
  /** Called once per Enter in edit mode. The pipeline evaluates the Grid once in response. */
  commit: (address: CellAddress, text: string) => void;
};

export type LedgerEditState = { editing: boolean; draft: string };

export type LedgerModel = {
  getState(): LedgerEditState;
  /** Select a Cell. Any edit in progress is discarded. */
  click(address: CellAddress): void;
  /** The Formula_Bar text changed (typed or pasted): start or update the draft, cut to 64 characters. */
  setDraft(text: string): void;
  /** Returns true when the key was used, so the caller can stop the browser's default action. */
  handleKey(info: KeyInfo): boolean;
};

// The key rack is a mini-map of the building: row 1 is the ground floor at the bottom, so ArrowUp goes one
// floor up (the next row number) and ArrowDown one floor down (handovers/15).
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/** Row numbers of the key rack from top to bottom: the top floor first, row 1 (the ground floor) last. */
export function rackRows(grid: LedgerGrid): number[] {
  const rows: number[] = [];
  for (let row = grid.rows; row >= 1; row -= 1) rows.push(row);
  return rows;
}

/** True for a plain integer of one to three digits, the text that shows as a big number (`.c13-num`). */
export function isPlainNumber(raw: string): boolean {
  return /^[0-9]{1,3}$/.test(raw);
}

export function createLedgerModel(deps: LedgerModelDeps): LedgerModel {
  let editing = false;
  let draft = '';

  function stop(): void {
    editing = false;
    draft = '';
  }

  return {
    getState: () => ({ editing, draft }),

    click(address) {
      if (!locate(address, deps.grid())) return;
      stop();
      deps.select(address);
    },

    setDraft(text) {
      editing = true;
      draft = text.slice(0, MAX_CELL_CHARS);
    },

    handleKey(info) {
      if (info.ctrlKey || info.metaKey || info.altKey) return false;
      const { key } = info;

      if (editing) {
        if (key === 'Enter') {
          const address = deps.getSelection();
          const text = draft;
          stop();
          deps.commit(address, text);
          return true;
        }
        if (key === 'Escape') {
          stop();
          return true;
        }
        if (key === 'Backspace') {
          draft = draft.slice(0, -1);
          return true;
        }
        if (key.length === 1) {
          if (draft.length < MAX_CELL_CHARS) draft += key;
          return true;
        }
        return false;
      }

      const arrow = ARROWS[key];
      if (arrow) {
        const grid = deps.grid();
        const here = locate(deps.getSelection(), grid);
        if (!here) return true;
        const column = Math.min(grid.columns - 1, Math.max(0, here.column + arrow[0]));
        const row = Math.min(grid.rows, Math.max(1, here.row + arrow[1]));
        deps.select(addressOf(column, row));
        return true;
      }
      if (key === 'Enter') {
        // Enter on a resting Cell opens it for editing with its current text.
        editing = true;
        draft = deps.getText(deps.getSelection()).slice(0, MAX_CELL_CHARS);
        return true;
      }
      if (key === 'Backspace' || key === 'Delete') {
        editing = true;
        draft = '';
        return true;
      }
      if (key.length === 1) {
        // Typing over a resting Cell starts a fresh entry.
        editing = true;
        draft = key;
        return true;
      }
      return false;
    },
  };
}

/** Cells whose text differs between two readings, in reading order. */
export function changedCells(
  previous: ReadonlyMap<CellAddress, string>,
  current: ReadonlyMap<CellAddress, string>,
  grid: LedgerGrid,
): CellAddress[] {
  return gridAddresses(grid).filter((a) => (previous.get(a) ?? '') !== (current.get(a) ?? ''));
}

/**
 * Flash order after an edit: the changed Cells first, then every Cell that reads them,
 * directly or through a chain, nearest first. `dependencies` maps a Cell to the Cells it reads.
 * Each Cell appears once with its step (0 for changed Cells). Cycles cannot loop: a Cell is visited once.
 */
export function flashOrder(
  changed: readonly CellAddress[],
  dependencies: ReadonlyMap<CellAddress, readonly CellAddress[]>,
  grid: LedgerGrid,
): Array<{ address: CellAddress; step: number }> {
  const readers = new Map<CellAddress, CellAddress[]>();
  for (const address of gridAddresses(grid)) {
    for (const source of dependencies.get(address) ?? []) {
      const list = readers.get(source) ?? [];
      list.push(address);
      readers.set(source, list);
    }
  }
  const seen = new Set<CellAddress>(changed);
  const out = changed.map((address) => ({ address, step: 0 }));
  let frontier: CellAddress[] = [...changed];
  let step = 0;
  while (frontier.length > 0) {
    step += 1;
    const next: CellAddress[] = [];
    for (const source of frontier) {
      for (const reader of readers.get(source) ?? []) {
        if (seen.has(reader)) continue;
        seen.add(reader);
        next.push(reader);
        out.push({ address: reader, step });
      }
    }
    frontier = next;
  }
  return out;
}

export type Stamp = { label: string; reason: string };

const STAMP_LABELS: Record<Diagnostic['kind'], string> = {
  parse: 'REJECTED',
  range: 'OUT OF GRID',
  cycle: 'LOOP',
};

/**
 * Accessible name for a Cell: "B2, empty", "B2, 5", "B2, formula =A1, value 5". A Cell with a
 * diagnostic adds the stamp label and reason, so the problem is spoken and not only coloured.
 */
export function cellAriaLabel(
  address: CellAddress,
  raw: string,
  value: number,
  diagnostics: readonly Diagnostic[],
): string {
  let label: string;
  if (raw === '') label = `${address}, empty`;
  else if (raw.startsWith('=')) label = `${address}, formula ${raw}, value ${value}`;
  else label = `${address}, ${raw}`;
  const stamp = stampFor(address, diagnostics);
  return stamp ? `${label}, ${stamp.label.toLowerCase()}: ${stamp.reason}` : label;
}

/** The red-ink stamp for a Cell, or null when the Cell has no diagnostic. */
export function stampFor(address: CellAddress, diagnostics: readonly Diagnostic[]): Stamp | null {
  const found = diagnostics.find((d) => d.address === address);
  return found ? { label: STAMP_LABELS[found.kind], reason: found.reason } : null;
}

/** How long a Cell shakes after invalid input, in milliseconds (Charm 13.4: at most 0.4 s). */
export const SHAKE_MS = 400;

/** Stable key of a parse or range diagnostic, so a repeat of the same problem is not "new". */
function problemKey(d: Diagnostic): string {
  return `${d.address}|${d.kind}|${d.reason}`;
}

/**
 * Cells that should shake after a render. A Cell shakes when it carries a parse or range diagnostic that
 * was not there before, or when the invalid tick rose and the selected Cell (the one just committed)
 * still carries such a diagnostic. Returns the keys to remember for the next render. Pure.
 */
export function shakeTargets(
  previousKeys: ReadonlySet<string>,
  diagnostics: readonly Diagnostic[],
  invalidTickRose: boolean,
  selection: CellAddress,
): { cells: CellAddress[]; keys: Set<string> } {
  const keys = new Set<string>();
  const cells: CellAddress[] = [];
  for (const d of diagnostics) {
    if (d.kind === 'cycle') continue;
    const key = problemKey(d);
    keys.add(key);
    const isNew = !previousKeys.has(key);
    if ((isNew || (invalidTickRose && d.address === selection)) && !cells.includes(d.address)) cells.push(d.address);
  }
  return { cells, keys };
}

/**
 * Mark every Cycle_Member Cell with `data-cycle="true"` while haunted and clear it everywhere else
 * (Mansion 11.7: a red glow next to the LOOP stamp). Cells are anything with a `dataset`. Pure apart from
 * the datasets it writes.
 */
export function applyCycle(
  cells: ReadonlyMap<CellAddress, { dataset: Record<string, string | undefined> }>,
  members: readonly CellAddress[],
  haunted: boolean,
): void {
  const set = new Set(haunted ? members : []);
  for (const [address, el] of cells) {
    if (set.has(address)) el.dataset['cycle'] = 'true';
    else delete el.dataset['cycle'];
  }
}

/**
 * Mark one Cell as hovered (`data-hover="true"`) and clear every other. `null` clears all. Cells are
 * anything with a `dataset`, so this is testable without a DOM. Returns the address now hovered, or null
 * when the address is not a Cell of the Ledger.
 */
export function applyHover(
  cells: ReadonlyMap<CellAddress, { dataset: Record<string, string | undefined> }>,
  address: CellAddress | null,
): CellAddress | null {
  const known = address !== null && cells.has(address) ? address : null;
  for (const [a, el] of cells) {
    if (a === known) el.dataset['hover'] = 'true';
    else delete el.dataset['hover'];
  }
  return known;
}
