// Eyes part (Haunting design, Component F). One pair of eyes per Slot, drawn with a single instanced mesh.
// Modes: `off` (nothing), `sleepy` (half-closed cream eyes for the calm state) and `red` (open Red_Eyes
// that blink every 2 to 5 s while haunted). Under reduced motion the eyes are open and steady.
// The part reads no Cell text and no SceneState: the Hotel tells it which mode each Slot is in.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import { EYES_BLINK_MAX_SECONDS, EYES_BLINK_MIN_SECONDS } from '../haunt';

export type EyesMode = 'off' | 'sleepy' | 'red';

/** `position` is the centre of the pair of eyes in the Hotel's frame (the Hotel puts it inside the window). */
export type EyesSlot = { cell: string; position: THREE.Vector3 };

export type EyesPart = {
  /** Set the mode of one Slot's eyes (by Cell address). Unknown cells are ignored. */
  setMode(cell: string, mode: EyesMode): void;
  /** Set every Slot at once. */
  setAllModes(mode: EyesMode): void;
  /** Mode of a Slot's eyes ('off' for an unknown cell). */
  modeOf(cell: string): EyesMode;
  /** Eye openness 0..1 of a Slot (1 fully open red eyes, about 0.35 sleepy, 0 closed or off). */
  opennessOf(cell: string): number;
  /** Seconds until this Slot's next blink (a value from 2 to 5 right after a blink). */
  blinkIn(cell: string): number;
  /** Turn the pupils toward a point in world space (a small shift only). */
  lookToward(x: number, y: number): void;
  /** Turn every Slot's pupils toward a point (each looks from its own place). */
  lookAt(x: number, y: number): void;
  /** Advance blinking. `dt` in seconds. Does nothing under reduced motion. */
  tick(dt: number): void;
  setReducedMotion(on: boolean): void;
  readonly slotCount: number;
  /** The instanced mesh (two instances per Slot). */
  readonly mesh: THREE.InstancedMesh;
  dispose(): void;
};

/** Sideways distance of each eye from the centre of the pair. */
export const EYE_OFFSET_X = 0.2;
export const EYE_RADIUS = 0.11;
/** Openness of a sleepy eye. */
export const SLEEPY_OPENNESS = 0.35;
const BLINK_SECONDS = 0.14;
const LOOK_RANGE = 0.05;

const RED = new THREE.Color(PALETTE.redEyes);
const SLEEPY = new THREE.Color(PALETTE.moonCream).multiplyScalar(0.8);

/**
 * Slots that get Sleepy_Eyes in the Calm_State: every unlit Slot that holds no Guest. An Empty_Slot (no Room)
 * is always unlit. An unlit Room with a Guest keeps the Guest's own drowsy eyes, so it gets none here.
 * `roomId` is null for an Empty_Slot. Pure.
 */
export function sleepyEyeCells(
  slots: ReadonlyArray<{ cell: string; roomId: string | null }>,
  litRoomIds: ReadonlySet<string>,
  guestRoomIds: ReadonlySet<string>,
): Set<string> {
  const out = new Set<string>();
  for (const s of slots) {
    if (s.roomId === null) out.add(s.cell);
    else if (!litRoomIds.has(s.roomId) && !guestRoomIds.has(s.roomId)) out.add(s.cell);
  }
  return out;
}

