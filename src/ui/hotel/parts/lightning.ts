// Lightning part (design Component 13e). A distant flash every 20 to 40 seconds lights the whole
// Hotel for a moment and shows a silhouette in an unlit window. It is off under reduced motion.
// The interval uses Math.random because it is cosmetic: no outcome, Level or test depends on it.
// The part reads no Cell text and no SceneState; the Hotel root tells it where the unlit windows are.
import * as THREE from 'three';

export type LightningPart = {
  /** Advance the timer and the flash. Never flashes while `reducedMotion` is true. */
  tick(deltaMs: number, reducedMotion: boolean): void;
  /** World positions of the windows whose Room is unlit. The silhouette appears in one of them. */
  setUnlitWindows(windows: readonly THREE.Vector3[]): void;
  /** Fire a flash at the next tick (used by the `flash=1` debug query). Ignored under reduced motion. */
  forceFlash(): void;
  /** Current flash strength, 0 to 1. Exposed for tests. */
  readonly intensity: number;
  /** True while a silhouette is on show. */
  readonly silhouetteVisible: boolean;
  /** Milliseconds until the next automatic flash. Exposed for tests. */
  readonly msUntilNextFlash: number;
  dispose(): void;
};

export const MIN_INTERVAL_MS = 20_000;
export const MAX_INTERVAL_MS = 40_000;
/** Length of one flash in milliseconds. */
export const FLASH_MS = 700;
/** Ambient light strength at full flash. */
export const FLASH_AMBIENT = 5;

/** Interval from a unit random number in [0, 1): always 20 000 to 40 000 ms. */
export function intervalFromUnit(unit: number): number {
  const u = Math.min(1, Math.max(0, unit));
  return MIN_INTERVAL_MS + u * (MAX_INTERVAL_MS - MIN_INTERVAL_MS);
}

/** Flash strength 0 to 1 at `ms` into a flash: a sharp strike, a dip, then a softer second pulse. */
export function flashEnvelope(ms: number): number {
  if (ms < 0 || ms >= FLASH_MS) return 0;
  if (ms < 90) return ms / 90;
  if (ms < 220) return 1 - 0.75 * ((ms - 90) / 130);
  if (ms < 300) return 0.25 + 0.55 * ((ms - 220) / 80);
  return 0.8 * (1 - (ms - 300) / (FLASH_MS - 300));
}

const FLASH_COLOUR = 0xb9d2ff;

export function createLightningPart(scene: THREE.Object3D, rand: () => number = Math.random): LightningPart {
  const group = new THREE.Group();
  group.name = 'lightning';

  const light = new THREE.AmbientLight(FLASH_COLOUR, 0);
  group.add(light);

  // Silhouette: a pale pane (the window lit by the flash) with a dark standing figure in front.
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const silhouette = new THREE.Group();
  silhouette.name = 'lightning-silhouette';
  silhouette.visible = false;
  const paneMat = new THREE.MeshBasicMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0, depthWrite: false, depthTest: false });
  const figureMat = new THREE.MeshBasicMaterial({ color: 0x03060a, transparent: true, opacity: 0, depthWrite: false, depthTest: false });
  materials.push(paneMat, figureMat);
  const paneGeo = new THREE.PlaneGeometry(0.9, 0.9);
  const headGeo = new THREE.SphereGeometry(0.1, 12, 10);
  const bodyGeo = new THREE.PlaneGeometry(0.3, 0.55);
  geometries.push(paneGeo, headGeo, bodyGeo);
  const pane = new THREE.Mesh(paneGeo, paneMat);
  pane.renderOrder = 10;
  silhouette.add(pane);
  const head = new THREE.Mesh(headGeo, figureMat);
  head.position.set(0, 0.22, 0.02);
  head.renderOrder = 11;
  silhouette.add(head);
  const body = new THREE.Mesh(bodyGeo, figureMat);
  body.position.set(0, -0.15, 0.02);
  body.renderOrder = 11;
  silhouette.add(body);
  group.add(silhouette);
  scene.add(group);

  let windows: THREE.Vector3[] = [];
  let nextWindow = 0;
  let untilNext = intervalFromUnit(rand());
  let flashAt = -1; // ms into the current flash, -1 when idle
  let forced = false;
  let intensity = 0;

  const apply = (k: number): void => {
    intensity = k;
    light.intensity = FLASH_AMBIENT * k;
    paneMat.opacity = 0.85 * k;
    figureMat.opacity = k > 0 ? 1 : 0;
    silhouette.visible = k > 0 && windows.length > 0;
  };

  const start = (): void => {
    flashAt = 0;
    if (windows.length > 0) {
      // Round-robin over the unlit windows, so no random value picks anything that matters.
      const w = windows[nextWindow % windows.length]!;
      nextWindow += 1;
      silhouette.position.set(w.x, w.y, w.z + 0.04);
    }
  };

  return {
    tick(deltaMs: number, reducedMotion: boolean): void {
      if (reducedMotion) {
        forced = false;
        flashAt = -1;
        if (intensity !== 0) apply(0);
        return;
      }
      if (forced) {
        forced = false;
        if (flashAt < 0) start();
      }
      if (flashAt >= 0) {
        flashAt += deltaMs;
        if (flashAt >= FLASH_MS) {
          flashAt = -1;
          untilNext = intervalFromUnit(rand());
          apply(0);
        } else {
          apply(flashEnvelope(flashAt));
        }
        return;
      }
      untilNext -= deltaMs;
      if (untilNext <= 0) {
        start();
        apply(flashEnvelope(0));
      }
    },
    setUnlitWindows(w: readonly THREE.Vector3[]): void {
      windows = w.map((p) => p.clone());
    },
    forceFlash(): void {
      forced = true;
    },
    get intensity(): number {
      return intensity;
    },
    get silhouetteVisible(): boolean {
      return silhouette.visible;
    },
    get msUntilNextFlash(): number {
      return untilNext;
    },
    dispose(): void {
      scene.remove(group);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      light.dispose();
    },
  };
}
