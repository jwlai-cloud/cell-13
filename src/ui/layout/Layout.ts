// Layout root: a fixed logical 1280x720 (16:9) frame, Ledger left 30% and Hotel right 70%,
// scaled uniformly to fit the window and centred, with solid letterbox bars around it.
// This is the only place that does scale-and-letterbox maths. No modals, no menus.

export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;
export const LEDGER_WIDTH = 384; // 30% of 1280
export const HOTEL_WIDTH = 896; // 70% of 1280

export interface FitResult {
  scale: number;
  /** Offset of the scaled frame from the viewport's top-left corner, in CSS pixels. */
  offsetX: number;
  offsetY: number;
}

/** Largest uniform scale that fits the logical frame in the viewport, and the centring offsets. */
export function computeFit(viewportWidth: number, viewportHeight: number): FitResult {
  const w = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : LOGICAL_WIDTH;
  const h = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : LOGICAL_HEIGHT;
  const scale = Math.min(w / LOGICAL_WIDTH, h / LOGICAL_HEIGHT);
  return {
    scale,
    offsetX: (w - LOGICAL_WIDTH * scale) / 2,
    offsetY: (h - LOGICAL_HEIGHT * scale) / 2,
  };
}

export interface Layout {
  /** Left 30% column (384x720 logical). The Ledger mounts here. */
  readonly ledgerSlot: HTMLElement;
  /** Right 70% column (896x720 logical). The Hotel canvas mounts here. */
  readonly hotelSlot: HTMLElement;
  /** Re-fit to the current window size. Called automatically on window resize. */
  fit(): void;
  dispose(): void;
}

const LAYOUT_CSS = `
.c13-viewport { position: fixed; inset: 0; background: #000; overflow: hidden; }
.c13-frame { position: absolute; left: 0; top: 0; width: ${LOGICAL_WIDTH}px; height: ${LOGICAL_HEIGHT}px;
  transform-origin: 0 0; display: flex; background: #101923; overflow: hidden; }
.c13-ledger-slot { position: relative; flex: 0 0 ${LEDGER_WIDTH}px; width: ${LEDGER_WIDTH}px; height: 100%; overflow: hidden; }
.c13-hotel-slot { position: relative; flex: 0 0 ${HOTEL_WIDTH}px; width: ${HOTEL_WIDTH}px; height: 100%; overflow: hidden; }
.c13-hotel-slot > canvas { display: block; }
.c13-blur-band { position: absolute; left: 0; right: 0; height: 15%; pointer-events: none; z-index: 2;
  -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
.c13-blur-top { top: 0;
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000 0%, transparent 100%); }
.c13-blur-bottom { bottom: 0;
  -webkit-mask-image: linear-gradient(to top, #000 0%, transparent 100%);
  mask-image: linear-gradient(to top, #000 0%, transparent 100%); }
`;

export function createLayout(parent: HTMLElement): Layout {
  const style = document.createElement('style');
  style.textContent = LAYOUT_CSS;
  document.head.appendChild(style);

  const viewport = document.createElement('div');
  viewport.className = 'c13-viewport';
  const frame = document.createElement('div');
  frame.className = 'c13-frame';
  const ledgerSlot = document.createElement('div');
  ledgerSlot.className = 'c13-ledger-slot';
  const hotelSlot = document.createElement('div');
  hotelSlot.className = 'c13-hotel-slot';

  const top = document.createElement('div');
  top.className = 'c13-blur-band c13-blur-top';
  top.setAttribute('aria-hidden', 'true');
  const bottom = document.createElement('div');
  bottom.className = 'c13-blur-band c13-blur-bottom';
  bottom.setAttribute('aria-hidden', 'true');

  // Bands sit after the canvas in DOM order and above it by z-index, over the Hotel only.
  hotelSlot.append(top, bottom);
  frame.append(ledgerSlot, hotelSlot);
  viewport.appendChild(frame);
  parent.appendChild(viewport);

  const fit = (): void => {
    const { scale, offsetX, offsetY } = computeFit(window.innerWidth, window.innerHeight);
    frame.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
  };
  window.addEventListener('resize', fit);
  fit();

  return {
    ledgerSlot,
    hotelSlot,
    fit,
    dispose(): void {
      window.removeEventListener('resize', fit);
      viewport.remove();
      style.remove();
    },
  };
}
