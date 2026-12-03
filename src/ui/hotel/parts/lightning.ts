// Lightning part. In the Calm_State it shows Far_Lightning (a faint flash on the horizon behind the Hotel,
// at most a 15% sky brightening, 0.25 to 0.6 s, no shake and no change to any Room) and, at the same moment,
// a small Moon_Bat that crosses the moon in 2 s, every 20 to 40 seconds. It replaces the Spec 2 shooting star
// and warm brightening (Haunting task 10). While haunted, `storm()` plays the three smooth Storm flashes.
// The part keeps its Spec 1 name and its `forceFlash` option so the `?flash=1` debug query still works.
// Everything is off under reduced motion. The interval uses Math.random because it is cosmetic: no outcome,
// Level or test depends on it. The part reads no Cell text and no SceneState.
import * as THREE from 'three';
import { FLASH_SWELL_SECONDS, STORM_FLASH_TIMES, stormFlash } from '../haunt';
import { makeGlowTexture } from '../textures';

export type LightningSky = {
  /** The moon centre. The part keeps this reference, so a moved moon moves the bat's path with it. */
  moon: THREE.Vector3;
  /** Centre of the horizon glow in the Hotel frame, and its width. */
  horizon: THREE.Vector3;
  horizonWidth: number;
};

export type LightningPart = {
  /** Advance the timers, Far_Lightning, the Moon_Bat and the Storm. Never runs while `reducedMotion` is true. */
  tick(deltaMs: number, reducedMotion: boolean): void;
  /** Place the horizon glow and the Moon_Bat's path. */
  setSky(sky: LightningSky): void;
  /** Start Far_Lightning and the Moon_Bat at the next tick (used by `flash=1`). Ignored under reduced motion. */
  forceFlash(): void;
  /** Start the Storm at the next tick: three smooth flashes (haunting starts). Ignored under reduced motion. */
  storm(): void;
  /** Seconds into the Storm, or -1 when there is none. The Hotel shakes the camera from this. */
  readonly stormElapsed: number;
  /** Storm brightening 0..1. Far_Lightning never changes it. Exposed for tests. */
  readonly intensity: number;
  /** Far_Lightning sky brightening, 0 to FAR_SKY_BRIGHTENING (0.15). */
  readonly farBrightening: number;
  /** True while Far_Lightning is on show. */
  readonly farActive: boolean;
  /** True while the Moon_Bat is on show. */
  readonly batVisible: boolean;
  /** Milliseconds until the next automatic Far_Lightning. Exposed for tests. */
  readonly msUntilNextFlash: number;
  dispose(): void;
};

export const MIN_INTERVAL_MS = 20_000;
export const MAX_INTERVAL_MS = 40_000;
/** Length of one Far_Lightning flash in milliseconds: within 0.25 to 0.6 s. */
export const FAR_FLASH_MS = 450;
/** Peak sky brightening of Far_Lightning (15% at most). */
export const FAR_SKY_BRIGHTENING = 0.15;
/** Time the Moon_Bat takes to cross the moon. */
export const BAT_CROSS_MS = 2000;
/** Warm ambient light added at full Storm brightening. */
export const FLASH_AMBIENT = 1.5;
/** Peak opacity of the horizon glow. */
export const GLOW_MAX_OPACITY = 0.3;
const WARM_COLOUR = 0xffd9a0;
const BAT_HALF_SPAN = 3.4;

/** Interval from a unit random number in [0, 1): always 20 000 to 40 000 ms. */
export function intervalFromUnit(unit: number): number {
  const u = Math.min(1, Math.max(0, unit));
  return MIN_INTERVAL_MS + u * (MAX_INTERVAL_MS - MIN_INTERVAL_MS);
}

/** Far_Lightning swell 0 to 1 at `ms` into a flash: one smooth swell that peaks at the middle. 0 outside. */
export function flashEnvelope(ms: number): number {
  if (!(ms >= 0) || ms >= FAR_FLASH_MS) return 0;
  return Math.sin((ms / FAR_FLASH_MS) * Math.PI);
}

/** Offset of the Moon_Bat from the moon centre, `ms` into its 2 s crossing: left to right on a gentle arc. */
export function batOffset(ms: number): { x: number; y: number } {
  const p = Math.min(1, Math.max(0, ms / BAT_CROSS_MS));
  return { x: -BAT_HALF_SPAN + 2 * BAT_HALF_SPAN * p, y: -0.5 + 0.9 * Math.sin(p * Math.PI) };
}

