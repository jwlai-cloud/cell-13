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

const WINDOWS = [new THREE.Vector3(0, 1, -1.2), new THREE.Vector3(3.2, 1, -1.2)];

/** Tick in 100 ms steps; returns the largest intensity seen and whether a silhouette showed. */
function run(part: ReturnType<typeof createLightningPart>, totalMs: number, reduced: boolean) {
  let peak = 0;
  let silhouette = false;
  let flashes = 0;
  let wasOn = false;
  for (let t = 0; t < totalMs; t += 100) {
    part.tick(100, reduced);
    peak = Math.max(peak, part.intensity);
    silhouette = silhouette || part.silhouetteVisible;
    const on = part.intensity > 0;
    if (on && !wasOn) flashes += 1;
    wasOn = on;
  }
  return { peak, silhouette, flashes };
}

describe('lightning interval', () => {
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
  it('is 0 outside the flash, peaks at 1 and stays within 0 to 1', () => {
    expect(flashEnvelope(-1)).toBe(0);
    expect(flashEnvelope(FLASH_MS)).toBe(0);
    expect(flashEnvelope(90)).toBe(1);
    for (let ms = 0; ms < FLASH_MS; ms += 5) {
      const k = flashEnvelope(ms);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThanOrEqual(1);
    }
  });
});

describe('createLightningPart', () => {
  it('flashes once the interval passes and shows a silhouette in an unlit window', () => {
    const part = createLightningPart(new THREE.Scene(), () => 0); // 20 s interval
    part.setUnlitWindows(WINDOWS);
    const early = run(part, 19_000, false);
    expect(early.flashes).toBe(0);
    const after = run(part, 2_000, false);
    expect(after.flashes).toBe(1);
    expect(after.peak).toBeGreaterThan(0.9);
    expect(after.silhouette).toBe(true);
    expect(part.intensity).toBe(0);
    expect(part.silhouetteVisible).toBe(false);
    // The timer was re-rolled to 20 s when the flash ended; the rest of the 2 s run counted down.
    expect(part.msUntilNextFlash).toBeGreaterThan(MIN_INTERVAL_MS - 2_000);
    expect(part.msUntilNextFlash).toBeLessThanOrEqual(MAX_INTERVAL_MS);
  });

  it('puts the silhouette at an unlit window, round-robin', () => {
    const scene = new THREE.Scene();
    const part = createLightningPart(scene, () => 0);
    part.setUnlitWindows(WINDOWS);
    const sil = scene.getObjectByName('lightning-silhouette')!;
    part.forceFlash();
    part.tick(100, false);
    expect(sil.position.x).toBe(0);
    run(part, 1000, false);
    part.forceFlash();
    part.tick(100, false);
    expect(sil.position.x).toBe(3.2);
  });

  it('shows no silhouette when every window is lit', () => {
    const part = createLightningPart(new THREE.Scene(), () => 0);
    part.setUnlitWindows([]);
    part.forceFlash();
    const r = run(part, 1000, false);
    expect(r.peak).toBeGreaterThan(0.9);
    expect(r.silhouette).toBe(false);
  });

  it('fires on the first tick when forced (flash=1)', () => {
    const part = createLightningPart(new THREE.Scene());
    part.setUnlitWindows(WINDOWS);
    part.forceFlash();
    part.tick(16, false);
    expect(part.intensity).toBeGreaterThan(0);
    expect(part.silhouetteVisible).toBe(true);
  });

  it('never flashes under reduced motion, even when forced or overdue', () => {
    const part = createLightningPart(new THREE.Scene(), () => 0);
    part.setUnlitWindows(WINDOWS);
    part.forceFlash();
    const r = run(part, 90_000, true);
    expect(r.flashes).toBe(0);
    expect(r.peak).toBe(0);
    expect(r.silhouette).toBe(false);
  });

  it('cuts a flash short when reduced motion switches on', () => {
    const part = createLightningPart(new THREE.Scene());
    part.setUnlitWindows(WINDOWS);
    part.forceFlash();
    part.tick(100, false);
    expect(part.intensity).toBeGreaterThan(0);
    part.tick(16, true);
    expect(part.intensity).toBe(0);
  });

  it('removes its objects on dispose', () => {
    const scene = new THREE.Scene();
    const part = createLightningPart(scene);
    expect(scene.getObjectByName('lightning')).toBeDefined();
    part.dispose();
    expect(scene.getObjectByName('lightning')).toBeUndefined();
  });
});
