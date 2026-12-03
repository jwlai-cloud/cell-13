// Lightning part (Charm design, "Shooting star"). The part keeps its Spec 1 name and its `forceFlash`
// option so the `?flash=1` debug query still works, but the look is now friendly: a soft shooting star
// streaks across the sky and the whole Hotel brightens warmly for 0.6 s, every 20 to 40 seconds. No
// silhouette, no cold flash. It is off under reduced motion.
// The interval uses Math.random because it is cosmetic: no outcome, Level or test depends on it.
// The part reads no Cell text and no SceneState.
import * as THREE from 'three';
import { FLASH_SWELL_SECONDS, STORM_FLASH_TIMES, stormFlash } from '../haunt';

export type LightningPart = {
  /** Advance the timer and the shooting star. Never runs while `reducedMotion` is true. */
  tick(deltaMs: number, reducedMotion: boolean): void;
  /** Set the straight path of the shooting star in the Hotel frame (sky, behind the building). */
  setSkyPath(from: THREE.Vector3, to: THREE.Vector3): void;
  /** Start the shooting star at the next tick (used by the `flash=1` debug query). Ignored under reduced motion. */
  forceFlash(): void;
  /** Start the Storm at the next tick: three smooth flashes (haunting starts). Ignored under reduced motion. */
  storm(): void;
  /** Seconds into the Storm, or -1 when there is none. The Hotel shakes the camera from this. */
  readonly stormElapsed: number;
  /** Current warm brightening strength, 0 to 1. Exposed for tests. */
  readonly intensity: number;
  /** True while the shooting star is on show. */
  readonly starVisible: boolean;
  /** Milliseconds until the next automatic shooting star. Exposed for tests. */
  readonly msUntilNextFlash: number;
  dispose(): void;
};

export const MIN_INTERVAL_MS = 20_000;
export const MAX_INTERVAL_MS = 40_000;
/** Length of one shooting star and warm brightening in milliseconds (0.6 s). */
export const FLASH_MS = 600;
/** Warm ambient light added at full brightening. */
export const FLASH_AMBIENT = 1.5;
const WARM_COLOUR = 0xffd9a0;

/** Interval from a unit random number in [0, 1): always 20 000 to 40 000 ms. */
export function intervalFromUnit(unit: number): number {
  const u = Math.min(1, Math.max(0, unit));
  return MIN_INTERVAL_MS + u * (MAX_INTERVAL_MS - MIN_INTERVAL_MS);
}

/** Brightening 0 to 1 at `ms` into a flash: one smooth swell that peaks at the middle. 0 outside 0 to 0.6 s. */
export function flashEnvelope(ms: number): number {
  if (ms < 0 || ms >= FLASH_MS) return 0;
  return Math.sin((ms / FLASH_MS) * Math.PI);
}

export function createLightningPart(scene: THREE.Object3D, rand: () => number = Math.random): LightningPart {
  const group = new THREE.Group();
  group.name = 'lightning';

  const light = new THREE.AmbientLight(WARM_COLOUR, 0);
  group.add(light);

  // Shooting star: a bright head and a tapering tail, both flat-lit so they glow in the bloom pass.
  const star = new THREE.Group();
  star.name = 'shooting-star';
  star.visible = false;
  const headGeo = new THREE.SphereGeometry(0.16, 12, 10);
  const tailGeo = new THREE.ConeGeometry(0.12, 1.8, 10);
  tailGeo.rotateZ(Math.PI / 2); // the cone tip now points along -x, trailing behind the head
  tailGeo.translate(-0.95, 0, 0);
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, toneMapped: false });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false, transparent: true, opacity: 0.8 });
  star.add(new THREE.Mesh(headGeo, headMat));
  star.add(new THREE.Mesh(tailGeo, tailMat));
  group.add(star);
  scene.add(group);

  let from = new THREE.Vector3(-8, 12, -6);
  let to = new THREE.Vector3(6, 7, -6);
  let untilNext = intervalFromUnit(rand());
  let flashAt = -1; // ms into the current flash, -1 when idle
  let forced = false;
  let intensity = 0;

  const apply = (k: number, progress: number): void => {
    intensity = k;
    light.intensity = FLASH_AMBIENT * k;
    star.visible = flashAt >= 0;
    if (star.visible) {
      star.position.lerpVectors(from, to, progress);
      star.rotation.z = Math.atan2(to.y - from.y, to.x - from.x);
    }
  };

  const stop = (): void => {
    flashAt = -1;
    star.visible = false;
    intensity = 0;
    light.intensity = 0;
  };

  // The Storm: three smooth flashes over about 1.1 s (stormFlash). -1 when idle.
  let stormAt = -1;
  let stormQueued = false;
  const stormEnd = STORM_FLASH_TIMES[STORM_FLASH_TIMES.length - 1]! + FLASH_SWELL_SECONDS;
  const stopStorm = (): void => {
    stormAt = -1;
    stormQueued = false;
    stop();
  };

  return {
    tick(deltaMs: number, reducedMotion: boolean): void {
      if (reducedMotion) {
        forced = false;
        if (flashAt >= 0 || intensity !== 0 || stormAt >= 0 || stormQueued) stopStorm();
        return;
      }
      if (stormQueued) {
        stormQueued = false;
        stormAt = 0;
        flashAt = -1;
        star.visible = false;
      }
      if (stormAt >= 0) {
        stormAt += deltaMs / 1000;
        if (stormAt >= stormEnd) {
          stormAt = -1;
          stop();
        } else {
          const k = stormFlash(stormAt);
          intensity = k;
          light.intensity = FLASH_AMBIENT * k;
        }
        return;
      }
      if (forced) {
        forced = false;
        if (flashAt < 0) flashAt = 0;
      }
      if (flashAt >= 0) {
        flashAt += deltaMs;
        if (flashAt >= FLASH_MS) {
          stop();
          untilNext = intervalFromUnit(rand());
        } else {
          apply(flashEnvelope(flashAt), flashAt / FLASH_MS);
        }
        return;
      }
      untilNext -= deltaMs;
      if (untilNext <= 0) {
        flashAt = 0;
        apply(flashEnvelope(0), 0);
      }
    },
    setSkyPath(a: THREE.Vector3, b: THREE.Vector3): void {
      from = a.clone();
      to = b.clone();
    },
    forceFlash(): void {
      forced = true;
    },
    storm(): void {
      stormQueued = true;
    },
    get stormElapsed(): number {
      return stormAt;
    },
    get intensity(): number {
      return intensity;
    },
    get starVisible(): boolean {
      return star.visible;
    },
    get msUntilNextFlash(): number {
      return untilNext;
    },
    dispose(): void {
      scene.remove(group);
      headGeo.dispose();
      tailGeo.dispose();
      headMat.dispose();
      tailMat.dispose();
      light.dispose();
    },
  };
}