export function createLightningPart(scene: THREE.Object3D, rand: () => number = Math.random): LightningPart {
  const group = new THREE.Group();
  group.name = 'lightning';

  const light = new THREE.AmbientLight(WARM_COLOUR, 0);
  group.add(light);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  let glowTexture: THREE.Texture | null = null;

  // Horizon glow: a wide, soft, cool patch low in the sky behind the Hotel. Invisible until a flash.
  if (typeof document !== 'undefined') glowTexture = makeGlowTexture();
  const glowGeo = new THREE.PlaneGeometry(1, 1);
  const glowMat = new THREE.MeshBasicMaterial({
    map: glowTexture,
    color: 0xcfd2ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  geometries.push(glowGeo);
  materials.push(glowMat);
  const glow = new THREE.Mesh(glowGeo, glowMat);
  glow.name = 'far-lightning-glow';
  glow.visible = false;
  glow.position.set(0, 1, -8);
  glow.scale.set(30, 6, 1);
  glow.renderOrder = 1;
  group.add(glow);

  // Moon_Bat: a small purple bat (body, two ears, two flapping wings), flat-lit.
  const bat = new THREE.Group();
  bat.name = 'moon-bat';
  bat.visible = false;
  const batMat = new THREE.MeshBasicMaterial({ color: 0x3a2b5c, toneMapped: false });
  materials.push(batMat);
  const bodyGeo = new THREE.SphereGeometry(0.15, 10, 8);
  const earGeo = new THREE.ConeGeometry(0.05, 0.12, 6);
  const wingGeo = new THREE.BoxGeometry(0.42, 0.03, 0.14);
  geometries.push(bodyGeo, earGeo, wingGeo);
  bat.add(new THREE.Mesh(bodyGeo, batMat));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, batMat);
    ear.position.set(side * 0.07, 0.15, 0);
    bat.add(ear);
  }
  const wings: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.1, 0.02, 0);
    const wing = new THREE.Mesh(wingGeo, batMat);
    wing.position.set(side * 0.21, 0, 0);
    pivot.add(wing);
    bat.add(pivot);
    wings.push(wing);
  }
  group.add(bat);
  scene.add(group);

  let moon = new THREE.Vector3(6, 8, -9.5);
  let untilNext = intervalFromUnit(rand());
  let flashAt = -1; // ms into the current Far_Lightning flash, -1 when idle
  let batAt = -1; // ms into the Moon_Bat crossing, -1 when idle
  let forced = false;
  let farK = 0;
  let intensity = 0;

  const setFar = (k: number): void => {
    farK = k;
    glowMat.opacity = GLOW_MAX_OPACITY * (k / FAR_SKY_BRIGHTENING);
    glow.visible = k > 0;
  };
  const placeBat = (ms: number): void => {
    const off = batOffset(ms);
    bat.position.set(moon.x + off.x, moon.y + off.y, moon.z + 0.3);
    const flap = Math.sin(ms / 70) * 0.7;
    wings.forEach((w, i) => {
      if (w.parent) w.parent.rotation.z = (i === 0 ? -1 : 1) * flap;
    });
    bat.visible = true;
  };
  const stopFar = (): void => {
    flashAt = -1;
    batAt = -1;
    setFar(0);
    bat.visible = false;
  };

  // The Storm: three smooth flashes over about 1.1 s (stormFlash). -1 when idle.
  let stormAt = -1;
  let stormQueued = false;
  const stormEnd = STORM_FLASH_TIMES[STORM_FLASH_TIMES.length - 1]! + FLASH_SWELL_SECONDS;
  const stopStorm = (): void => {
    stormAt = -1;
    stormQueued = false;
    intensity = 0;
    light.intensity = 0;
  };

  return {
    tick(deltaMs: number, reducedMotion: boolean): void {
      if (reducedMotion) {
        forced = false;
        if (flashAt >= 0 || batAt >= 0 || farK !== 0) stopFar();
        if (stormAt >= 0 || stormQueued || intensity !== 0) stopStorm();
        return;
      }
      if (stormQueued) {
        stormQueued = false;
        stormAt = 0;
        stopFar();
      }
      if (stormAt >= 0) {
        stormAt += deltaMs / 1000;
        if (stormAt >= stormEnd) {
          stopStorm();
        } else {
          intensity = stormFlash(stormAt);
          light.intensity = FLASH_AMBIENT * intensity;
        }
        return;
      }
      if (forced) {
        forced = false;
        if (flashAt < 0) {
          flashAt = 0;
          batAt = 0;
        }
      }
      if (flashAt >= 0 || batAt >= 0) {
        if (flashAt >= 0) {
          flashAt += deltaMs;
          if (flashAt >= FAR_FLASH_MS) {
            flashAt = -1;
            setFar(0);
          } else {
            setFar(FAR_SKY_BRIGHTENING * flashEnvelope(flashAt));
          }
        }
        if (batAt >= 0) {
          batAt += deltaMs;
          if (batAt >= BAT_CROSS_MS) {
            batAt = -1;
            bat.visible = false;
          } else {
            placeBat(batAt);
          }
        }
        if (flashAt < 0 && batAt < 0) untilNext = intervalFromUnit(rand());
        return;
      }
      untilNext -= deltaMs;
      if (untilNext <= 0) {
        flashAt = 0;
        batAt = 0;
        setFar(0);
        placeBat(0);
      }
    },
    setSky(sky: LightningSky): void {
      moon = sky.moon;
      glow.position.copy(sky.horizon);
      glow.scale.set(Math.max(1, sky.horizonWidth), 6, 1);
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
    get farBrightening(): number {
      return farK;
    },
    get farActive(): boolean {
      return flashAt >= 0;
    },
    get batVisible(): boolean {
      return bat.visible;
    },
    get msUntilNextFlash(): number {
      return untilNext;
    },
    dispose(): void {
      scene.remove(group);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      glowTexture?.dispose();
      light.dispose();
    },
  };
}
