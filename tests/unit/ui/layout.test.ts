import { describe, expect, it } from 'vitest';
import {
  computeFit,
  HOTEL_WIDTH,
  LEDGER_WIDTH,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
} from '../../../src/ui/layout/Layout';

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
