// Solve celebration (Charm design, "Juice"). When a Level is solved and the Guests have settled, confetti
// and a few friendly bats burst from the roof and every lit window pulses. The pulse lasts 2 s and the
// card shows when it ends; confetti and bats are gone within 4 s. Confetti goes through the shared
// particle pool (at most 200 live particles). Under reduced motion there is no burst and no movement:
// the windows brighten to a steady level and the card shows at once. Randomness is cosmetic only.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import { createOutline, toonMaterial } from '../toon';
import type { ParticleKind } from './particles';
import { batOrbit } from '../moments';

export const PULSE_SECONDS = 2;
export const CELEBRATION_MAX_SECONDS = 4;
export const CONFETTI_WAVES = 3;
export const CONFETTI_PER_WAVE = 60;
export const CELEBRATION_BATS = 5;
/** Big mode (the Finale): more waves, more bats and a wider spread. Still inside the 200-particle pool and 4 s. */
export const BIG_CONFETTI_WAVES = 4;
export const BIG_CONFETTI_PER_WAVE = 70;
export const BIG_BATS = 9;
const BIG_SPREAD = 1.7;
export const PULSE_PEAK = 1.6;
export const STEADY_GLOW = 1.3;
const WAVE_GAP = 0.25;
const BAT_SECONDS = 3.5;

export type CelebrationEmitter = {
  emit(kind: ParticleKind, origin: { x: number; y: number; z: number }, count: number): void;
};

/** Where Level 6's bats circle (handover 18): round `centre` at `radius`, from `bottom` up to `top`. */
export type BatCircle = { centre: { x: number; y: number; z: number }; radius: number; bottom: number; top: number };

export type CelebrationPart = {
  /**
   * Begin the celebration; `onDone` runs once, when the pulse ends (at once under reduced motion).
   * `big` adds waves, bats and spread for the Finale. `circle` sends the bats round a tower instead of
   * fanning them out (Level 6's moment); they are gone by MOMENT_SECONDS.
   */
  start(onDone: () => void, options?: { big?: boolean; circle?: BatCircle }): void;
  tick(dt: number): void;
  setReducedMotion(on: boolean): void;
  /** Multiplier for lit window light: 1 at rest, up to PULSE_PEAK while pulsing, STEADY_GLOW when reduced. */
  readonly lightScale: number;
  readonly running: boolean;
  /** Confetti particles asked for in the current celebration (the pool still caps live ones at 200). */
  readonly confettiRequested: number;
  readonly batCount: number;
  /** Bats currently shown. */
  readonly visibleBats: number;
  /** Back to rest, with no card callback. */
  reset(): void;
  dispose(): void;
};

/** Pulse multiplier at `t` seconds: two soft beats over PULSE_SECONDS, back to 1 at the end. */
export function pulseScale(t: number): number {
  if (t <= 0 || t >= PULSE_SECONDS) return 1;
  const beat = Math.sin((t / PULSE_SECONDS) * Math.PI * 2 * 2 - Math.PI / 2) * 0.5 + 0.5; // two beats
  const fade = Math.sin((t / PULSE_SECONDS) * Math.PI); // soft in, soft out
  return 1 + (PULSE_PEAK - 1) * beat * fade;
}

