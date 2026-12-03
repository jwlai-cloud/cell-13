// Formula bar (the guest book line): an address chip and a real text input, so typing, pasting and touch keyboards just work.
// It holds no game state. The Ledger tells it what to show and hears about edits through callbacks.
// Text typed or pasted here is only ever Cell text: it is handed on as a string and never interpreted.
import type { CellAddress } from '../../evaluator/types';
import { MAX_CELL_CHARS } from './cell';
import { DISPLAY_FONT, LEDGER_THEME, NUMBER_FONT } from './theme';
import { CHIP_RANGE_JOIN } from '../../auditor/uiCopy';

export type FormulaChip = { kind: 'brass' | 'ref' | 'range' | 'text'; text: string };

/** Split formula text into display chips. Display only: it never decides what a formula means. */
export function formulaChips(text: string): FormulaChip[] {
  if (!text.startsWith('=')) return [];
  const chips: FormulaChip[] = [{ kind: 'brass', text: '=' }];
  const pattern = /([A-Za-z]+\()|([A-Za-z]\d+):([A-Za-z]\d+)|([A-Za-z]\d+)|(\))|([^A-Za-z()]+|[A-Za-z]+)/g;
  for (const m of text.slice(1).matchAll(pattern)) {
    if (m[1]) chips.push({ kind: 'brass', text: m[1].toUpperCase() });
    else if (m[2] && m[3]) chips.push({ kind: 'range', text: `${m[2].toUpperCase()} ${CHIP_RANGE_JOIN} ${m[3].toUpperCase()}` });
    else if (m[4]) chips.push({ kind: 'ref', text: m[4].toUpperCase() });
    else if (m[5]) chips.push({ kind: 'brass', text: ')' });
    else if (m[6] && m[6].trim() !== '') chips.push({ kind: 'text', text: m[6].trim() });
  }
  return chips;
}

/** Input height and text size in pixels (Requirement 5.13: at least 36 and 16; Charm visual review: larger). */
export const FORMULA_BAR_HEIGHT_PX = 44;
export const FORMULA_BAR_FONT_PX = 20;

/** Cut pasted or typed text to the Cell limit. */
export function clampDraft(text: string): string {
  return text.length > MAX_CELL_CHARS ? text.slice(0, MAX_CELL_CHARS) : text;
}

/** Accessible name of the input: it names the selected Cell. */
export function formulaBarLabel(address: CellAddress): string {
  return `Formula bar for cell ${address}. Type a number or a formula, Enter commits, Escape cancels.`;
}

export type FormulaBarDeps = {
  /** The text changed (typed, pasted or cut). Already clamped to 64 characters. */
  onInput: (text: string) => void;
  /** Enter was pressed in the input. */
  onEnter: () => void;
  /** Escape was pressed in the input. */
  onEscape: () => void;
  /** Focus left the input. */
  onBlur: () => void;
};

export type FormulaBar = {
  readonly element: HTMLElement;
  readonly input: HTMLInputElement;
  /** Show the selected Cell: address chip, accessible name and text. Skips a write when nothing changed. */
  show(address: CellAddress, text: string): void;
  focus(): void;
  hasFocus(): boolean;
  /** The input selection (the cursor when collapsed). */
  selection(): { start: number; end: number };
  /** Write text and the cursor as if typed, then run the same path as an input event. */
  write(text: string, cursor: number): void;
};

