import { describe, expect, it } from 'vitest';
import {
  FLASH_SWELL_SECONDS,
  FLICKER_HZ,
  FIGURE_SECONDS,
  LAMP_RETURN_STEP,
  LOOP_LEG_SECONDS,
  SKY_SECONDS,
  STORM_FLASH_TIMES,
  figureRise,
  hauntMix,
  lampReturnDelay,
  loopFlicker,
  loopPose,
  stormFlash,
} from '../../../../src/ui/hotel/haunt';

describe('hauntMix and figureRise', () => {
  it('hauntMix runs 0 to 1 over 0.5 s turning on and 1 to 0 turning off', () => {
    expect(SKY_SECONDS).toBe(0.5);
    expect(hauntMix(0, 1)).toBe(0);
    expect(hauntMix(SKY_SECONDS, 1)).toBe(1);
    expect(hauntMix(0, -1)).toBe(1);
    expect(hauntMix(SKY_SECONDS, -1)).toBe(0);
    expect(hauntMix(10, 1)).toBe(1);
    expect(hauntMix(-1, 1)).toBe(0);
  });

  it('is monotonic and smooth (no step bigger than 0.2 per 1/60 s)', () => {
    let prev = hauntMix(0, 1);
    for (let t = 1 / 60; t <= SKY_SECONDS + 1e-9; t += 1 / 60) {
      const cur = hauntMix(t, 1);
      expect(cur).toBeGreaterThanOrEqual(prev);
      expect(cur - prev).toBeLessThan(0.2);
      prev = cur;
    }
  });

  it('figureRise takes 1 s and handles both directions', () => {
    expect(FIGURE_SECONDS).toBe(1);
    expect(figureRise(0, 1)).toBe(0);
    expect(figureRise(0.5, 1)).toBeCloseTo(0.5, 6);
    expect(figureRise(1, 1)).toBe(1);
    expect(figureRise(0, -1)).toBe(1);
    expect(figureRise(1, -1)).toBe(0);
  });

  it('treats non-finite elapsed as 0', () => {
    expect(hauntMix(Number.NaN, 1)).toBe(0);
    expect(figureRise(Number.NaN, -1)).toBe(1);
  });
});

describe('lampReturnDelay', () => {
  it('is 0.15 s per Slot index', () => {
    expect(LAMP_RETURN_STEP).toBe(0.15);
    expect(lampReturnDelay(0)).toBe(0);
    expect(lampReturnDelay(1)).toBeCloseTo(0.15, 9);
    expect(lampReturnDelay(4)).toBeCloseTo(0.6, 9);
    expect(lampReturnDelay(-3)).toBe(0);
  });
});

describe('stormFlash', () => {
  it('has three swells at 0.1, 0.5 and 0.9 s, each peaking at 1', () => {
    expect(STORM_FLASH_TIMES).toEqual([0.1, 0.5, 0.9]);
    for (const start of STORM_FLASH_TIMES) {
      expect(stormFlash(start + FLASH_SWELL_SECONDS / 2)).toBeCloseTo(1, 6);
    }
    expect(stormFlash(0)).toBe(0);
    expect(stormFlash(1.5)).toBe(0);
  });

  it('every swell lasts at least 0.2 s and there are never more than 3 per second', () => {
    expect(FLASH_SWELL_SECONDS).toBeGreaterThanOrEqual(0.2);
    // Count rising edges through 0.5 in each 1 s window.
    const step = 0.005;
    const edges: number[] = [];
    let prev = 0;
    for (let t = 0; t <= 2; t += step) {
      const v = stormFlash(t);
      if (prev < 0.5 && v >= 0.5) edges.push(t);
      prev = v;
    }
    expect(edges).toHaveLength(3);
    for (let i = 0; i + 3 < edges.length; i++) expect(edges[i + 3]! - edges[i]!).toBeGreaterThan(1);
    // Swell length above zero.
    for (const start of STORM_FLASH_TIMES) {
      expect(stormFlash(start + 0.01)).toBeGreaterThan(0);
      expect(stormFlash(start + FLASH_SWELL_SECONDS - 0.01)).toBeGreaterThan(0);
    }
  });

  it('never steps: no change above 0.25 between samples 1/60 s apart', () => {
    let prev = stormFlash(0);
    for (let t = 1 / 60; t < 1.5; t += 1 / 60) {
      const cur = stormFlash(t);
      expect(Math.abs(cur - prev)).toBeLessThan(0.25);
      prev = cur;
    }
  });
});

describe('loopFlicker', () => {
  it('stays between 0.4 and 0.9', () => {
    for (let i = 0; i < 6; i++) {
      for (let t = 0; t < 20; t += 0.05) {
        const v = loopFlicker(t, i);
        expect(v).toBeGreaterThanOrEqual(0.4);
        expect(v).toBeLessThanOrEqual(0.9);
      }
    }
  });

  it('changes at most 4 times in any second and is deterministic', () => {
    expect(FLICKER_HZ).toBeLessThanOrEqual(4);
    for (let i = 0; i < 4; i++) {
      for (let start = 0; start < 10; start += 0.25) {
        let changes = 0;
        let prev = loopFlicker(start, i);
        for (let t = start + 0.01; t < start + 1; t += 0.01) {
          const v = loopFlicker(t, i);
          if (v !== prev) changes += 1;
          prev = v;
        }
        expect(changes).toBeLessThanOrEqual(4);
      }
    }
    expect(loopFlicker(3.3, 2)).toBe(loopFlicker(3.3, 2));
  });
});

describe('loopPose', () => {
  const points = [
    { x: 0, y: 0 },
    { x: 3, y: 0 },
    { x: 3, y: 2.5 },
  ];

  it('visits every point, 1.6 s per leg', () => {
    expect(LOOP_LEG_SECONDS).toBe(1.6);
    points.forEach((p, i) => {
      const pose = loopPose(i * LOOP_LEG_SECONDS, points);
      expect(pose.x).toBeCloseTo(p.x, 6);
      expect(pose.y).toBeCloseTo(p.y, 6);
    });
  });

  it('returns to the first point after a full lap and keeps looping', () => {
    const pose = loopPose(points.length * LOOP_LEG_SECONDS, points);
    expect(pose.x).toBeCloseTo(0, 6);
    expect(loopPose(2.5 * points.length * LOOP_LEG_SECONDS, points).x).toBeGreaterThanOrEqual(0);
  });

  it('turns one full circle per leg', () => {
    expect(loopPose(0, points).spin).toBe(0);
    expect(loopPose(LOOP_LEG_SECONDS * 0.5, points).spin).toBeCloseTo(Math.PI, 6);
    expect(loopPose(LOOP_LEG_SECONDS * 0.999, points).spin).toBeGreaterThan(Math.PI * 1.99);
  });

  it('spins in place for one point and is zero for none', () => {
    const one = [{ x: 4, y: 1 }];
    for (const t of [0, 0.4, 1.1, 3]) {
      const pose = loopPose(t, one);
      expect(pose.x).toBe(4);
      expect(pose.y).toBe(1);
    }
    expect(loopPose(0.8, one).spin).toBeGreaterThan(0);
    expect(loopPose(1, [])).toEqual({ x: 0, y: 0, spin: 0 });
  });
});
