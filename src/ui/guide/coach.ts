// Coach_Mark overlay of the Tutorial (Mansion design L, Requirement 16.7 to 16.12). An inline layer in
// `layout.overlaySlot`: it dims the frame to 55% brightness with one rounded hole per target, draws a glowing
// ring round each target and an animated Pointing_Hand at the first one, and shows the Skip_Link. The layer
// takes no pointer events (only the Skip_Link does), has no dialog role and traps no focus. Target rectangles
// are read every frame through `getRects` (page pixels), so a drifting camera never leaves the ring behind.

export type CoachRect = { x: number; y: number; width: number; height: number };

/** Black at 45% over the rest of the frame: at most 55% brightness. */
export const COACH_DIM_OPACITY = 0.45;
/** Padding round each target, in frame pixels. */
export const COACH_PAD = 8;

const SVG_NS = 'http://www.w3.org/2000/svg';

export const COACH_CSS = `
.c13-coach { position: absolute; inset: 0; pointer-events: none; }
.c13-coach[hidden] { display: none; }
.c13-coach svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
.c13-coach .c13-coach-ring { fill: none; stroke: #5ff3ff; stroke-width: 4; filter: drop-shadow(0 0 6px #5ff3ff);
  animation: c13-coach-ring 1.2s ease-in-out infinite; }
.c13-coach .c13-coach-hand { animation: c13-coach-hand 0.9s ease-in-out infinite; }
.c13-coach.c13-still .c13-coach-ring, .c13-coach.c13-still .c13-coach-hand { animation: none; }
.c13-coach .c13-skip { position: absolute; right: 24px; bottom: 20px; pointer-events: auto; min-height: 44px; min-width: 44px;
  padding: 6px 18px; cursor: pointer; font: 700 18px "IM Fell English", Georgia, serif; color: #1b1206;
  background: #f4e4c1; border: 2px solid #e8c26a; border-radius: 22px; box-shadow: 0 3px 0 #6b4a17; }
.c13-coach .c13-skip:focus-visible { outline: 3px solid #5ff3ff; outline-offset: 2px; }
@keyframes c13-coach-ring { 0%, 100% { stroke-opacity: 1; stroke-width: 4; } 50% { stroke-opacity: 0.55; stroke-width: 7; } }
@keyframes c13-coach-hand { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(-8px, -8px); } }
`;

// A white glove pointing up and to the left (the fingertip is at the path's origin).
const HAND_PATH =
  'M0 0 L10 4 L7 9 L22 24 Q26 28 22 32 L30 36 Q34 40 30 44 L24 50 Q14 56 6 46 L-4 30 Q-6 24 0 24 L4 26 L-2 8 Z';

export type CoachDeps = {
  skipLabel: string;
  onSkip: () => void;
  /** Target rectangles in page pixels; the first one gets the Pointing_Hand. */
  getRects: () => CoachRect[];
};

export type Coach = {
  readonly element: HTMLElement;
  readonly skipButton: HTMLButtonElement;
  /** Show or hide the overlay. */
  setActive(on: boolean, reducedMotion: boolean): void;
  readonly active: boolean;
  /** Read the target rectangles again and redraw the holes, rings and hand. */
  tick(): void;
  dispose(): void;
};

let coachIds = 0;

export function createCoach(parent: HTMLElement, deps: CoachDeps): Coach {
  const style = document.createElement('style');
  style.textContent = COACH_CSS;
  document.head.appendChild(style);

  const id = `c13-coach-mask-${(coachIds += 1)}`;
  const element = document.createElement('div');
  element.className = 'c13-coach';
  element.hidden = true;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  const defs = document.createElementNS(SVG_NS, 'defs');
  const mask = document.createElementNS(SVG_NS, 'mask');
  mask.setAttribute('id', id);
  const maskBase = document.createElementNS(SVG_NS, 'rect');
  for (const [k, v] of Object.entries({ x: '0', y: '0', width: '100%', height: '100%', fill: 'white' })) maskBase.setAttribute(k, v);
  const holes = document.createElementNS(SVG_NS, 'g');
  mask.append(maskBase, holes);
  defs.appendChild(mask);
  const dim = document.createElementNS(SVG_NS, 'rect');
  for (const [k, v] of Object.entries({ x: '0', y: '0', width: '100%', height: '100%', fill: 'black' })) dim.setAttribute(k, v);
  dim.setAttribute('class', 'c13-coach-dim');
  dim.setAttribute('opacity', String(COACH_DIM_OPACITY));
  dim.setAttribute('mask', `url(#${id})`);
  const rings = document.createElementNS(SVG_NS, 'g');
  const handAt = document.createElementNS(SVG_NS, 'g');
  const hand = document.createElementNS(SVG_NS, 'path');
  hand.setAttribute('class', 'c13-coach-hand');
  hand.setAttribute('d', HAND_PATH);
  hand.setAttribute('fill', '#ffffff');
  hand.setAttribute('stroke', '#1b1206');
  hand.setAttribute('stroke-width', '2.5');
  handAt.appendChild(hand);
  svg.append(defs, dim, rings, handAt);

  const skipButton = document.createElement('button');
  skipButton.type = 'button';
  skipButton.className = 'c13-skip';
  skipButton.textContent = deps.skipLabel;
  skipButton.addEventListener('click', () => deps.onSkip());
  element.append(svg, skipButton);
  parent.appendChild(element);

  let active = false;
  let lastKey = '';

  const rectEl = (r: CoachRect, cls: string | null, fill: string | null): SVGRectElement => {
    const el = document.createElementNS(SVG_NS, 'rect');
    el.setAttribute('x', String(r.x - COACH_PAD));
    el.setAttribute('y', String(r.y - COACH_PAD));
    el.setAttribute('width', String(r.width + 2 * COACH_PAD));
    el.setAttribute('height', String(r.height + 2 * COACH_PAD));
    el.setAttribute('rx', '14');
    if (cls) el.setAttribute('class', cls);
    if (fill) el.setAttribute('fill', fill);
    return el;
  };

  return {
    element,
    skipButton,
    get active() {
      return active;
    },
    setActive(on, reducedMotion) {
      active = on;
      element.hidden = !on;
      element.classList.toggle('c13-still', reducedMotion);
      lastKey = '';
    },
    tick() {
      if (!active) return;
      // Page pixels to frame pixels: the frame is scaled to fit the window.
      const box = element.getBoundingClientRect();
      const scale = box.width > 0 && element.offsetWidth > 0 ? box.width / element.offsetWidth : 1;
      const local = deps.getRects().map((r) => ({
        x: (r.x - box.left) / scale,
        y: (r.y - box.top) / scale,
        width: r.width / scale,
        height: r.height / scale,
      }));
      const key = local.map((r) => `${r.x.toFixed(1)},${r.y.toFixed(1)},${r.width.toFixed(1)},${r.height.toFixed(1)}`).join('|');
      if (key === lastKey) return;
      lastKey = key;
      holes.replaceChildren(...local.map((r) => rectEl(r, null, 'black')));
      rings.replaceChildren(...local.map((r) => rectEl(r, 'c13-coach-ring', null)));
      const first = local[0];
      handAt.style.display = first ? '' : 'none';
      if (first) handAt.setAttribute('transform', `translate(${first.x + first.width * 0.75}, ${first.y + first.height * 0.75})`);
    },
    dispose() {
      element.remove();
      style.remove();
    },
  };
}
