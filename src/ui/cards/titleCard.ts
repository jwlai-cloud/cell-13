// Title card: an inline card (never a modal dialog) with the game name, one line, three small
// pictures drawn in code and a Start button. It takes copy and a Start handler as arguments and
// touches no evaluator or level code. While it shows, the Ledger is `inert` so it takes no input.
// The Hotel keeps animating behind it: the card only covers part of the Hotel slot.

export type TitleCardCopy = {
  readonly name: string;
  readonly line: string;
  readonly captions: readonly [string, string, string];
  readonly startLabel: string;
  readonly regionLabel: string;
  /** Loading line while models load; `{done}` and `{total}` are filled in. */
  readonly loadingLine: string;
};

export type TitleCardHandlers = {
  /** The Player activated Start (click, Enter or Space). Fired once per `show()`. */
  onStart: () => void;
};

export type TitleCard = {
  readonly element: HTMLElement;
  readonly button: HTMLButtonElement;
  /** The small loading line under Start. Hidden once loading is done. */
  readonly loading: HTMLElement;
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

export const TITLE_CARD_CSS = `
.c13-titlecard { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 5;
  box-sizing: border-box; width: 640px; padding: 28px 32px 30px; text-align: center;
  background: #fff4dc; border: 6px solid #f2b84b; border-radius: 28px; color: #3b2a4a;
  box-shadow: 0 10px 0 #b9812c, 0 18px 36px rgba(40, 10, 70, 0.45); }
.c13-titlecard[hidden] { display: none; }
.c13-titlecard h2 { margin: 0; font: 400 72px "Caveat", cursive; line-height: 1; color: #e0559b; letter-spacing: 0.02em; }
.c13-titlecard .c13-title-line { margin: 8px 0 20px; font: 700 20px "JetBrains Mono", monospace; }
.c13-titlecard .c13-steps { display: flex; gap: 14px; margin: 0 0 24px; padding: 0; list-style: none; }
.c13-titlecard .c13-steps li { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 10px 8px; background: #fffaf0; border: 3px solid #f2b84b; border-radius: 16px;
  font: 400 ${TITLE_CARD_MIN_FONT_PX}px "JetBrains Mono", monospace; line-height: 1.3; }
.c13-titlecard .c13-steps svg { width: 128px; height: 96px; }
.c13-titlecard button { min-width: 180px; min-height: 56px; padding: 8px 32px; cursor: pointer;
  font: 700 28px "JetBrains Mono", monospace; color: #fff; background: #e0559b; border: 4px solid #8f2a66;
  border-radius: 999px; box-shadow: 0 6px 0 #8f2a66; }
.c13-titlecard button:hover { background: #ee6aac; }
.c13-titlecard button:active { transform: translateY(4px); box-shadow: 0 2px 0 #8f2a66; }
.c13-titlecard button:disabled { cursor: progress; opacity: 0.6; transform: none; }
.c13-titlecard button:focus-visible { outline: 4px dotted #3b2a4a; outline-offset: 4px; }
.c13-titlecard .c13-title-loading { margin: 12px 0 0; font: 400 16px "JetBrains Mono", monospace; }
.c13-titlecard .c13-title-loading[hidden] { display: none; }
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

/** Picture 1: a small grid with one highlighted cell and an arrow cursor on it. */
export function clickPicture(): Element {
  const cells: Element[] = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const chosen = r === 1 && c === 1;
      cells.push(
        svgEl('rect', {
          x: 24 + c * 26,
          y: 10 + r * 24,
          width: 26,
          height: 24,
          fill: chosen ? '#ffd24a' : '#fff4dc',
          stroke: '#b58a51',
          'stroke-width': 2,
        }),
      );
    }
  }
  const cursor = svgEl('path', {
    d: 'M70 52 L70 80 L77 73 L82 84 L87 82 L82 71 L91 71 Z',
    fill: '#e0559b',
    stroke: '#3b2a4a',
    'stroke-width': 2,
    'stroke-linejoin': 'round',
  });
  return picture(...cells, cursor);
}

/** Picture 2: a keyboard with a number and a formula on its keys. */
export function typePicture(): Element {
  const board = svgEl('rect', {
    x: 8,
    y: 20,
    width: 112,
    height: 64,
    rx: 10,
    fill: '#9fe3d0',
    stroke: '#3b2a4a',
    'stroke-width': 3,
  });
  const keys: Element[] = [];
  const labels: Array<[number, number, number, string]> = [
    [16, 30, 28, '7'],
    [50, 30, 62, '=A1'],
  ];
  for (const [x, y, w, label] of labels) {
    keys.push(svgEl('rect', { x, y, width: w, height: 24, rx: 6, fill: '#fff', stroke: '#3b2a4a', 'stroke-width': 2 }));
    keys.push(svgText(x + w / 2, y + 17, 15, '#e0559b', label));
  }
  const bar = svgEl('rect', { x: 28, y: 62, width: 72, height: 14, rx: 6, fill: '#fff', stroke: '#3b2a4a', 'stroke-width': 2 });
  return picture(board, ...keys, bar);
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
  const spark = svgEl('path', { d: 'M108 14 L111 22 L119 25 L111 28 L108 36 L105 28 L97 25 L105 22 Z', fill: '#fff', stroke: '#e0559b', 'stroke-width': 2 });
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

  element.append(name, line, steps, button, loading);
  parent.appendChild(element);

  let fired = false;
  const start = (): void => {
    if (fired || button.disabled) return;
    fired = true;
    handlers.onStart();
  };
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
    show() {
      fired = false;
      element.hidden = false;
      if (inertTarget) inertTarget.inert = true;
      if (!button.disabled) button.focus();
    },
    hide() {
      element.hidden = true;
      if (inertTarget) inertTarget.inert = false;
    },
    setLoading(done: number, total: number) {
      const busy = done < total;
      const wasBusy = button.disabled;
      button.disabled = busy;
      loading.hidden = !busy;
      loading.textContent = busy ? loadingText(copy.loadingLine, done, total) : '';
      if (busy) button.setAttribute('aria-describedby', loading.id);
      else button.removeAttribute('aria-describedby');
      if (wasBusy && !busy && !element.hidden) button.focus();
    },
    dispose() {
      if (inertTarget) inertTarget.inert = false;
      element.remove();
      style.remove();
    },
  };
}
