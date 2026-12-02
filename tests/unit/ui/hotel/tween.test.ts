import { describe, expect, it } from 'vitest';
import { easeOutBack, easeOutCubic, shakeOffset, springBounce, squashStretch } from '../../../../src/ui/hotel/tween';

describe('tween helpers', () => {
  it('easeOutBack and easeOutCubic start at 0 and end at 1', () => {
    expect(easeOutBack(0)).toBeCloseTo(0, 9);
    expect(easeOutBack(1)).toBeCloseTo(1, 9);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
  });

  it('easeOutBack overshoots 1 on the way; easeOutCubic never does', () => {
    expect(easeOutBack(0.6)).toBeGreaterThan(1);
    for (let t = 0; t <= 1; t += 0.05) expect(easeOutCubic(t)).toBeLessThanOrEqual(1);
  });

  it('shakeOffset is 0 at 0 and 1, and moves in between', () => {
    expect(shakeOffset(0)).toBe(0);
    expect(shakeOffset(1)).toBe(0);
    let peak = 0;
    for (let t = 0; t <= 1; t += 0.01) peak = Math.max(peak, Math.abs(shakeOffset(t)));
    expect(peak).toBeGreaterThan(0.3);
    expect(peak).toBeLessThanOrEqual(1);
  });

  it('springBounce starts at 0, wobbles, and settles at 0', () => {
    expect(springBounce(0)).toBe(0);
    expect(springBounce(1)).toBe(0);
    expect(springBounce(2)).toBe(0);
    let peak = 0;
    for (let t = 0; t <= 1; t += 0.01) peak = Math.max(peak, Math.abs(springBounce(t)));
    expect(peak).toBeGreaterThan(0.05);
    expect(Math.abs(springBounce(0.95))).toBeLessThan(0.01);
  });

  it('clamps out-of-range and non-finite progress', () => {
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(5)).toBe(1);
    expect(shakeOffset(Number.NaN)).toBe(0);
  });

  it('squashStretch is identity at speed 0 and stretches vertically when fast', () => {
    expect(squashStretch(0)).toEqual({ sx: 1, sy: 1 });
    expect(squashStretch(1).sy).toBeGreaterThan(1);
    expect(squashStretch(1).sx).toBeLessThan(1);
  });
});
