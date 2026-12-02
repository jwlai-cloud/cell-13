// Formula bar: an address chip and a real text input, so typing, pasting and touch keyboards just work.
// It holds no game state. The Ledger tells it what to show and hears about edits through callbacks.
// Text typed or pasted here is only ever Cell text: it is handed on as a string and never interpreted.
import type { CellAddress } from '../../evaluator/types';
import { MAX_CELL_CHARS } from './cell';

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
};

export const FORMULA_BAR_CSS = `
.c13-formulabar { display: flex; align-items: center; gap: 8px; }
.c13-formulabar .c13-chip { flex: none; box-sizing: border-box; min-width: 44px; height: ${FORMULA_BAR_HEIGHT_PX}px;
  padding: 0 8px; display: flex; align-items: center; justify-content: center; background: #ffd9a8;
  border: 3px solid #b58a51; border-radius: 10px; font: 700 20px "JetBrains Mono", monospace; color: #2a2118; }
.c13-formulabar input { flex: 1; min-width: 0; box-sizing: border-box; height: ${FORMULA_BAR_HEIGHT_PX}px; padding: 0 10px;
  background: #fff; border: 3px solid #b58a51; border-radius: 10px; color: #2a2118;
  font: 400 ${FORMULA_BAR_FONT_PX}px "JetBrains Mono", monospace; }
.c13-formulabar input:focus { outline: 3px dotted #2a2118; outline-offset: 2px; border-color: #e0559b; }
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
  element.append(chip, input);

  input.addEventListener('input', () => {
    const clamped = clampDraft(input.value);
    if (clamped !== input.value) input.value = clamped;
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
    },
    focus: () => input.focus(),
    hasFocus: () => document.activeElement === input,
  };
}
