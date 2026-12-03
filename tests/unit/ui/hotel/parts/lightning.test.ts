import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  BAT_CROSS_MS,
  FAR_FLASH_MS,
  FAR_SKY_BRIGHTENING,
  GLOW_MAX_OPACITY,
  MAX_INTERVAL_MS,
  MIN_INTERVAL_MS,
  batOffset,
  createLightningPart,
  flashEnvelope,
  intervalFromUnit,
} from '../../../../../src/ui/hotel/parts/lightning';

// Haunting task 10: the Spec 2 shooting star and 0.6 s warm brightening are replaced by Far_Lightning (a faint
// horizon flash, at most 0.15 sky brightening, 0.25 to 0.6 s, no shake) and a Moon_Bat that crosses the moon
// in 2 s. The interval, `forceFlash` and reduced-motion rules are kept.

type Part = ReturnType<typeof createLightningPart>;

/** Tick in 50 ms steps; returns the peak far brightening, the peak storm intensity and the flash and bat counts. */
function run(part: Part, totalMs: number, reduced: boolean) {
  let peakFar = 0;
  let peakStorm = 0;
  let flashes = 0;
  let bats = 0;
  let farOn = false;
  let batOn = false;
  for (let t = 0; t < totalMs; t += 50) {
    part.tick(50, reduced);
    peakFar = Math.max(peakFar, part.farBrightening);
    peakStorm = Math.max(peakStorm, part.intensity);
    if (part.farActive && !farOn) flashes += 1;
    if (part.batVisible && !batOn) bats += 1;
    farOn = part.farActive;
    batOn = part.batVisible;
  }
  return { peakFar, peakStorm, flashes, bats };
}

describe('far lightning interval', () => {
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
  it('lasts 0.25 to 0.6 s, is 0 outside it, swells smoothly to 1', () => {
    expect(FAR_FLASH_MS).toBeGreaterThanOrEqual(250);
    expect(FAR_FLASH_MS).toBeLessThanOrEqual(600);
    expect(flashEnvelope(-1)).toBe(0);
    expect(flashEnvelope(NaN)).toBe(0);
    expect(flashEnvelope(FAR_FLASH_MS)).toBe(0);
    expect(flashEnvelope(FAR_FLASH_MS / 2)).toBeCloseTo(1, 5);
    let prev = 0;
    for (let ms = 0; ms < FAR_FLASH_MS; ms += 5) {
      const k = flashEnvelope(ms);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThanOrEqual(1);
      expect(Math.abs(k - prev)).toBeLessThan(0.1);
      prev = k;
    }
  });

  it('caps the sky brightening at 0.15', () => {
    expect(FAR_SKY_BRIGHTENING).toBeLessThanOrEqual(0.15);
    expect(GLOW_MAX_OPACITY).toBeLessThanOrEqual(0.3);
  });
});

describe('batOffset', () => {
  it('crosses the moon from left to right in 2 s on a gentle arc', () => {
    expect(BAT_CROSS_MS).toBe(2000);
    const start = batOffset(0);
    const mid = batOffset(BAT_CROSS_MS / 2);
    const end = batOffset(BAT_CROSS_MS);
    expect(start.x).toBeLessThan(-2);
    expect(end.x).toBeGreaterThan(2);
    expect(Math.abs(mid.x)).toBeLessThan(0.01);
    expect(mid.y).toBeGreaterThan(start.y);
    expect(mid.y).toBeGreaterThan(end.y);
    let prev = start.x;
    for (let ms = 0; ms <= BAT_CROSS_MS; ms += 50) {
      const o = batOffset(ms);
      expect(o.x).toBeGreaterThanOrEqual(prev);
      prev = o.x;
    }
    expect(batOffset(-500)).toEqual(start);
    expect(batOffset(9000)).toEqual(end);
  });
});

