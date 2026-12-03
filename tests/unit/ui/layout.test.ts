import { describe, expect, it } from 'vitest';
import {
  computeFit,
  HOTEL_WIDTH,
  LEDGER_WIDTH,
  LAYOUT_CSS,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  pinScroll,
  resetScroll,
} from '../../../src/ui/layout/Layout';

describe('Layout slots cannot scroll (play-test 16, item 1)', () => {
  it('clips every box with overflow: clip after an overflow: hidden fallback', () => {
    for (const cls of ['c13-viewport', 'c13-frame', 'c13-ledger-slot', 'c13-hotel-slot']) {
      const rule = new RegExp(`\\.${cls} \\{[^}]*overflow: hidden; overflow: clip;`);
      expect(LAYOUT_CSS).toMatch(rule);
    }
  });

  it('resetScroll puts a scrolled box back at 0, 0', () => {
    const box = { scrollTop: 420, scrollLeft: 9 };
    resetScroll(box);
    expect(box).toEqual({ scrollTop: 0, scrollLeft: 0 });
    resetScroll(null);
  });

  it('pinScroll undoes any scroll event until it is released', () => {
    const listeners: Array<() => void> = [];
    const box = {
      scrollTop: 0,
      scrollLeft: 0,
      addEventListener: (_type: string, fn: () => void) => listeners.push(fn),
      removeEventListener: (_type: string, fn: () => void) => listeners.splice(listeners.indexOf(fn), 1),
    };
    const unpin = pinScroll(box as never);
    box.scrollTop = 512;
    for (const fn of listeners) fn();
    expect(box.scrollTop).toBe(0);
    unpin();
    expect(listeners).toHaveLength(0);
  });
});

describe('computeFit', () => {
  it('splits the frame 30/70', () => {
    expect(LEDGER_WIDTH / LOGICAL_WIDTH).toBeCloseTo(0.3);
    expect(HOTEL_WIDTH / LOGICAL_WIDTH).toBeCloseTo(0.7);
    expect(LEDGER_WIDTH + HOTEL_WIDTH).toBe(LOGICAL_WIDTH);
  });

  it('is scale 1 with no offset at 1280 by 720', () => {
    expect(computeFit(1280, 720)).toEqual({ scale: 1, offsetX: 0, offsetY: 0 });
  });

  it('letterboxes top and bottom in a tall window', () => {
    const fit = computeFit(1280, 1000);
    expect(fit.scale).toBe(1);
    expect(fit.offsetX).toBe(0);
    expect(fit.offsetY).toBe(140);
  });

  it('pillarboxes the sides in a wide window', () => {
    const fit = computeFit(2000, 720);
    expect(fit.scale).toBe(1);
    expect(fit.offsetX).toBe(360);
    expect(fit.offsetY).toBe(0);
  });

  it('scales uniformly and centres the frame', () => {
    const fit = computeFit(1920, 1080);
    expect(fit.scale).toBe(1.5);
    expect(LOGICAL_WIDTH * fit.scale + 2 * fit.offsetX).toBe(1920);
    expect(LOGICAL_HEIGHT * fit.scale + 2 * fit.offsetY).toBe(1080);
  });

  it('never overflows the viewport', () => {
    const sizes: Array<[number, number]> = [[640, 360], [800, 1200], [3000, 500], [1, 1]];
    for (const [w, h] of sizes) {
      const fit = computeFit(w, h);
      expect(LOGICAL_WIDTH * fit.scale).toBeLessThanOrEqual(w + 1e-9);
      expect(LOGICAL_HEIGHT * fit.scale).toBeLessThanOrEqual(h + 1e-9);
    }
  });

  it('falls back to the logical size for invalid viewport values', () => {
    expect(computeFit(0, Number.NaN)).toEqual({ scale: 1, offsetX: 0, offsetY: 0 });
  });
});
