// Title card: an inline card (never a modal dialog) with the game name, one line, three small
// pictures drawn in code and a Start button. It takes copy and a Start handler as arguments and
// touches no evaluator or level code. While it shows, the Ledger is `inert` so it takes no input.
// It mounts in the full-frame overlay, centred on the frame, over the Title_Backdrop; if the backdrop
// fails to load, main.ts moves it back over the live Hotel.
import { CARD_THEME, parchmentCardCss } from './cardTheme';
import { resetScroll } from '../layout/Layout';

export type TitleCardCopy = {
  readonly name: string;
  readonly line: string;
  readonly captions: readonly [string, string, string];
  readonly startLabel: string;
  /** Main button text with saved progress past Level 1 (handover 19); `{n}` is the Level number. */
  readonly continueLabel?: string;
  /** The smaller button under Continue that clears the saved progress. */
  readonly startOverLabel?: string;
  /** The small Free play text link under Start (handover 18). No link without a label and a handler. */
  readonly freePlayLabel?: string;
  readonly regionLabel: string;
  /** Loading line while models load; `{done}` and `{total}` are filled in. */
  readonly loadingLine: string;
};

export type TitleCardHandlers = {
  /** The Player activated Start (click, Enter or Space). Fired once per `show()`. */
  onStart: () => void;
  /** The Player activated the Free play link: open the sandbox. Fired once per `show()`, never with Start. */
  onFreePlay?: () => void;
  /** The Player activated Start over (only shown with saved progress past Level 1). Fired once per `show()`. */
  onStartOver?: () => void;
};

export type TitleCard = {
  readonly element: HTMLElement;
  readonly button: HTMLButtonElement;
  /** The small loading line under Start. Hidden once loading is done. */
  readonly loading: HTMLElement;
  /** The Free play text link under Start, or null when the copy or handler is missing. */
  readonly freePlay: HTMLButtonElement | null;
  /** The Start over button, or null when the copy or handler is missing. Hidden without saved progress. */
  readonly startOver: HTMLButtonElement | null;
  /**
   * Saved progress (handover 19): with a Level past 1 the main button reads "Continue (Level N)" and Start
   * over shows; with null or 1 the card is the plain one, Start and the Free play link.
   */
  setProgress(levelNumber: number | null): void;
  /** The Level the main button continues at, or null when it is a plain Start. */
  readonly continueLevel: number | null;
  /** Show the card, focus the Start button and make `inertTarget` inert. */
  show(): void;
  /** Hide the card and release `inertTarget`. */
  hide(): void;
  /**
   * Model loading progress. While `done < total`, Start is disabled and the loading line shows
   * "… done of total". Once `done >= total`, Start enables, the line hides and, if the card is showing,
   * Start takes focus. Before the first call Start is enabled.
   */
  setLoading(done: number, total: number): void;
  dispose(): void;
};

/** Fill the loading line template. */
export function loadingText(template: string, done: number, total: number): string {
  return template.replace('{done}', String(done)).replace('{total}', String(total));
}

/** Start button size in pixels (Requirement 2.10: at least 44 by 44). */
export const START_BUTTON_MIN_PX = 44;
/** Smallest text size on the card in pixels (Requirement 2.10: at least 16). */
export const TITLE_CARD_MIN_FONT_PX = 16;

// Parchment in a Gold_Frame (Mansion 19.3); colours and the frame come from cardTheme.ts.
export const TITLE_CARD_CSS = `
.c13-titlecard { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 5;
  box-sizing: border-box; width: 640px; padding: 26px 32px 28px; text-align: center; }
${parchmentCardCss('.c13-titlecard')}
.c13-titlecard[hidden] { display: none; }
.c13-titlecard h2 { margin: 0; font: 400 76px "Caveat", cursive; line-height: 1; letter-spacing: 0.02em; }
.c13-titlecard .c13-title-line { margin: 6px 0 20px; font: 400 24px "IM Fell English", Georgia, serif; }
.c13-titlecard .c13-steps { display: flex; gap: 14px; margin: 0 0 24px; padding: 0; list-style: none; }
.c13-titlecard .c13-steps li { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 10px 8px; background: ${CARD_THEME.parchmentLight}; border: 2px solid ${CARD_THEME.goldDark}; border-radius: 12px;
  font: 400 ${TITLE_CARD_MIN_FONT_PX}px "JetBrains Mono", monospace; line-height: 1.3; }
.c13-titlecard .c13-steps svg { width: 128px; height: 96px; }
.c13-titlecard button { min-width: 180px; min-height: 56px; padding: 8px 32px; cursor: pointer;
  font: 400 30px "IM Fell English", Georgia, serif; }
.c13-titlecard button:disabled { cursor: progress; opacity: 0.6; transform: none; }
.c13-titlecard .c13-title-loading { margin: 12px 0 0; font: 400 16px "JetBrains Mono", monospace; }
.c13-titlecard .c13-title-loading[hidden] { display: none; }
.c13-titlecard .c13-title-freeplay { display: block; margin: 10px auto 0; min-width: 0; min-height: 44px; padding: 4px 12px;
  background: none; border: none; box-shadow: none; color: ${CARD_THEME.ink}; text-decoration: underline;
  font: 400 18px "IM Fell English", Georgia, serif; }
.c13-titlecard .c13-title-startover { display: block; margin: 12px auto 0; min-width: 150px; min-height: 44px; padding: 4px 20px;
  font: 400 20px "IM Fell English", Georgia, serif; }
.c13-titlecard .c13-title-startover[hidden] { display: none; }
.c13-titlecard .c13-title-freeplay:hover { background: none; color: ${CARD_THEME.inkRed}; }
`;

