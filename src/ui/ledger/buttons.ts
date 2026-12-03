// Formula_Buttons (Mansion design L, Requirement 14; handovers/15 "brass keys"): round brass keys like an
// old cash register. Digits form a 5-wide keypad, then one row of `=`, `SUM(`, `)`, `⌫` and the green
// Enter bell. When digits and formula symbols are both shown (Level 4, Sandbox), all keys share one
// dense wrapping row instead, so the Ledger column fits in 720 px. Only the buttons the Level needs are shown. Every key calls `preventDefault()` on
// `mousedown`, so pressing it never blurs the Formula_Bar and never cancels the Draft.
import type { FormulaButton } from '../../guide/draftEdit';
import { FORMULA_BUTTON_LABELS } from '../../auditor/uiCopy';
import { DISPLAY_FONT, LEDGER_THEME, NUMBER_FONT } from './theme';

const T = LEDGER_THEME;

export const BUTTONS_CSS = `
.c13-keys { display: flex; flex-direction: column; gap: 6px; align-items: center; }
.c13-keys .c13-keyrow { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; }
.c13-keys button { box-sizing: border-box; min-width: 44px; min-height: 44px; padding: 0 8px; border-radius: 22px;
  cursor: pointer; border: 2px solid #6b4a17; color: ${T.ink}; font: 700 20px ${NUMBER_FONT};
  background: radial-gradient(circle at 35% 30%, ${T.brassLight}, ${T.brass} 60%, #7a5a22);
  box-shadow: 0 3px 0 #3b2709, 0 4px 8px rgba(0,0,0,0.45); transition: transform 0.08s ease-out; }
.c13-keys button:active { transform: translateY(2px); box-shadow: 0 1px 0 #3b2709; }
.c13-keys button:focus-visible { outline: 3px solid ${T.cyan}; outline-offset: 2px; }
.c13-keys .c13-key-word { font: 400 18px ${DISPLAY_FONT}; }
.c13-keys .c13-key-enter { min-width: 104px; color: #ffffff; border-color: #134d1f; font: 700 18px ${DISPLAY_FONT};
  background: radial-gradient(circle at 35% 30%, #3fa553, ${T.enterGreen} 65%, #17541f); }
.c13-keys[data-dense] .c13-keyrow { gap: 5px; max-width: 352px; }
.c13-keys[data-dense] .c13-key-enter { min-width: 96px; }
.c13-ledger:has(.c13-keys[data-dense]) { gap: 5px; }
.c13-ledger:has(.c13-keys[data-dense]) .c13-margin { font-size: 19px; line-height: 1.15; }
.c13-ledger:has(.c13-keys[data-dense]) .c13-rack:not(.c13-rack-small) .c13-cell { height: 70px; padding: 2px 6px; }
.c13-ledger:has(.c13-keys[data-dense]) .c13-rack:not(.c13-rack-small) .c13-num,
.c13-ledger:has(.c13-keys[data-dense]) .c13-rack:not(.c13-rack-small) .c13-val { font-size: 24px; }
.c13-reduced .c13-keys button { transition: none; }
.c13-reduced .c13-keys button:active { transform: none; }
`;

export type ButtonsDeps = {
  /** A digit or symbol key: the text to insert. */
  onText: (text: string) => void;
  onBackspace: () => void;
  onEnter: () => void;
};

/** Visible text and accessible name of one button. */
export function buttonLabel(b: FormulaButton): { text: string; name: string } {
  const L = FORMULA_BUTTON_LABELS;
  switch (b.kind) {
    case 'digit':
      return { text: String(b.digit), name: L.digitName.replace('{digit}', String(b.digit)) };
    case '=':
      return L.equals;
    case 'SUM(':
      return L.sum;
    case ')':
      return L.close;
    case 'backspace':
      return L.backspace;
    case 'enter':
      return L.enter;
  }
}

/** True when the keypad shows digits and at least one formula symbol (`=`, `SUM(` or `)`). */
export function isDenseKeypad(buttons: readonly FormulaButton[]): boolean {
  const hasDigit = buttons.some((b) => b.kind === 'digit');
  const hasSymbol = buttons.some((b) => b.kind === '=' || b.kind === 'SUM(' || b.kind === ')');
  return hasDigit && hasSymbol;
}

export type FormulaButtons = {
  readonly element: HTMLElement;
  /** Rebuild when the Level's button list changes (cheap no-op otherwise). */
  render(buttons: readonly FormulaButton[]): void;
};

export function createFormulaButtons(deps: ButtonsDeps): FormulaButtons {
  const element = document.createElement('div');
  element.className = 'c13-keys';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', FORMULA_BUTTON_LABELS.groupName);
  let builtKey = '';

  const make = (b: FormulaButton): HTMLButtonElement => {
    const el = document.createElement('button');
    el.type = 'button';
    const label = buttonLabel(b);
    el.textContent = label.text;
    el.setAttribute('aria-label', label.name);
    el.dataset['key'] = b.kind === 'digit' ? String(b.digit) : b.kind;
    if (b.kind === 'enter') el.className = 'c13-key-enter';
    else if (b.kind === 'SUM(') el.className = 'c13-key-word';
    // Keep focus (and the Draft) in the Formula_Bar.
    el.addEventListener('mousedown', (event) => event.preventDefault());
    el.addEventListener('click', () => {
      if (b.kind === 'enter') deps.onEnter();
      else if (b.kind === 'backspace') deps.onBackspace();
      else deps.onText(b.kind === 'digit' ? String(b.digit) : b.kind);
    });
    return el;
  };

  return {
    element,
    render(buttons) {
      const key = buttons.map((b) => (b.kind === 'digit' ? b.digit : b.kind)).join(',');
      if (key === builtKey) return;
      builtKey = key;
      element.replaceChildren();
      const digits = buttons.filter((b) => b.kind === 'digit');
      const rest = buttons.filter((b) => b.kind !== 'digit');
      // Dense: digits together with formula symbols (Level 4, Sandbox). One wrapping row of up to seven
      // keys saves a whole row of height so the Ledger column fits in 720 px.
      const dense = isDenseKeypad(buttons);
      if (dense) element.dataset['dense'] = 'true';
      else delete element.dataset['dense'];
      if (dense) {
        const row = document.createElement('div');
        row.className = 'c13-keyrow';
        for (const b of [...digits, ...rest]) row.appendChild(make(b));
        element.appendChild(row);
        return;
      }
      for (let i = 0; i < digits.length; i += 5) {
        const row = document.createElement('div');
        row.className = 'c13-keyrow';
        for (const b of digits.slice(i, i + 5)) row.appendChild(make(b));
        element.appendChild(row);
      }
      const row = document.createElement('div');
      row.className = 'c13-keyrow';
      for (const b of rest) row.appendChild(make(b));
      element.appendChild(row);
    },
  };
}