describe('createLightningPart', () => {
  it('shows far lightning and the bat once the interval passes, then goes quiet for the next interval', () => {
    const part = createLightningPart(new THREE.Scene(), () => 0); // 20 s interval
    const early = run(part, 19_000, false);
    expect(early.flashes).toBe(0);
    expect(early.bats).toBe(0);
    const after = run(part, 3_000, false);
    expect(after.flashes).toBe(1);
    expect(after.bats).toBe(1);
    expect(after.peakFar).toBeGreaterThan(FAR_SKY_BRIGHTENING * 0.9);
    expect(after.peakFar).toBeLessThanOrEqual(FAR_SKY_BRIGHTENING + 1e-9);
    expect(part.farBrightening).toBe(0);
    expect(part.farActive).toBe(false);
    expect(part.batVisible).toBe(false);
    expect(part.msUntilNextFlash).toBeGreaterThan(MIN_INTERVAL_MS - 3_000);
    expect(part.msUntilNextFlash).toBeLessThanOrEqual(MAX_INTERVAL_MS);
  });

  it('never shakes, never lights the Hotel and never starts a storm', () => {
    const part = createLightningPart(new THREE.Scene(), () => 0);
    part.forceFlash();
    const r = run(part, 3_000, false);
    expect(r.flashes).toBe(1);
    expect(r.peakStorm).toBe(0);
    expect(part.stormElapsed).toBe(-1);
    let ambient: THREE.AmbientLight | undefined;
    const scene = new THREE.Scene();
    const p2 = createLightningPart(scene);
    scene.traverse((o) => {
      if (o instanceof THREE.AmbientLight) ambient = o;
    });
    p2.forceFlash();
    p2.tick(200, false);
    expect(ambient!.intensity).toBe(0);
  });

  it('keeps the flash within 0.6 s and the bat on show for 2 s, on the moon path', () => {
    const scene = new THREE.Scene();
    const part = createLightningPart(scene);
    const moon = new THREE.Vector3(5, 8, -9.5);
    part.setSky({ moon, horizon: new THREE.Vector3(0, 1, -6), horizonWidth: 40 });
    const bat = scene.getObjectByName('moon-bat')!;
    expect(bat.visible).toBe(false);
    part.forceFlash();
    part.tick(50, false);
    expect(bat.visible).toBe(true);
    const x1 = bat.position.x;
    expect(x1).toBeLessThan(moon.x);
    part.tick(600, false);
    expect(part.farActive).toBe(false); // flash over after 0.65 s
    expect(bat.visible).toBe(true); // bat still crossing
    expect(bat.position.x).toBeGreaterThan(x1);
    expect(Math.abs(bat.position.z - moon.z)).toBeLessThan(1);
    part.tick(1_400, false); // 2.05 s in
    expect(bat.visible).toBe(false);
  });

  it('follows the moon when it moves', () => {
    const scene = new THREE.Scene();
    const part = createLightningPart(scene);
    const moon = new THREE.Vector3(5, 8, -9.5);
    part.setSky({ moon, horizon: new THREE.Vector3(0, 1, -6), horizonWidth: 40 });
    const bat = scene.getObjectByName('moon-bat')!;
    part.forceFlash();
    part.tick(1_000, false);
    const before = bat.position.y;
    moon.y += 3;
    part.tick(16, false);
    expect(bat.position.y).toBeGreaterThan(before + 2);
  });

  it('fires on the first tick when forced (flash=1)', () => {
    const part = createLightningPart(new THREE.Scene());
    part.forceFlash();
    part.tick(16, false);
    expect(part.farBrightening).toBeGreaterThan(0);
    expect(part.farActive).toBe(true);
    expect(part.batVisible).toBe(true);
  });

  it('never runs under reduced motion, even when forced or overdue', () => {
    const part = createLightningPart(new THREE.Scene(), () => 0);
    part.forceFlash();
    const r = run(part, 90_000, true);
    expect(r.flashes).toBe(0);
    expect(r.bats).toBe(0);
    expect(r.peakFar).toBe(0);
    expect(r.peakStorm).toBe(0);
  });

  it('stops at once when reduced motion switches on', () => {
    const part = createLightningPart(new THREE.Scene());
    part.forceFlash();
    part.tick(100, false);
    expect(part.farBrightening).toBeGreaterThan(0);
    part.tick(16, true);
    expect(part.farBrightening).toBe(0);
    expect(part.farActive).toBe(false);
    expect(part.batVisible).toBe(false);
  });

  it('has no shooting star and no silhouette', () => {
    const scene = new THREE.Scene();
    createLightningPart(scene);
    expect(scene.getObjectByName('shooting-star')).toBeUndefined();
    expect(scene.getObjectByName('lightning-silhouette')).toBeUndefined();
  });

  it('removes its objects on dispose', () => {
    const scene = new THREE.Scene();
    const part = createLightningPart(scene);
    expect(scene.getObjectByName('lightning')).toBeDefined();
    part.dispose();
    expect(scene.getObjectByName('lightning')).toBeUndefined();
  });
});