const SVG_NS = 'http://www.w3.org/2000/svg';

type Attrs = Record<string, string | number>;

function svgEl(tag: string, attrs: Attrs, ...children: Element[]): Element {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
  for (const child of children) el.appendChild(child);
  return el;
}

function svgText(x: number, y: number, size: number, fill: string, text: string): Element {
  const el = svgEl('text', {
    x,
    y,
    'font-size': size,
    'font-family': 'JetBrains Mono, monospace',
    'font-weight': 700,
    'text-anchor': 'middle',
    fill,
  });
  el.textContent = text;
  return el;
}

function picture(...children: Element[]): Element {
  return svgEl('svg', { viewBox: '0 0 128 96', 'aria-hidden': 'true', focusable: 'false' }, ...children);
}

/** Picture 1 (play-test 16, item 6): a little hotel of four arched rooms, one lit, with an arrow cursor on it. */
export function clickPicture(): Element {
  const parts: Element[] = [
    // Roof and walls.
    svgEl('path', { d: 'M14 30 L64 6 L114 30 Z', fill: '#5a3d7a', stroke: '#3b2a4a', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }),
    svgEl('rect', { x: 18, y: 30, width: 92, height: 60, rx: 4, fill: '#7a2e3a', stroke: '#3b2a4a', 'stroke-width': 2.5 }),
  ];
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 2; c += 1) {
      const lit = r === 1 && c === 0;
      const x = 26 + c * 42;
      const y = 36 + r * 27;
      parts.push(
        svgEl('path', {
          d: `M${x} ${y + 22} L${x} ${y + 9} Q${x} ${y} ${x + 17} ${y} Q${x + 34} ${y} ${x + 34} ${y + 9} L${x + 34} ${y + 22} Z`,
          fill: lit ? '#ffd24a' : '#3a2f5c',
          stroke: lit ? '#5ff0e6' : '#b58a51',
          'stroke-width': lit ? 3 : 2,
        }),
      );
    }
  }
  const cursor = svgEl('path', {
    d: 'M44 70 L44 92 L50 86 L54 95 L58 93 L54 84 L62 84 Z',
    fill: '#fff',
    stroke: '#3b2a4a',
    'stroke-width': 2,
    'stroke-linejoin': 'round',
  });
  return picture(...parts, cursor);
}

/** Picture 2 (play-test 16, item 6): round brass Formula_Buttons, a 7, an = and the green Enter. */
export function typePicture(): Element {
  const keys: Element[] = [];
  const brass: Array<[number, number, string]> = [
    [26, 32, '7'],
    [58, 32, '='],
    [90, 32, '3'],
  ];
  for (const [cx, cy, label] of brass) {
    keys.push(svgEl('circle', { cx, cy, r: 14, fill: '#e2b04a', stroke: '#8f5a1c', 'stroke-width': 3 }));
    keys.push(svgText(cx, cy + 6, 16, '#3b2a4a', label));
  }
  const enter = svgEl('rect', { x: 30, y: 60, width: 68, height: 26, rx: 13, fill: '#2f9e5a', stroke: '#1d5e37', 'stroke-width': 3 });
  return picture(...keys, enter, svgText(64, 78, 14, '#fff', 'Enter'));
}

/** Picture 3: a lit window with a friendly ghost inside. */
export function hotelPicture(): Element {
  const frame = svgEl('rect', { x: 26, y: 8, width: 76, height: 82, rx: 12, fill: '#ffd24a', stroke: '#8f5a1c', 'stroke-width': 4 });
  const ghost = svgEl('path', {
    d: 'M44 78 L44 44 Q44 26 64 26 Q84 26 84 44 L84 78 L77 71 L70 78 L64 71 L58 78 L51 71 Z',
    fill: '#b9f2dc',
    stroke: '#3b2a4a',
    'stroke-width': 3,
    'stroke-linejoin': 'round',
  });
  const eyes = [
    svgEl('circle', { cx: 57, cy: 44, r: 4, fill: '#3b2a4a' }),
    svgEl('circle', { cx: 71, cy: 44, r: 4, fill: '#3b2a4a' }),
  ];
  const smile = svgEl('path', { d: 'M58 54 Q64 60 70 54', fill: 'none', stroke: '#3b2a4a', 'stroke-width': 2.5, 'stroke-linecap': 'round' });
  const blush = [
    svgEl('circle', { cx: 52, cy: 52, r: 3.5, fill: '#ff9ec7' }),
    svgEl('circle', { cx: 76, cy: 52, r: 3.5, fill: '#ff9ec7' }),
  ];
  const spark = svgEl('path', { d: 'M108 14 L111 22 L119 25 L111 28 L108 36 L105 28 L97 25 L105 22 Z', fill: '#fff', stroke: '#8c1c13', 'stroke-width': 2 });
  return picture(frame, ghost, ...eyes, smile, ...blush, spark);
}

