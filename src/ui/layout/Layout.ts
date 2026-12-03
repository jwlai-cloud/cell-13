// Layout root: a fixed logical 1280x720 (16:9) frame, Ledger left 30% and Hotel right 70%,
// scaled uniformly to fit the window and centred, with solid letterbox bars around it.
// This is the only place that does scale-and-letterbox maths. No modals, no menus.
import { PALETTE, cssHex } from '../hotel/palette';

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
  /** Full-frame layer above both columns (1280x720 logical). It takes no pointer events itself. */
  readonly overlaySlot: HTMLElement;
  /** Re-fit to the current window size. Called automatically on window resize. */
  fit(): void;
  dispose(): void;
}

// `overflow: clip` (after an `overflow: hidden` fallback) makes the boxes impossible to scroll. With
// `hidden` alone, focusing a card button that starts below the pane for its slide-in scrolled the Hotel
// slot and pushed the canvas up out of view (play-test 16, item 1).
export const LAYOUT_CSS = `
.c13-viewport { position: fixed; inset: 0; background: ${cssHex(PALETTE.nightHorizon)}; overflow: hidden; overflow: clip; }
.c13-frame { position: absolute; left: 0; top: 0; width: ${LOGICAL_WIDTH}px; height: ${LOGICAL_HEIGHT}px;
  transform-origin: 0 0; display: flex; background: ${cssHex(PALETTE.nightHorizon)}; overflow: hidden; overflow: clip; }
.c13-ledger-slot { position: relative; flex: 0 0 ${LEDGER_WIDTH}px; width: ${LEDGER_WIDTH}px; height: 100%; overflow: hidden; overflow: clip; }
.c13-hotel-slot { position: relative; flex: 0 0 ${HOTEL_WIDTH}px; width: ${HOTEL_WIDTH}px; height: 100%; overflow: hidden; overflow: clip; }
.c13-hotel-slot > canvas { display: block; }
.c13-overlay-slot { position: absolute; left: 0; top: 0; width: ${LOGICAL_WIDTH}px; height: ${LOGICAL_HEIGHT}px;
  pointer-events: none; z-index: 20; }
`;

type Scrollable = Pick<HTMLElement, 'scrollTop' | 'scrollLeft'>;

/** Put a box back at scroll position 0, 0. Cards call it on their parent when they open. */
export function resetScroll(el: Scrollable | null | undefined): void {
  if (!el) return;
  if (el.scrollTop !== 0) el.scrollTop = 0;
  if (el.scrollLeft !== 0) el.scrollLeft = 0;
}

/** Keep a box pinned at 0, 0 even if something scrolls it programmatically. Returns the unpin call. */
export function pinScroll(el: Scrollable & Pick<HTMLElement, 'addEventListener' | 'removeEventListener'>): () => void {
  const reset = (): void => resetScroll(el);
  el.addEventListener('scroll', reset);
  return () => el.removeEventListener('scroll', reset);
}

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

  const overlaySlot = document.createElement('div');
  overlaySlot.className = 'c13-overlay-slot';

  frame.append(ledgerSlot, hotelSlot, overlaySlot);
  viewport.appendChild(frame);
  parent.appendChild(viewport);

  const fit = (): void => {
    const { scale, offsetX, offsetY } = computeFit(window.innerWidth, window.innerHeight);
    frame.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
  };
  window.addEventListener('resize', fit);
  fit();
  const unpins = [viewport, frame, ledgerSlot, hotelSlot, overlaySlot].map(pinScroll);

  return {
    ledgerSlot,
    hotelSlot,
    overlaySlot,
    fit,
    dispose(): void {
      window.removeEventListener('resize', fit);
      for (const unpin of unpins) unpin();
      viewport.remove();
      style.remove();
    },
  };
}