export function createEyesPart(
  parent: THREE.Object3D,
  slots: readonly EyesSlot[],
  random: () => number = Math.random,
): EyesPart {
  const geometry = new THREE.SphereGeometry(EYE_RADIUS, 12, 10);
  // Unlit and not tone-mapped so the red stays a clear red and glows through the bloom pass.
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, slots.length * 2));
  mesh.name = 'eyes';
  mesh.frustumCulled = false;
  mesh.count = slots.length * 2;
  parent.add(mesh);

  type State = { mode: EyesMode; blinkIn: number; blinking: number };
  const states: State[] = slots.map(() => ({ mode: 'off', blinkIn: nextBlink(), blinking: 0 }));
  const indexOf = new Map<string, number>();
  slots.forEach((s, i) => indexOf.set(s.cell, i));

  function nextBlink(): number {
    return EYES_BLINK_MIN_SECONDS + (EYES_BLINK_MAX_SECONDS - EYES_BLINK_MIN_SECONDS) * random();
  }

  let reducedMotion = false;
  let look = { x: 0, y: 0 };
  let lookPoint: { x: number; y: number } | null = null;
  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const colour = new THREE.Color();

  const openness = (s: State): number => {
    if (s.mode === 'off') return 0;
    if (s.mode === 'sleepy') return SLEEPY_OPENNESS;
    return s.blinking > 0 ? 0.1 : 1;
  };

  const refresh = (): void => {
    slots.forEach((slot, i) => {
      const s = states[i]!;
      const open = openness(s);
      const size = s.mode === 'off' ? 0.0001 : 1;
      // Pupils shift a little toward the look target (only while the eyes are shown).
      let dir = look;
      if (lookPoint) {
        const vx = lookPoint.x - slot.position.x;
        const vy = lookPoint.y - slot.position.y;
        const len = Math.hypot(vx, vy);
        dir = len > 0.001 ? { x: vx / len, y: vy / len } : { x: 0, y: 0 };
      }
      const dx = s.mode === 'off' ? 0 : dir.x * LOOK_RANGE;
      const dy = s.mode === 'off' ? 0 : dir.y * LOOK_RANGE;
      colour.copy(s.mode === 'red' ? RED : SLEEPY);
      for (const side of [-1, 1] as const) {
        const k = i * 2 + (side < 0 ? 0 : 1);
        pos.set(
          slot.position.x + side * EYE_OFFSET_X + dx,
          slot.position.y + dy,
          slot.position.z,
        );
        scale.set(size, Math.max(0.0001, size * open), size * 0.5);
        matrix.compose(pos, quat, scale);
        mesh.setMatrixAt(k, matrix);
        mesh.setColorAt(k, colour);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  refresh();

  /** Returns true when the mode changed. */
  const set = (cell: string, mode: EyesMode): boolean => {
    const i = indexOf.get(cell);
    if (i === undefined) return false;
    const s = states[i]!;
    if (s.mode === mode) return false;
    s.mode = mode;
    s.blinking = 0;
    s.blinkIn = nextBlink();
    return true;
  };

  return {
    mesh,
    get slotCount(): number {
      return slots.length;
    },
    setMode(cell: string, mode: EyesMode): void {
      if (set(cell, mode)) refresh();
    },
    setAllModes(mode: EyesMode): void {
      let changed = false;
      for (const slot of slots) changed = set(slot.cell, mode) || changed;
      if (changed) refresh();
    },
    modeOf(cell: string): EyesMode {
      const i = indexOf.get(cell);
      return i === undefined ? 'off' : states[i]!.mode;
    },
    opennessOf(cell: string): number {
      const i = indexOf.get(cell);
      return i === undefined ? 0 : openness(states[i]!);
    },
    blinkIn(cell: string): number {
      const i = indexOf.get(cell);
      return i === undefined ? 0 : states[i]!.blinkIn;
    },
    lookToward(x: number, y: number): void {
      const len = Math.hypot(x, y);
      lookPoint = null;
      look = len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
      refresh();
    },
    lookAt(x: number, y: number): void {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      if (lookPoint && lookPoint.x === x && lookPoint.y === y) return;
      lookPoint = { x, y };
      refresh();
    },
    tick(dt: number): void {
      if (reducedMotion) return;
      let changed = false;
      for (const s of states) {
        // Only red eyes blink; sleepy eyes stay half closed.
        if (s.mode !== 'red') continue;
        if (s.blinking > 0) {
          s.blinking -= dt;
          if (s.blinking <= 0) {
            s.blinking = 0;
            s.blinkIn = nextBlink();
          }
          changed = true;
        } else {
          s.blinkIn -= dt;
          if (s.blinkIn <= 0) {
            s.blinking = BLINK_SECONDS;
            changed = true;
          }
        }
      }
      if (changed) refresh();
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      if (on) {
        for (const s of states) s.blinking = 0;
        refresh();
      }
    },
    dispose(): void {
      parent.remove(mesh);
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
