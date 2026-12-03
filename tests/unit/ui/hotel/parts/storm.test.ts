import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createLightningPart } from '../../../../../src/ui/hotel/parts/lightning';
import {
  FLASH_SWELL_SECONDS,
  SHAKE_AMPLITUDE,
  SHAKE_SECONDS,
  STORM_FLASH_TIMES,
  shakeOffset,
  stormFlash,
  stormShake,
} from '../../../../../src/ui/hotel/haunt';

/** Run the part in 10 ms steps and return the intensity at every step. */
function sample(part: ReturnType<typeof createLightningPart>, seconds: number, reduced = false): number[] {
  const out: number[] = [];
  for (let t = 0; t < seconds; t += 0.01) {
    part.tick(10, reduced);
    out.push(part.intensity);
  }
  return out;
}

/** Rising edges across 0.05: one per swell. Also returns the swell lengths in seconds. */
function swells(values: number[]): number[] {
  const lengths: number[] = [];
  let run = 0;
  for (const v of values) {
    if (v > 0) run += 0.01;
    else if (run > 0) {
      lengths.push(run);
      run = 0;
    }
  }
  if (run > 0) lengths.push(run);
  return lengths;
}

describe('lightning storm()', () => {
  it('gives three smooth swells, none shorter than 0.2 s', () => {
    const part = createLightningPart(new THREE.Scene(), () => 0.9);
    part.storm();
    const values = sample(part, 1.5);
    const lengths = swells(values);
    expect(lengths).toHaveLength(3);
    for (const l of lengths) expect(l).toBeGreaterThanOrEqual(FLASH_SWELL_SECONDS - 0.03);
    expect(Math.max(...values)).toBeGreaterThan(0.95);
    // Smooth: no step between 10 ms samples above 0.2.
    for (let i = 1; i < values.length; i++) expect(Math.abs(values[i]! - values[i - 1]!)).toBeLessThan(0.2);
  });

  it('never flashes more than three times in any second', () => {
    expect(STORM_FLASH_TIMES).toHaveLength(3);
    for (const start of STORM_FLASH_TIMES) {
      const inWindow = STORM_FLASH_TIMES.filter((s) => s >= start && s < start + 1);
      expect(inWindow.length).toBeLessThanOrEqual(3);
    }
    // Every swell is at least 0.2 s long and starts at least 0.4 s after the last.
    for (let i = 1; i < STORM_FLASH_TIMES.length; i++) {
      expect(STORM_FLASH_TIMES[i]! - STORM_FLASH_TIMES[i - 1]!).toBeGreaterThanOrEqual(0.4);
    }
    expect(FLASH_SWELL_SECONDS).toBeGreaterThanOrEqual(0.2);
  });

  it('starts at the first tick and swells at the stormFlash times', () => {
    const part = createLightningPart(new THREE.Scene(), () => 0.9);
    expect(part.stormElapsed).toBe(-1);
    part.storm();
    part.tick(10, false);
    expect(part.stormElapsed).toBeGreaterThanOrEqual(0);
    expect(part.intensity).toBe(stormFlash(part.stormElapsed));
  });

  it('ends cleanly: intensity 0 and no storm clock', () => {
    const part = createLightningPart(new THREE.Scene(), () => 0.9);
    part.storm();
    sample(part, 1.5);
    expect(part.intensity).toBe(0);
    expect(part.stormElapsed).toBe(-1);
  });

  it('does nothing under reduced motion', () => {
    const part = createLightningPart(new THREE.Scene(), () => 0.9);
    part.storm();
    const values = sample(part, 1.5, true);
    expect(Math.max(...values)).toBe(0);
    expect(part.stormElapsed).toBe(-1);
  });

  it('stops at once when reduced motion switches on mid-storm', () => {
    const part = createLightningPart(new THREE.Scene(), () => 0.9);
    part.storm();
    sample(part, 0.2);
    part.tick(10, true);
    expect(part.intensity).toBe(0);
    expect(part.stormElapsed).toBe(-1);
  });
});

describe('shakeOffset and stormShake', () => {
  it('lasts 0.25 s, stays within 0.05 and is zero outside', () => {
    expect(SHAKE_SECONDS).toBe(0.25);
    expect(SHAKE_AMPLITUDE).toBe(0.05);
    expect(shakeOffset(-0.1)).toEqual({ x: 0, y: 0 });
    expect(shakeOffset(SHAKE_SECONDS)).toEqual({ x: 0, y: 0 });
    expect(shakeOffset(NaN)).toEqual({ x: 0, y: 0 });
    let peak = 0;
    for (let t = 0; t < SHAKE_SECONDS; t += 0.005) {
      const s = shakeOffset(t);
      peak = Math.max(peak, Math.abs(s.x), Math.abs(s.y));
      expect(Math.abs(s.x)).toBeLessThanOrEqual(SHAKE_AMPLITUDE);
      expect(Math.abs(s.y)).toBeLessThanOrEqual(SHAKE_AMPLITUDE);
    }
    expect(peak).toBeGreaterThan(0.01);
  });

  it('shakes only during the three flashes and is still between them and after', () => {
    expect(stormShake(0)).toEqual({ x: 0, y: 0 });
    for (const start of STORM_FLASH_TIMES) {
      let moved = false;
      for (let t = start; t < start + SHAKE_SECONDS; t += 0.01) {
        const s = stormShake(t);
        if (s.x !== 0 || s.y !== 0) moved = true;
        expect(Math.abs(s.x)).toBeLessThanOrEqual(SHAKE_AMPLITUDE);
      }
      expect(moved).toBe(true);
    }
    expect(stormShake(0.4)).toEqual({ x: 0, y: 0 });
    expect(stormShake(2)).toEqual({ x: 0, y: 0 });
  });
});
