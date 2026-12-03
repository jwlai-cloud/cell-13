// Shared shell of the Complete_Card and the End_Card: an inline card (never a modal dialog) with a
// heading, one line of text and one big button. It slides in over 0.4 s, or appears at once under
// reduced motion. While it shows, the Ledger is `inert` so it takes no input. Copy and the button
// handler arrive as arguments; this module touches no evaluator or level code.
import { STARS_CSS } from './stars';

export type ActionCardCopy = {
  readonly title: string;
  readonly body: string;
  readonly buttonLabel: string;
  readonly regionLabel: string;
};

export type ActionCard = {
  readonly element: HTMLElement;
  readonly button: HTMLButtonElement;
  /** Replace the body line (the Complete_Card shows the Level's `solved` note). */
  setBody(text: string): void;
  /** Put a block (the Stars) between the heading and the body line, or clear it with null. */
  setExtra(node: HTMLElement | null): void;
  /** Show the card, focus its button and make the Ledger inert. Reduced motion skips the slide. */
  show(reducedMotion: boolean): void;
  hide(): void;
  dispose(): void;
};

/** Slide-in length in seconds (Requirement 6.1). */
export const CARD_SLIDE_SECONDS = 0.4;
/** Button size in pixels (Requirement 6.10: at least 44 by 44). */
export const CARD_BUTTON_MIN_PX = 44;
/** Smallest text size on a card in pixels. */
export const CARD_MIN_FONT_PX = 16;

export const ACTION_CARD_CSS = `
.c13-actioncard { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 5;
  box-sizing: border-box; width: 560px; max-width: 90%; padding: 28px 32px 30px; text-align: center;
  background: #fff4dc; border: 6px solid #f2b84b; border-radius: 28px; color: #3b2a4a;
  box-shadow: 0 10px 0 #b9812c, 0 18px 36px rgba(40, 10, 70, 0.45); }
.c13-actioncard[hidden] { display: none; }
.c13-actioncard.c13-slide { animation: c13-card-slide ${CARD_SLIDE_SECONDS}s cubic-bezier(0.2, 1.2, 0.4, 1) both; }
.c13-actioncard h2 { margin: 0; font: 400 64px "Caveat", cursive; line-height: 1; color: #e0559b; letter-spacing: 0.02em; }
.c13-actioncard p { margin: 12px 0 22px; font: 400 ${CARD_MIN_FONT_PX + 2}px "JetBrains Mono", monospace; line-height: 1.4; }
.c13-actioncard button { min-width: 200px; min-height: 56px; padding: 8px 32px; cursor: pointer;
  font: 700 26px "JetBrains Mono", monospace; color: #fff; background: #e0559b; border: 4px solid #8f2a66;
  border-radius: 999px; box-shadow: 0 6px 0 #8f2a66; }
.c13-actioncard button:hover { background: #ee6aac; }
.c13-actioncard button:active { transform: translateY(4px); box-shadow: 0 2px 0 #8f2a66; }
.c13-actioncard button:focus-visible { outline: 4px dotted #3b2a4a; outline-offset: 4px; }
@keyframes c13-card-slide { from { transform: translate(-50%, 160%); opacity: 0; }
  to { transform: translate(-50%, -50%); opacity: 1; } }
`;

export function createActionCard(
  parent: HTMLElement,
  copy: ActionCardCopy,
  onAction: () => void,
  inertTarget?: HTMLElement,
): ActionCard {
  const style = document.createElement('style');
  style.textContent = ACTION_CARD_CSS + STARS_CSS;
  document.head.appendChild(style);

  const element = document.createElement('section');
  element.className = 'c13-actioncard';
  element.setAttribute('role', 'region');
  element.setAttribute('aria-label', copy.regionLabel);
  element.hidden = true;

  const title = document.createElement('h2');
  title.textContent = copy.title;
  const extra = document.createElement('div');
  extra.className = 'c13-card-extra';
  const body = document.createElement('p');
  body.textContent = copy.body;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = copy.buttonLabel;
  element.append(title, extra, body, button);
  parent.appendChild(element);

  let fired = false;
  const act = (): void => {
    if (fired) return;
    fired = true;
    onAction();
  };
  button.addEventListener('click', act);
  // Enter and Space activate a real button natively; handling them here keeps the card working when
  // focus handling differs. preventDefault stops the native click from firing a second time.
  button.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      act();
    }
  });

  return {
    element,
    button,
    setBody(text) {
      body.textContent = text;
    },
    setExtra(node) {
      extra.replaceChildren(...(node ? [node] : []));
    },
    show(reducedMotion) {
      fired = false;
      element.className = reducedMotion ? 'c13-actioncard' : 'c13-actioncard c13-slide';
      element.hidden = false;
      if (inertTarget) inertTarget.inert = true;
      button.focus();
    },
    hide() {
      element.hidden = true;
      if (inertTarget) inertTarget.inert = false;
    },
    dispose() {
      if (inertTarget) inertTarget.inert = false;
      element.remove();
      style.remove();
    },
  };
}