export function createCelebrationPart(
  parent: THREE.Object3D,
  emitter: CelebrationEmitter,
  origin: THREE.Vector3,
): CelebrationPart {
  const group = new THREE.Group();
  group.name = 'celebration';
  const bodyGeo = new THREE.SphereGeometry(0.16, 12, 10);
  const wingGeo = new THREE.BoxGeometry(0.4, 0.04, 0.2);
  const batMat = toonMaterial(PALETTE.velvet);
  type Bat = { root: THREE.Group; left: THREE.Group; right: THREE.Group; dx: number; dy: number };
  const bats: Bat[] = [];
  for (let i = 0; i < BIG_BATS; i++) {
    const root = new THREE.Group();
    root.name = 'celebration-bat';
    const body = new THREE.Mesh(bodyGeo, batMat);
    createOutline(body, 0.025);
    root.add(body);
    const mk = (s: number): THREE.Group => {
      const hinge = new THREE.Group();
      hinge.position.set(s * 0.1, 0.02, 0);
      const wing = new THREE.Mesh(wingGeo, batMat);
      wing.position.set(s * 0.2, 0, 0);
      hinge.add(wing);
      root.add(hinge);
      return hinge;
    };
    const left = mk(-1);
    const right = mk(1);
    root.visible = false;
    group.add(root);
    bats.push({ root, left, right, dx: 0, dy: 0 });
  }
  // Fan the first `count` bats out evenly to both sides and upward.
  const layoutBats = (count: number, widen: number): void => {
    for (let i = 0; i < bats.length; i++) {
      const b = bats[i]!;
      const spread = count > 1 ? (i / (count - 1) - 0.5) * 2 : 0;
      b.dx = spread * 3.2 * widen;
      b.dy = 1.6 + (i % 2) * 0.9;
    }
  };
  layoutBats(CELEBRATION_BATS, 1);
  parent.add(group);

  let reduced = false;
  let elapsed = 0;
  let active = false;
  let wavesFired = 0;
  let requested = 0;
  let done: (() => void) | null = null;
  let scale = 1;
  let big = false;
  let orbit: BatCircle | null = null;

  const hideBats = (): void => {
    for (const b of bats) b.root.visible = false;
  };
  const finish = (): void => {
    const cb = done;
    done = null;
    cb?.();
  };

  return {
    start(onDone, options) {
      big = options?.big === true;
      orbit = options?.circle ?? null;
      layoutBats(big ? BIG_BATS : CELEBRATION_BATS, big ? BIG_SPREAD : 1);
      elapsed = 0;
      wavesFired = 0;
      requested = 0;
      done = onDone;
      hideBats();
      if (reduced) {
        // Steady brightening only: no burst, no pulse, the card at once.
        active = false;
        scale = STEADY_GLOW;
        finish();
        return;
      }
      active = true;
      scale = 1;
    },
    tick(dt) {
      if (!active || !(dt > 0)) return;
      elapsed += Math.min(dt, 0.1);
      const waves = big ? BIG_CONFETTI_WAVES : CONFETTI_WAVES;
      const perWave = big ? BIG_CONFETTI_PER_WAVE : CONFETTI_PER_WAVE;
      while (wavesFired < waves && elapsed >= wavesFired * WAVE_GAP) {
        emitter.emit('confetti', { x: origin.x, y: origin.y, z: origin.z + 0.5 }, perWave);
        requested += perWave;
        wavesFired++;
      }
      scale = pulseScale(elapsed);
      const shown = big ? BIG_BATS : CELEBRATION_BATS;
      for (let i = 0; i < shown; i++) {
        const b = bats[i]!;
        if (orbit) {
          // Level 6's moment: the bats circle the tower, spread round it and up it, then are gone.
          const o = batOrbit(i, shown, elapsed);
          b.root.visible = o.visible;
          if (!o.visible) continue;
          b.root.position.set(
            orbit.centre.x + orbit.radius * Math.cos(o.angle),
            orbit.bottom + (orbit.top - orbit.bottom) * o.height + 0.25 * Math.sin(o.angle * 2),
            orbit.centre.z + orbit.radius * 0.6 * Math.sin(o.angle),
          );
          const wing = 0.5 + 0.4 * Math.sin(elapsed * 14 + i);
          b.left.rotation.z = wing;
          b.right.rotation.z = -wing;
          continue;
        }
        const u = elapsed / BAT_SECONDS;
        b.root.visible = u < 1;
        if (!b.root.visible) continue;
        b.root.position.set(
          origin.x + b.dx * u,
          origin.y + b.dy * Math.sin(u * Math.PI) * 1.4 + 0.4 * u,
          origin.z + 1.5,
        );
        const flap = 0.5 + 0.4 * Math.sin(elapsed * 12 + i);
        b.left.rotation.z = flap;
        b.right.rotation.z = -flap;
      }
      if (elapsed >= PULSE_SECONDS && done) finish();
      if (elapsed >= CELEBRATION_MAX_SECONDS) {
        active = false;
        scale = 1;
        hideBats();
      }
    },
    setReducedMotion(on) {
      reduced = on;
      if (on) {
        active = false;
        hideBats();
        if (scale !== 1) scale = STEADY_GLOW;
      }
    },
    get lightScale() {
      return scale;
    },
    get running() {
      return active;
    },
    get confettiRequested() {
      return requested;
    },
    get batCount() {
      return big ? BIG_BATS : CELEBRATION_BATS;
    },
    get visibleBats() {
      return bats.filter((b) => b.root.visible).length;
    },
    reset() {
      big = false;
      orbit = null;
      active = false;
      done = null;
      scale = 1;
      elapsed = 0;
      hideBats();
    },
    dispose() {
      parent.remove(group);
      bodyGeo.dispose();
      wingGeo.dispose();
      batMat.dispose();
    },
  };
}
