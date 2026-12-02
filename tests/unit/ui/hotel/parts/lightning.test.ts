import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  createLightningPart,
  flashEnvelope,
  FLASH_MS,
  intervalFromUnit,
  MAX_INTERVAL_MS,
  MIN_INTERVAL_MS,
} from '../../../../../src/ui/hotel/parts/lightning';

// Charm task 12: the Spec 1 flash and window silhouette are replaced by a shooting star and a 0.6 s
// warm brightening. The interval, `forceFlash` and reduced-motion rules are kept.

/** Tick in 100 ms steps; returns the largest intensity seen and whether the star showed. */
function run(part: ReturnType<typeof createLightningPart>, totalMs: number, reduced: boolean) {
  let peak = 0;
  let star = false;
  let flashes = 0;
  let wasOn = false;
  for (let t = 0; t < totalMs; t += 100) {
    part.tick(100, reduced);
    peak = Math.max(peak, part.intensity);
    star = star || part.starVisible;
    const on = part.starVisible;
    if (on && !wasOn) flashes += 1;
    wasOn = on;
  }
  return { peak, star, flashes };
}

describe('shooting star interval', () => {
  it('always falls between 20 and 40 seconds', () => {
    for (const u of [0, 0.25, 0.5, 0.999, 1, -3, 7]) {
      const ms = intervalFromUnit(u);
      expect(ms).toBeGreaterThanOrEqual(MIN_INTERVAL_MS);
      expect(ms).toBeLessThanOrEqual(MAX_INTERVAL_MS);
    }
    const part = createLightningPart(new THREE.Scene());
    expect(part.msUntilNextFlash).toBeGreaterThanOrEqual(MIN_INTERVAL_MS);
    expect(part.msUntilNextFlash).toBeLessThanOrEqual(MAX_INTERVAL_MS);
  });
});

describe('flashEnvelope', () => {
  it('lasts 0.6 s, is 0 outside it, swells smoothly to 1 and stays within 0 to 1', () => {
    expect(FLASH_MS).toBe(600);
    expect(flashEnvelope(-1)).toBe(0);
    expect(flashEnvelope(FLASH_MS)).toBe(0);
    expect(flashEnvelope(FLASH_MS / 2)).toBeCloseTo(1, 5);
    let prev = 0;
    for (let ms = 0; ms < FLASH_MS; ms += 5) {
      const k = flashEnvelope(ms);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThanOrEqual(1);
      // No sudden jump: a cold, sharp strike would read as scary.
      expect(Math.abs(k - prev)).toBeLessThan(0.1);
      prev = k;
    }
  });
});

describe('createLightningPart', () => {
  it('shows the shooting star once the interval passes, then goes quiet for the next interval', () => {
    const part = createLightningPart(new THREE.Scene(), () => 0); // 20 s interval
    const early = run(part, 19_000, false);
    expect(early.flashes).toBe(0);
    const after = run(part, 2_000, false);
    expect(after.flashes).toBe(1);
    expect(after.peak).toBeGreaterThan(0.9);
    expect(part.intensity).toBe(0);
    expect(part.starVisible).toBe(false);
    expect(part.msUntilNextFlash).toBeGreaterThan(MIN_INTERVAL_MS - 2_000);
    expect(part.msUntilNextFlash).toBeLessThanOrEqual(MAX_INTERVAL_MS);
  });

  it('keeps the star on show for 0.6 s and moves it along the sky path', () => {
    const scene = new THREE.Scene();
    const part = createLightningPart(scene);
    part.setSkyPath(new THREE.Vector3(0, 10, -6), new THREE.Vector3(10, 4, -6));
    const star = scene.getObjectByName('shooting-star')!;
    expect(star.visible).toBe(false);
    part.forceFlash();
    part.tick(60, false);
    const x1 = star.position.x;
    expect(star.visible).toBe(true);
    part.tick(300, false);
    expect(star.position.x).toBeGreaterThan(x1);
    expect(star.position.z).toBe(-6);
    part.tick(300, false); // 660 ms in: over
    expect(part.starVisible).toBe(false);
    expect(part.intensity).toBe(0);
  });

  it('has no silhouette and no cold light', () => {
    const scene = new THREE.Scene();
    createLightningPart(scene);
    expect(scene.getObjectByName('lightning-silhouette')).toBeUndefined();
    let ambient: THREE.AmbientLight | undefined;
    scene.traverse((o) => {
      if (o instanceof THREE.AmbientLight) ambient = o;
    });
    expect(ambient).toBeDefined();
    // Warm: red is at least as strong as blue.
    expect(ambient!.color.r).toBeGreaterThanOrEqual(ambient!.color.b);
  });

  it('fires on the first tick when forced (flash=1)', () => {
    const part = createLightningPart(new THREE.Scene());
    part.forceFlash();
    part.tick(16, false);
    expect(part.intensity).toBeGreaterThan(0);
    expect(part.starVisible).toBe(true);
  });

  it('never runs under reduced motion, even when forced or overdue', () => {
    const part = createLightningPart(new THREE.Scene(), () => 0);
    part.forceFlash();
    const r = run(part, 90_000, true);
    expect(r.flashes).toBe(0);
    expect(r.peak).toBe(0);
    expect(r.star).toBe(false);
  });

  it('stops at once when reduced motion switches on', () => {
    const part = createLightningPart(new THREE.Scene());
    part.forceFlash();
    part.tick(100, false);
    expect(part.intensity).toBeGreaterThan(0);
    part.tick(16, true);
    expect(part.intensity).toBe(0);
    expect(part.starVisible).toBe(false);
  });

  it('removes its objects on dispose', () => {
    const scene = new THREE.Scene();
    const part = createLightningPart(scene);
    expect(scene.getObjectByName('lightning')).toBeDefined();
    part.dispose();
    expect(scene.getObjectByName('lightning')).toBeUndefined();
  });
});