// The guest book line (handovers/15): a parchment strip with a quill, the brass room plate and the real input
// written on a ruled line, with the formula drawn as chips below it. Plain faces only.
export const FORMULA_BAR_CSS = `
.c13-formulabar { display: flex; align-items: center; gap: 8px; padding: 4px 10px 4px 36px; position: relative;
  border-radius: 8px; background: linear-gradient(180deg, #f7ecd0, ${LEDGER_THEME.parchment}); box-shadow: 0 3px 8px rgba(0,0,0,0.4); }
.c13-formulabar::before { content: ""; position: absolute; left: 8px; top: 50%; width: 22px; height: 22px; margin-top: -11px;
  background: var(--c13-quill) no-repeat center / contain; }
.c13-formulabar .c13-chip { flex: none; box-sizing: border-box; min-width: 44px; height: ${FORMULA_BAR_HEIGHT_PX - 8}px;
  padding: 0 8px; display: flex; align-items: center; justify-content: center; border-radius: 6px;
  background: linear-gradient(180deg, ${LEDGER_THEME.brassLight}, ${LEDGER_THEME.brass}); color: ${LEDGER_THEME.ink};
  font: 400 18px ${DISPLAY_FONT}; }
.c13-formulabar input { flex: 1; min-width: 0; box-sizing: border-box; height: ${FORMULA_BAR_HEIGHT_PX}px; padding: 0 6px;
  background: transparent; border: 0; border-bottom: 2px solid ${LEDGER_THEME.parchmentEdge}; color: ${LEDGER_THEME.ink};
  font: 400 ${FORMULA_BAR_FONT_PX}px ${NUMBER_FONT}; }
.c13-formulabar { flex-wrap: wrap; }
.c13-formulabar .c13-chips { flex: 1 0 calc(100% - 52px); max-width: calc(100% - 52px); display: flex; flex-wrap: wrap; gap: 4px; margin-left: 52px; }
.c13-formulabar .c13-chips:empty { display: none; }
.c13-formulabar .c13-fchip { padding: 0 6px; border-radius: 5px; font: 700 13px/18px ${NUMBER_FONT}; color: ${LEDGER_THEME.ink};
  animation: c13-chip-pop 0.2s ease-out both; }
.c13-formulabar .c13-fchip-brass { background: ${LEDGER_THEME.brass}; }
.c13-formulabar .c13-fchip-ref, .c13-formulabar .c13-fchip-range { background: ${LEDGER_THEME.cyanCell}; }
.c13-formulabar .c13-fchip-text { background: ${LEDGER_THEME.parchmentEdge}; }
.c13-reduced .c13-formulabar .c13-fchip { animation: none; }
@keyframes c13-chip-pop { from { transform: scale(0.6); opacity: 0; } to { transform: none; opacity: 1; } }
.c13-formulabar input:focus { outline: 3px dotted ${LEDGER_THEME.ink}; outline-offset: 1px; border-radius: 4px;
  border-bottom-color: ${LEDGER_THEME.ink}; box-shadow: 0 0 0 5px rgba(95, 243, 255, 0.55); }
`;

export function createFormulaBar(deps: FormulaBarDeps): FormulaBar {
  const element = document.createElement('div');
  element.className = 'c13-formulabar';
  const chip = document.createElement('span');
  chip.className = 'c13-chip';
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = MAX_CELL_CHARS;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('spellcheck', 'false');
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('autocorrect', 'off');
  const chipRow = document.createElement('span');
  chipRow.className = 'c13-chips';
  chipRow.setAttribute('aria-hidden', 'true');
  let chipText = '';
  const drawChips = (text: string): void => {
    if (text === chipText) return;
    chipText = text;
    chipRow.textContent = '';
    for (const c of formulaChips(text)) {
      const el = document.createElement('span');
      el.className = `c13-fchip c13-fchip-${c.kind}`;
      el.textContent = c.text;
      chipRow.append(el);
    }
  };
  element.append(chip, input, chipRow);

  input.addEventListener('input', () => {
    const clamped = clampDraft(input.value);
    if (clamped !== input.value) input.value = clamped;
    drawChips(clamped);
    deps.onInput(clamped);
  });
  input.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      deps.onEnter();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      deps.onEscape();
    }
  });
  input.addEventListener('blur', () => deps.onBlur());

  return {
    element,
    input,
    show(address, text) {
      if (chip.textContent !== address) chip.textContent = address;
      const label = formulaBarLabel(address);
      if (input.getAttribute('aria-label') !== label) input.setAttribute('aria-label', label);
      if (input.value !== text) input.value = text;
      drawChips(text);
    },
    focus: () => input.focus({ preventScroll: true }),
    hasFocus: () => document.activeElement === input,
    selection: () => ({ start: input.selectionStart ?? input.value.length, end: input.selectionEnd ?? input.value.length }),
    write(text, cursor) {
      const clamped = clampDraft(text);
      input.value = clamped;
      const at = Math.min(cursor, clamped.length);
      try {
        input.setSelectionRange(at, at);
      } catch {
        // Some input types refuse a selection; the text still lands.
      }
      drawChips(clamped);
      deps.onInput(clamped);
    },
  };
}
