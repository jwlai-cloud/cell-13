// Menu confirm card (handover 19): a small parchment card in the style of the other cards, with one line
// and two buttons, Stay (focused first) and Main menu. Escape and Stay close it and change nothing. While it
// is open the Ledger is `inert` and Tab and Shift+Tab cycle between the two buttons; on close, focus goes
// back to the element `returnFocus` names (the Menu button). Like the other cards it is an inline region,
// not a dialog window. Copy and the handler arrive as arguments; it touches no evaluator or level code.
import { parchmentCardCss } from './cardTheme';
import { CARD_BUTTON_MIN_PX, CARD_MIN_FONT_PX } from './actionCard';
import { resetScroll } from '../layout/Layout';

export type ConfirmCardCopy = {
  readonly line: string;
  readonly stayLabel: string;
  readonly leaveLabel: string;
  readonly regionLabel: string;
};

export type ConfirmCardOptions = {
  /** Made inert while the card is open (the Ledger). */
  inertTarget?: HTMLElement;
  /** Takes focus back when the card closes with Stay or Escape (the Menu button). */
  returnFocus?: () => HTMLElement | null;
};

export type ConfirmCard = {
  readonly element: HTMLElement;
  readonly stayButton: HTMLButtonElement;
  readonly leaveButton: HTMLButtonElement;
  readonly isOpen: boolean;
  /** Show the card, make the Ledger inert and focus Stay. */
  open(): void;
  /** Close without leaving (Stay, Escape): release the Ledger and return focus. */
  close(): void;
  dispose(): void;
};

export const CONFIRM_CARD_CSS = `
.c13-confirmcard { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 6;
  box-sizing: border-box; width: 460px; max-width: 90%; padding: 22px 28px 24px; text-align: center; }
${parchmentCardCss('.c13-confirmcard')}
.c13-confirmcard[hidden] { display: none; }
.c13-confirmcard p { margin: 0 0 20px; font: 400 ${CARD_MIN_FONT_PX + 6}px/1.35 "IM Fell English", Georgia, serif; }
.c13-confirmcard .c13-confirm-row { display: flex; gap: 16px; justify-content: center; }
.c13-confirmcard button { min-width: 150px; min-height: ${CARD_BUTTON_MIN_PX + 8}px; padding: 6px 22px; cursor: pointer;
  font: 400 24px "IM Fell English", Georgia, serif; }
`;

export function createConfirmCard(
  parent: HTMLElement,
  copy: ConfirmCardCopy,
  onLeave: () => void,
  options: ConfirmCardOptions = {},
): ConfirmCard {
  const style = document.createElement('style');
  style.textContent = CONFIRM_CARD_CSS;
  document.head.appendChild(style);

  const element = document.createElement('section');
  element.className = 'c13-confirmcard';
  element.setAttribute('role', 'region');
  element.setAttribute('aria-label', copy.regionLabel);
  element.hidden = true;

  const line = document.createElement('p');
  line.id = 'c13-confirm-line';
  line.textContent = copy.line;
  element.setAttribute('aria-describedby', line.id);
  const row = document.createElement('div');
  row.className = 'c13-confirm-row';
  const stayButton = document.createElement('button');
  stayButton.type = 'button';
  stayButton.textContent = copy.stayLabel;
  const leaveButton = document.createElement('button');
  leaveButton.type = 'button';
  leaveButton.textContent = copy.leaveLabel;
  row.append(stayButton, leaveButton);
  element.append(line, row);
  parent.appendChild(element);

  let open = false;
  // Keys are heard on the document while the card is open, so Escape and the Tab trap still work when focus
  // has left the card (for example to `body` after a click on the backdrop).
  const onKeydown = (event: KeyboardEvent): void => {
    if (!open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      stay();
      return;
    }
    if (event.key === 'Tab') {
      // Focus trap: the two buttons are the only stops while the card is open.
      event.preventDefault();
      const onStay = event.target === stayButton;
      (onStay ? leaveButton : stayButton).focus({ preventScroll: true });
    }
  };
  const release = (): void => {
    if (open) document.removeEventListener('keydown', onKeydown);
    open = false;
    element.hidden = true;
    if (options.inertTarget) options.inertTarget.inert = false;
  };
  const stay = (): void => {
    if (!open) return;
    release();
    options.returnFocus?.()?.focus({ preventScroll: true });
  };
  const leave = (): void => {
    if (!open) return;
    release();
    onLeave();
  };
  stayButton.addEventListener('click', stay);
  leaveButton.addEventListener('click', leave);

  return {
    element,
    stayButton,
    leaveButton,
    get isOpen() {
      return open;
    },
    open() {
      if (open) return;
      open = true;
      document.addEventListener('keydown', onKeydown);
      element.hidden = false;
      if (options.inertTarget) options.inertTarget.inert = true;
      stayButton.focus({ preventScroll: true });
      resetScroll(parent);
    },
    close: stay,
    dispose() {
      release();
      element.remove();
      style.remove();
    },
  };
}