export function createTitleCard(
  parent: HTMLElement,
  copy: TitleCardCopy,
  handlers: TitleCardHandlers,
  inertTarget?: HTMLElement,
): TitleCard {
  const style = document.createElement('style');
  style.textContent = TITLE_CARD_CSS;
  document.head.appendChild(style);

  const element = document.createElement('section');
  element.className = 'c13-titlecard';
  element.setAttribute('role', 'region');
  element.setAttribute('aria-label', copy.regionLabel);
  element.hidden = true;

  const name = document.createElement('h2');
  name.textContent = copy.name;
  const line = document.createElement('p');
  line.className = 'c13-title-line';
  line.textContent = copy.line;

  const steps = document.createElement('ul');
  steps.className = 'c13-steps';
  const pictures = [clickPicture, typePicture, hotelPicture];
  copy.captions.forEach((caption, i) => {
    const item = document.createElement('li');
    const text = document.createElement('span');
    text.textContent = caption;
    item.append(pictures[i]!(), text);
    steps.appendChild(item);
  });

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = copy.startLabel;

  const loading = document.createElement('p');
  loading.className = 'c13-title-loading';
  loading.setAttribute('role', 'status');
  loading.id = 'c13-title-loading';
  loading.hidden = true;

  let freePlay: HTMLButtonElement | null = null;
  if (copy.freePlayLabel && handlers.onFreePlay) {
    freePlay = document.createElement('button');
    freePlay.type = 'button';
    freePlay.className = 'c13-title-freeplay';
    freePlay.textContent = copy.freePlayLabel;
  }

  let startOver: HTMLButtonElement | null = null;
  if (copy.startOverLabel && handlers.onStartOver) {
    startOver = document.createElement('button');
    startOver.type = 'button';
    startOver.className = 'c13-title-startover';
    startOver.textContent = copy.startOverLabel;
    startOver.hidden = true;
  }

  element.append(name, line, steps, button, ...(startOver ? [startOver] : []), ...(freePlay ? [freePlay] : []), loading);
  parent.appendChild(element);

  let fired = false;
  const start = (): void => {
    if (fired || button.disabled) return;
    fired = true;
    handlers.onStart();
  };
  const openFreePlay = (): void => {
    if (fired || button.disabled) return;
    fired = true;
    handlers.onFreePlay?.();
  };
  const restartFromOne = (): void => {
    if (fired || button.disabled) return;
    fired = true;
    handlers.onStartOver?.();
  };
  freePlay?.addEventListener('click', openFreePlay);
  startOver?.addEventListener('click', restartFromOne);
  let continueLevel: number | null = null;
  button.addEventListener('click', start);
  // Enter and Space activate a real button natively; handling the keys here as well keeps Start
  // working even when focus handling differs. preventDefault stops the native click from firing twice.
  button.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      start();
    }
  });

  return {
    element,
    button,
    loading,
    freePlay,
    startOver,
    get continueLevel() {
      return continueLevel;
    },
    setProgress(levelNumber) {
      const n = levelNumber !== null && Number.isInteger(levelNumber) && levelNumber > 1 && copy.continueLabel ? levelNumber : null;
      continueLevel = n;
      button.textContent = n === null ? copy.startLabel : copy.continueLabel!.replace('{n}', String(n));
      if (startOver) startOver.hidden = n === null;
    },
    show() {
      fired = false;
      element.hidden = false;
      if (inertTarget) inertTarget.inert = true;
      if (!button.disabled) button.focus({ preventScroll: true });
      resetScroll(parent);
    },
    hide() {
      element.hidden = true;
      if (inertTarget) inertTarget.inert = false;
    },
    setLoading(done: number, total: number) {
      const busy = done < total;
      const wasBusy = button.disabled;
      button.disabled = busy;
      if (startOver) startOver.disabled = busy;
      loading.hidden = !busy;
      loading.textContent = busy ? loadingText(copy.loadingLine, done, total) : '';
      if (busy) button.setAttribute('aria-describedby', loading.id);
      else button.removeAttribute('aria-describedby');
      if (wasBusy && !busy && !element.hidden) {
        button.focus({ preventScroll: true });
        resetScroll(element.parentElement);
      }
    },
    dispose() {
      if (inertTarget) inertTarget.inert = false;
      element.remove();
      style.remove();
    },
  };
}
