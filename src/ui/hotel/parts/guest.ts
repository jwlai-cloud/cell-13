// Guest part (Charm design, Cute_Ghost). An opaque mint sheet with a wavy hem, a cyan glow and an Outline,
// big blinking eyes whose pupils follow the selected Room, a small smile, pink blush, a gentle bob and
// exactly one big trait (hat, suitcase or monocle). A Guest in an unlit Room is drowsy (half-closed
// eyes); once its Room is lit the eyes open. No brand mark, no text.
// The Hotel root owns one Guest part per guestId; a Room part never creates one.
// Reads only plain data (visible, lit, trait, positions), never Cell text or the Evaluator.
import * as THREE from 'three';
import type { GuestTrait } from '../../../level/schema';
import { PALETTE } from '../palette';
import { createOutline, toonMaterial } from '../toon';
import { ROOM_HEIGHT, ROOM_WIDTH } from './room';
import { easeOutCubic, shakeOffset, squashStretch } from '../tween';
import { createSpeechPart, type SpeechPart } from './speech';
import { RING_LAP_SECONDS as RING_LAP } from './loopRing';
import { MOMENT_SECONDS, bowPose } from '../moments';

/** Height of the dropped trait group below the Guest's feet origin: the suitcase then rests on the floor. */
export const BOW_CASE_FLOOR_Y = -0.2;

export type GuestPartState = {
  visible: boolean;
  trait: GuestTrait | null;
  /** World position of the Room centre the Guest stands in. */
  position: THREE.Vector3;
  /** True once the Guest's Room is lit: eyes open. Defaults to true. False means drowsy. */
  lit?: boolean;
  /** World position the pupils look toward (the selected Slot), or null to look straight ahead. */
  lookAt?: THREE.Vector3 | null;
  /** The Wish for the Speech_Bubble while the Guest's objective is unmet, or null for no bubble. */
  wish?: string | null;
};

export type GuestMood = 'calm' | 'drowsy' | 'frightened';

export type GuestPart = {
  update(state: GuestPartState): void;
  /** True from the start of a walk until the Guest has settled in the destination Room. */
  isWalking(): boolean;
  /** Call `cb` once the Guest is standing still. Runs at once when no walk is in progress. */
  whenSettled(cb: () => void): void;
  /** A jump and a spin (a lit Room). Starts on the next tick. No-op under reduced motion. */
  cheer(): void;
  /** A squash and a side-to-side shake (invalid input). Starts on the next tick. No-op under reduced motion. */
  shrug(): void;
  /**
   * Glide along a Ribbon curve (Room-edge path, lifted by RIBBON_LIFT) to the next Room. Call just before
   * `update` moves the Guest. Lasts at most GLIDE_MAX_SECONDS, ends with `settle`. No-op under reduced motion.
   */
  moveAlong(curve: THREE.Curve<THREE.Vector3>, seconds: number): void;
  /** A short squash when the Guest arrives. No-op under reduced motion. */
  settle(): void;
  /**
   * Face: `calm` (open eyes, smile), `drowsy` (half-closed eyes) or `frightened` (wide eyes, a round mouth, a
   * sweat drop). `update` picks calm or drowsy from `lit` unless the Guest is frightened.
   */
  setMood(mood: GuestMood): void;
  readonly mood: GuestMood;
  /**
   * Ride the Loop_Ring (Mansion 11.3): go round the closed `ring` curve, one lap every RING_LAP_SECONDS,
   * starting at `phase` (0 to 1) so several Guests spread out. No-op under reduced motion (the
   * Frightened_Face stays in place).
   */
  runLoop(ring: THREE.Curve<THREE.Vector3>, phase?: number): void;
  /** Stop running the loop and stand in the Room again. */
  stopLoop(): void;
  readonly isRunningLoop: boolean;
  /** True while the Guest rides a Light_Path (seated on it, leaning into the ride). */
  readonly riding: boolean;
  /** A short droop and rise (relief when the haunting ends). No-op under reduced motion. */
  sigh(): void;
  /**
   * Level 3's solve moment (handover 18): drop the trait to the floor and bow, within MOMENT_SECONDS.
   * The trait stays on the floor afterwards. No-op under reduced motion.
   */
  bow(): void;
  /** True while the bow runs. */
  readonly bowing: boolean;
  /**
   * Fly in a rising arc, with squash and stretch, to `target` (the Guest's feet), taking at most
   * FLY_MAX_SECONDS, and stay there (the Finale). Under reduced motion, or with `seconds` of 0, the Guest is
   * placed at once.
   */
  flyTo(target: THREE.Vector3, seconds: number): void;
  /** Leave the flown-to spot and stand in the Room again. */
  stopFly(): void;
  /** `none`, `flying` (on the way) or `landed` (holding at the target). */
  readonly flight: 'none' | 'flying' | 'landed';
  /** Advance the bobbing and blinking. `timeSec` is wall-clock seconds. Holds still under reduced motion. */
  tick(timeSec: number): void;
  setReducedMotion(on: boolean): void;
  /** The Wish on show in the Speech_Bubble, or null while the bubble is hidden. */
  readonly wish: string | null;
  /** The Speech_Bubble itself, so the Hotel can size and space the bubbles on screen. */
  readonly speech: SpeechPart;
  /** A Failure_Line or Tutorial line shown instead of the Wish (Mansion 17.1); null brings the Wish back. */
  setSay(text: string | null): void;
  dispose(): void;
};

/** The sheet is opaque. */
export const GUEST_OPACITY = 1;
/** A faint cyan lift on the sheet and the opacity of the cyan rim shell. Low, so the ghost never blooms. */
export const GHOST_EMISSIVE = 0.05;
export const GHOST_RIM_OPACITY = 0.22;
/** Bob amplitude in world units and angular speed in radians per second. */
export const BOB_AMPLITUDE = 0.06;
export const BOB_SPEED = 2.2;

/** Height of the whole body (hem to top of the head) in world units, and the smallest Trait share of it. */
export const GUEST_BODY_HEIGHT = 1.26;
export const TRAIT_MIN_FRACTION = 0.3;

/** Eyes blink every 2 to 5 seconds (cosmetic timing, may use randomness) and stay shut for a moment. */
export const BLINK_MIN_SECONDS = 2;
export const BLINK_MAX_SECONDS = 5;
export const BLINK_SECONDS = 0.16;
/** Eye height scale while drowsy (half closed) and how far a pupil may move inside the eye. */
export const DROWSY_EYE_SCALE = 0.35;
export const PUPIL_RANGE = 0.035;
/** Length of the cheer (jump and one full spin) and the shrug, in seconds, and the jump height. */
export const CHEER_SECONDS = 0.9;
export const SHRUG_SECONDS = 0.6;
export const CHEER_JUMP = 0.4;
/** Eye height scale while frightened (wide eyes) and the length of the sigh, in seconds. */
export const FRIGHTENED_EYE_SCALE = 1.35;
export const SIGH_SECONDS = 1;
/** Longest flight of the Finale, and the height of its arc, in world units. */
export const FLY_MAX_SECONDS = 2;
export const FLY_ARC_HEIGHT = 1.2;
/** Distance (world units) at which the pupils reach full range. */
const PUPIL_FULL_DISTANCE = 3;

/** Seconds until the next blink, from a unit random number `rand` in [0, 1]. */
export function nextBlinkDelay(rand: number): number {
  const r = Math.min(1, Math.max(0, rand));
  return BLINK_MIN_SECONDS + r * (BLINK_MAX_SECONDS - BLINK_MIN_SECONDS);
}

/** Eye height factor `elapsed` seconds into a blink: 1 open, about 0.1 at the middle, 1 again after. */
export function blinkOpenness(elapsed: number): number {
  if (elapsed <= 0 || elapsed >= BLINK_SECONDS) return 1;
  return 1 - 0.9 * Math.sin((Math.PI * elapsed) / BLINK_SECONDS);
}

/** Pupil offset inside the eye for a look direction (dx, dy in world units). Zero when looking straight ahead. */
export function pupilOffset(dx: number, dy: number): { x: number; y: number } {
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return { x: 0, y: 0 };
  const k = Math.min(1, len / PUPIL_FULL_DISTANCE) * PUPIL_RANGE;
  return { x: (dx / len) * k, y: (dy / len) * k };
}

/** Longest ride along a Light_Path, and the length of the arrival squash. Seconds. */
export const GLIDE_MAX_SECONDS = 1.5;
export const SETTLE_SECONDS = 0.3;
/** The Guest sits on the Light_Path: its feet this far below the path centre. */
const GLIDE_LIFT = 0.05;
/** Lean of the body into the ride, in radians, and the seated squash. */
export const RIDE_LEAN = 0.22;
export const RIDE_SQUASH = 0.85;
/** The ghost is centred on the Loop_Ring: its feet this far below the ring, and that far in front of it. */
export const RING_RIDE_DROP = 0.63;
export const RING_RIDE_FORWARD = 0.2;

/** Walk along the Corridor, then drift through the destination wall. Seconds. */
export const WALK_SECONDS = 1.2;
export const DRIFT_SECONDS = 0.6;
/** Trail afterimages: spawn spacing and fade time. The fade stays under the 1.5 s limit. */
export const TRAIL_SPAWN_SECONDS = 0.1;
export const TRAIL_FADE_SECONDS = 1.2;
export const TRAIL_MAX = 16;
const TRAIL_OPACITY = 0.3;

export type WalkPose = { x: number; y: number; z: number; opacity: number; phase: 'walk' | 'drift' | 'done' };

/**
 * Pose of a Guest `elapsed` seconds into a move from `from` to `to` (Room floor positions).
 * Walk phase: straight along the Corridor to the destination wall. Drift phase: through the wall to
 * the Room centre, fading to WALL_OPACITY at the wall and back. Pure and deterministic.
 */
export function walkPose(elapsed: number, from: THREE.Vector3, to: THREE.Vector3): WalkPose {
  const dir = to.clone().sub(from);
  const len = dir.length();
  if (len === 0) return { x: to.x, y: to.y, z: to.z, opacity: GUEST_OPACITY, phase: 'done' };
  dir.divideScalar(len);
  const wall = to.clone().addScaledVector(dir, -ROOM_WIDTH / 2);
  if (elapsed < WALK_SECONDS) {
    const k = Math.max(0, elapsed) / WALK_SECONDS;
    const p = from.clone().lerp(wall, k);
    return { x: p.x, y: p.y, z: p.z, opacity: GUEST_OPACITY, phase: 'walk' };
  }
  const d = (elapsed - WALK_SECONDS) / DRIFT_SECONDS;
  if (d >= 1) return { x: to.x, y: to.y, z: to.z, opacity: GUEST_OPACITY, phase: 'done' };
  const p = wall.clone().lerp(to, d);
  return { x: p.x, y: p.y, z: p.z, opacity: GUEST_OPACITY, phase: 'drift' };
}

/** Trail afterimage opacity at an age in seconds. Zero from TRAIL_FADE_SECONDS on. */
export function trailOpacity(age: number): number {
  if (age < 0 || age >= TRAIL_FADE_SECONDS) return 0;
  return TRAIL_OPACITY * (1 - age / TRAIL_FADE_SECONDS);
}

/** Vertical bob offset at a time. Deterministic. */
export function bobOffset(timeSec: number, phase: number): number {
  return BOB_AMPLITUDE * Math.sin(timeSec * BOB_SPEED + phase);
}

/** Smooth start and stop for the Glide. */
function easeInOut(t: number): number {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}

export type GuestPartOptions = {
  /** Random source for blink timing only (cosmetic). Defaults to Math.random. Never used for gameplay. */
  random?: () => number;
};

export function createGuestPart(
  scene: THREE.Object3D,
  guestId: string,
  options: GuestPartOptions = {},
): GuestPart {
  const random = options.random ?? Math.random;
  const group = new THREE.Group();
  group.name = `guest:${guestId}`;
  group.visible = false;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const sheetMat = track(
    toonMaterial(PALETTE.ghost, {
      emissive: PALETTE.ghostGlow,
      emissiveIntensity: GHOST_EMISSIVE,
      side: THREE.DoubleSide,
    }),
  );
  const whiteMat = track(toonMaterial(0xffffff));
  const pupilMat = track(toonMaterial(PALETTE.outline));
  const mouthMat = track(toonMaterial(PALETTE.outline));
  const blushMat = track(toonMaterial(PALETTE.velvet, { emissive: PALETTE.velvet, emissiveIntensity: 0.25 }));
  const traitMat = track(toonMaterial(PALETTE.gold, { emissive: PALETTE.gold, emissiveIntensity: 0.15 }));
  const caseMat = track(toonMaterial(PALETTE.velvet));
  const darkMat = track(toonMaterial(PALETTE.outline));
  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    outline = 0,
  ): THREE.Mesh => {
    geometries.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    if (outline > 0) createOutline(m, outline);
    return m;
  };

  // Bobbing body: a round-headed sheet ghost whose hem is wavy.
  const body = new THREE.Group();
  body.name = 'body';
  group.add(body);
  const sheetGeo = new THREE.CylinderGeometry(0.25, 0.45, 0.85, 28, 6, true);
  {
    // Wave the bottom ring so the hem scallops, and flare the folds a little.
    const pos = sheetGeo.attributes.position!;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const low = Math.max(0, (0.1 - y) / 0.5); // 0 near the top, 1 at the hem
      pos.setY(i, y + Math.sin(a * 6) * 0.07 * low * low);
      const r = 1 + Math.sin(a * 6) * 0.05 * low;
      pos.setX(i, x * r);
      pos.setZ(i, z * r);
    }
    sheetGeo.computeVertexNormals();
  }
  const sheet = addMesh(sheetGeo, sheetMat, body, 0, 0.45, 0, 0.03);
  sheet.name = 'guest-sheet';
  const head = addMesh(new THREE.SphereGeometry(0.26, 24, 18), sheetMat, body, 0, 1.0, 0, 0.03); // rounded head
  head.name = 'guest-head';
  // Soft cyan rim glow: a slightly larger back-face shell, additive.
  const rimMat = track(
    new THREE.MeshBasicMaterial({
      color: PALETTE.ghostGlow,
      transparent: true,
      opacity: GHOST_RIM_OPACITY,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const rimBody = addMesh(sheetGeo, rimMat, body, 0, 0.45, 0);
  rimBody.scale.set(1.14, 1.04, 1.14);
  const rimHead = addMesh(new THREE.SphereGeometry(0.26, 20, 16), rimMat, body, 0, 1.0, 0);
  rimHead.scale.setScalar(1.16);

  // Big eyes: white discs with dark pupils, in one group that is squashed to close the eyes.
  const eyes = new THREE.Group();
  eyes.name = 'guest-eyes';
  eyes.position.set(0, 1.05, 0);
  body.add(eyes);
  const eyeGeo = new THREE.SphereGeometry(0.085, 14, 12);
  const pupilGeo = new THREE.SphereGeometry(0.05, 12, 10);
  const pupils: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const eye = addMesh(eyeGeo, whiteMat, eyes, side * 0.105, 0, 0.2);
    eye.name = 'guest-eye';
    eye.scale.set(1, 1.2, 0.55);
    const pupil = addMesh(pupilGeo, pupilMat, eyes, side * 0.105, 0, 0.235);
    pupil.name = 'guest-pupil';
    pupil.scale.set(1, 1.1, 0.5);
    pupils.push(pupil);
  }
  // Frightened face: a small round mouth and a blue-white sweat drop, hidden until the mood is frightened.
  const roundMouth = addMesh(new THREE.SphereGeometry(0.045, 12, 10), mouthMat, body, 0, 0.965, 0.25);
  roundMouth.name = 'guest-round-mouth';
  roundMouth.scale.set(1, 1.2, 0.4);
  roundMouth.visible = false;
  const sweat = addMesh(new THREE.SphereGeometry(0.05, 12, 10), track(toonMaterial(0xbfe8ff)), body, 0.3, 1.2, 0.18);
  sweat.name = 'guest-sweat';
  sweat.scale.set(0.8, 1.3, 0.6);
  sweat.visible = false;
  // Small smile (the lower half of a thin ring) and pink blush marks.
  const mouth = addMesh(new THREE.TorusGeometry(0.05, 0.012, 8, 16, Math.PI), mouthMat, body, 0, 0.975, 0.25);
  mouth.name = 'guest-mouth';
  mouth.rotation.z = Math.PI;
  for (const side of [-1, 1]) {
    const blush = addMesh(new THREE.SphereGeometry(0.05, 10, 8), blushMat, body, side * 0.17, 0.97, 0.19);
    blush.name = 'guest-blush';
    blush.scale.set(1.2, 0.7, 0.35);
  }

  // No point light on the ghost: it is a mint figure with a soft cyan rim, not a light source, so it
  // never lights an unlit Room and never blooms into a white blob.

  // One trait group, rebuilt only when the trait changes. Each trait has a distinct shape and is at
  // least 30% of the body height, so it reads at 1280 by 720.
  let traitGroup: THREE.Group | null = null;
  let currentTrait: GuestTrait | null = null;
  const buildTrait = (trait: GuestTrait | null): void => {
    if (traitGroup) {
      traitGroup.parent?.remove(traitGroup);
      traitGroup = null;
    }
    // Trait geometries are tracked in `geometries` and freed on dispose.
    currentTrait = trait;
    if (trait === null) return;
    const g = new THREE.Group();
    g.name = `trait:${trait}`;
    if (trait === 'hat') {
      addMesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 20), traitMat, g, 0, 1.24, 0, 0.025); // brim
      addMesh(new THREE.CylinderGeometry(0.2, 0.24, 0.5, 18), traitMat, g, 0, 1.5, 0, 0.025); // crown
      addMesh(new THREE.CylinderGeometry(0.245, 0.245, 0.09, 18), caseMat, g, 0, 1.33, 0); // band
    } else if (trait === 'suitcase') {
      // Held out front at the side, big enough to read above the Room's front edge and door plate.
      addMesh(new THREE.BoxGeometry(0.5, 0.44, 0.16), caseMat, g, -0.48, 0.42, 0.3, 0.025); // case
      addMesh(new THREE.BoxGeometry(0.22, 0.06, 0.06), darkMat, g, -0.48, 0.68, 0.3); // handle
      addMesh(new THREE.BoxGeometry(0.51, 0.045, 0.17), traitMat, g, -0.48, 0.42, 0.3); // strap
    } else {
      const ring = new THREE.TorusGeometry(0.12, 0.016, 8, 24);
      addMesh(ring, traitMat, g, 0.105, 1.05, 0.25); // ring around the right eye
      addMesh(new THREE.BoxGeometry(0.02, 0.42, 0.02), traitMat, g, 0.2, 0.84, 0.25); // chain
    }
    body.add(g);
    traitGroup = g;
  };

  scene.add(group);
  // The Speech_Bubble hangs on the Guest group, so it follows the Guest and hides with it.
  const speech = createSpeechPart(group);
  let sayText: string | null = null;
  let lastWish: string | null = null;

  // Trail: a pool of faint sheet silhouettes left behind while walking. Own group in the scene so
  // they stay where they were spawned.
  const trailGroup = new THREE.Group();
  trailGroup.name = `trail:${guestId}`;
  scene.add(trailGroup);
  const trailGeo = new THREE.CylinderGeometry(0.22, 0.42, 1.0, 12);
  geometries.push(trailGeo);
  const trail: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; born: number }[] = [];
  for (let i = 0; i < TRAIL_MAX; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: PALETTE.ghost,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    materials.push(mat);
    const mesh = new THREE.Mesh(trailGeo, mat);
    mesh.visible = false;
    trailGroup.add(mesh);
    trail.push({ mesh, mat, born: -Infinity });
  }
  let nextTrail = 0;
  let lastSpawn = -Infinity;

  let reducedMotion = false;
  // Eye state: drowsy until the Room is lit. Blink timing is cosmetic and uses `random`.
  let awake = true;
  let mood: GuestMood = 'calm';
  const showMood = (): void => {
    const scared = mood === 'frightened';
    mouth.visible = !scared;
    roundMouth.visible = scared;
    sweat.visible = scared;
  };
  let loopRun: { ring: THREE.Curve<THREE.Vector3>; phase: number; start: number | null } | null = null;
  let sighAnim: { start: number | null } | null = null;
  let bowAnim: { start: number | null; fromY: number } | null = null;
  // Finale flight: `landed` holds the Guest at `to` until stopFly.
  let flight: { from: THREE.Vector3; to: THREE.Vector3; seconds: number; start: number | null; landed: boolean } | null = null;
  let nextBlinkAt: number | null = null;
  let blinkStart: number | null = null;
  const applyEyes = (blink: number): void => {
    const open = mood === 'frightened' ? FRIGHTENED_EYE_SCALE : mood === 'drowsy' ? DROWSY_EYE_SCALE : 1;
    eyes.scale.y = open * blink;
  };
  let cheerAnim: { start: number | null } | null = null;
  let shrugAnim: { start: number | null } | null = null;
  const resetPose = (): void => {
    body.rotation.set(0, 0, 0);
    body.scale.set(1, 1, 1);
  };
  let phase = 0;
  for (let i = 0; i < guestId.length; i++) phase += guestId.charCodeAt(i) * (i + 1);

  // Walk state. `placed` is the floor position the Guest currently stands at (or walks toward).
  const FLOOR_OFFSET = ROOM_HEIGHT / 2 - 0.05;
  const GUEST_FORWARD_Z = 0.55;
  let placedRoom: THREE.Vector3 | null = null;
  let wasVisible = false;
  let walk: { from: THREE.Vector3; to: THREE.Vector3; start: number | null } | null = null;
  const settledCallbacks: Array<() => void> = [];
  const flushSettled = (): void => {
    for (const cb of settledCallbacks.splice(0)) cb();
  };
  const endWalk = (): void => {
    walk = null;
    if (!glide) flushSettled();
  };
  // Glide along a Ribbon: the path runs from the old Room floor through the Ribbon to the new Room floor.
  let pendingGlide: { curve: THREE.Curve<THREE.Vector3>; seconds: number } | null = null;
  let glide: { path: THREE.CatmullRomCurve3; seconds: number; start: number | null } | null = null;
  let settleAnim: { start: number | null } | null = null;
  const endGlide = (animate: boolean): void => {
    glide = null;
    if (animate && !reducedMotion) settleAnim = { start: null };
    if (!walk) flushSettled();
  };
  // Stand toward the open front so the fixed 40 degree camera sees the whole figure under the ceiling.
  const floorOf = (p: THREE.Vector3): THREE.Vector3 =>
    new THREE.Vector3(p.x, p.y - FLOOR_OFFSET, p.z + GUEST_FORWARD_Z);

  return {
    update(state: GuestPartState): void {
      const target = state.position;
      const moved = placedRoom !== null && !placedRoom.equals(target);
      if (moved && pendingGlide && wasVisible && state.visible && !reducedMotion) {
        const startPoint = walk || glide ? group.position.clone() : floorOf(placedRoom!);
        const pts: THREE.Vector3[] = [startPoint];
        for (const p of pendingGlide.curve.getPoints(8)) pts.push(new THREE.Vector3(p.x, p.y - GLIDE_LIFT, p.z));
        pts.push(floorOf(target));
        glide = {
          path: new THREE.CatmullRomCurve3(pts),
          seconds: Math.min(GLIDE_MAX_SECONDS, Math.max(0.1, pendingGlide.seconds)),
          start: null,
        };
        walk = null;
      } else if (moved && wasVisible && state.visible && !reducedMotion) {
        // Walk from where the Guest stands now (mid-walk moves restart from the current spot).
        const from = walk ? group.position.clone() : floorOf(placedRoom!);
        walk = { from, to: floorOf(target), start: null };
      } else if (moved) {
        // Reduced motion or not on screen: show the end state at once.
        if (walk) endWalk();
        if (glide) endGlide(false);
      }
      pendingGlide = null;
      placedRoom = target.clone();
      wasVisible = state.visible;
      group.visible = state.visible;
      if (!walk && !glide && !loopRun && !flight) {
        // Stand on the Room floor (the Room centre sits half a room height above it).
        group.position.copy(floorOf(target));
      }
      if (state.trait !== currentTrait) buildTrait(state.trait);
      awake = state.lit !== false;
      if (mood !== 'frightened') mood = awake ? 'calm' : 'drowsy';
      showMood();
      lastWish = state.visible ? (state.wish ?? null) : null;
      speech.setWish(state.visible ? (sayText ?? lastWish) : null);
      const off = state.lookAt
        ? pupilOffset(state.lookAt.x - target.x, state.lookAt.y - target.y)
        : { x: 0, y: 0 };
      for (const pupil of pupils) {
        const side = pupil.position.x < 0 ? -1 : 1;
        pupil.position.set(side * 0.105 + off.x, off.y, 0.235);
      }
      applyEyes(1);
    },
    isWalking(): boolean {
      return walk !== null || glide !== null;
    },
    whenSettled(cb: () => void): void {
      if (walk === null && glide === null) cb();
      else settledCallbacks.push(cb);
    },
    moveAlong(curve: THREE.Curve<THREE.Vector3>, seconds: number): void {
      if (reducedMotion) return;
      pendingGlide = { curve, seconds };
    },
    settle(): void {
      if (!reducedMotion) settleAnim = { start: null };
    },
    cheer(): void {
      if (!reducedMotion) cheerAnim = { start: null };
    },
    shrug(): void {
      if (!reducedMotion) shrugAnim = { start: null };
    },
    setSay(text: string | null): void {
      sayText = text;
      speech.setWish(group.visible ? (sayText ?? lastWish) : null);
    },
    get wish(): string | null {
      return speech.text;
    },
    get speech(): SpeechPart {
      return speech;
    },
    setMood(next: GuestMood): void {
      mood = next;
      awake = next !== 'drowsy';
      showMood();
      applyEyes(1);
    },
    get mood(): GuestMood {
      return mood;
    },
    runLoop(ring: THREE.Curve<THREE.Vector3>, phase = 0): void {
      if (reducedMotion) return;
      loopRun = { ring, phase: Number.isFinite(phase) ? phase : 0, start: null };
    },
    stopLoop(): void {
      if (!loopRun) return;
      loopRun = null;
      body.rotation.y = 0;
      body.rotation.z = 0;
      if (placedRoom) group.position.copy(floorOf(placedRoom));
    },
    get isRunningLoop(): boolean {
      return loopRun !== null;
    },
    get riding(): boolean {
      return glide !== null;
    },
    sigh(): void {
      if (!reducedMotion) sighAnim = { start: null };
    },
    bow(): void {
      if (reducedMotion || !traitGroup) return;
      // The trait leaves the bobbing body for the Guest's own group, so it can lie still on the floor.
      if (traitGroup.parent === body) {
        group.add(traitGroup);
        traitGroup.position.set(0, body.position.y, 0);
      }
      bowAnim = { start: null, fromY: traitGroup.position.y };
    },
    get bowing(): boolean {
      return bowAnim !== null;
    },
    flyTo(target: THREE.Vector3, seconds: number): void {
      loopRun = null;
      body.rotation.y = 0;
      const to = target.clone();
      if (reducedMotion || !(seconds > 0)) {
        flight = { from: to.clone(), to, seconds: 0, start: null, landed: true };
        group.position.copy(to);
        return;
      }
      const secs = Math.min(FLY_MAX_SECONDS, Math.max(0.1, Number.isFinite(seconds) ? seconds : FLY_MAX_SECONDS));
      flight = { from: group.position.clone(), to, seconds: secs, start: null, landed: false };
    },
    stopFly(): void {
      if (!flight) return;
      flight = null;
      body.scale.set(1, 1, 1);
      if (placedRoom) group.position.copy(floorOf(placedRoom));
    },
    get flight(): 'none' | 'flying' | 'landed' {
      return flight === null ? 'none' : flight.landed ? 'landed' : 'flying';
    },
    tick(timeSec: number): void {
      speech.tick(timeSec);
      body.position.y = reducedMotion ? 0 : bobOffset(timeSec, phase);
      if (cheerAnim) {
        if (cheerAnim.start === null) cheerAnim.start = timeSec;
        const k = (timeSec - cheerAnim.start) / CHEER_SECONDS;
        if (k >= 1) {
          cheerAnim = null;
          body.rotation.y = 0;
        } else {
          body.position.y += CHEER_JUMP * Math.sin(Math.PI * k);
          body.rotation.y = Math.PI * 2 * easeOutCubic(k);
        }
      }
      if (shrugAnim) {
        if (shrugAnim.start === null) shrugAnim.start = timeSec;
        const k = (timeSec - shrugAnim.start) / SHRUG_SECONDS;
        if (k >= 1) {
          shrugAnim = null;
          body.rotation.z = 0;
          body.scale.set(1, 1, 1);
        } else {
          const sq = squashStretch(-0.3 * Math.sin(Math.PI * k));
          body.scale.set(sq.sx, sq.sy, sq.sx);
          body.rotation.z = 0.22 * shakeOffset(k);
        }
      }
      // Blink every 2 to 5 s while awake. Drowsy eyes stay half closed; reduced motion never blinks.
      let blink = 1;
      if (awake && !reducedMotion) {
        if (nextBlinkAt === null) nextBlinkAt = timeSec + nextBlinkDelay(random());
        if (blinkStart === null && timeSec >= nextBlinkAt) {
          blinkStart = timeSec;
          nextBlinkAt = timeSec + nextBlinkDelay(random());
        }
        if (blinkStart !== null) {
          const elapsed = timeSec - blinkStart;
          if (elapsed >= BLINK_SECONDS) blinkStart = null;
          else blink = blinkOpenness(elapsed);
        }
      } else {
        blinkStart = null;
        nextBlinkAt = null;
      }
      applyEyes(blink);
      if (flight && !flight.landed) {
        if (flight.start === null) flight.start = timeSec;
        const k = (timeSec - flight.start) / flight.seconds;
        if (k >= 1) {
          group.position.copy(flight.to);
          flight.landed = true;
          body.scale.set(1, 1, 1);
          settleAnim = { start: null };
        } else {
          const e = easeInOut(k);
          group.position.lerpVectors(flight.from, flight.to, e);
          group.position.y += FLY_ARC_HEIGHT * Math.sin(Math.PI * e);
          // Stretch on the way up, squash as it comes in.
          const sq = squashStretch(0.35 * Math.cos(Math.PI * k));
          body.scale.set(sq.sx, sq.sy, sq.sx);
        }
      }
      if (loopRun && !walk && !glide && !flight) {
        if (loopRun.start === null) loopRun.start = timeSec;
        const u = ((((timeSec - loopRun.start) / RING_LAP + loopRun.phase) % 1) + 1) % 1;
        const p = loopRun.ring.getPointAt(u);
        group.position.set(p.x, p.y - RING_RIDE_DROP, p.z + RING_RIDE_FORWARD);
        const tangent = loopRun.ring.getTangentAt(u);
        body.rotation.z = -RIDE_LEAN * Math.sign(tangent.x);
      }
      if (bowAnim) {
        if (bowAnim.start === null) bowAnim.start = timeSec;
        const pose = bowPose(timeSec - bowAnim.start);
        // The case falls from where it was held to the floor and lands tipped a little.
        if (traitGroup) {
          traitGroup.position.y = bowAnim.fromY + (BOW_CASE_FLOOR_Y - bowAnim.fromY) * pose.drop;
          traitGroup.rotation.z = 0.25 * pose.drop;
        }
        body.rotation.x = pose.lean;
        if (timeSec - bowAnim.start >= MOMENT_SECONDS) {
          bowAnim = null;
          body.rotation.x = 0;
        }
      }
      if (sighAnim) {
        if (sighAnim.start === null) sighAnim.start = timeSec;
        const k = (timeSec - sighAnim.start) / SIGH_SECONDS;
        if (k >= 1) {
          sighAnim = null;
          body.scale.set(1, 1, 1);
        } else {
          const sq = squashStretch(-0.2 * Math.sin(Math.PI * k));
          body.scale.set(sq.sx, sq.sy, sq.sx);
        }
      }
      if (glide) {
        if (glide.start === null) glide.start = timeSec;
        const k = (timeSec - glide.start) / glide.seconds;
        if (k >= 1) {
          const end = glide.path.getPoint(1);
          group.position.copy(end);
          body.scale.set(1, 1, 1);
          body.rotation.z = 0;
          endGlide(true);
        } else {
          // Ride pose: seated on the Light_Path, leaning into the ride, with squash and stretch.
          const u = easeInOut(k);
          const p = glide.path.getPoint(u);
          group.position.copy(p);
          const sq = squashStretch(0.35 * Math.sin(Math.PI * k));
          body.scale.set(sq.sx, sq.sy * RIDE_SQUASH, sq.sx);
          body.rotation.z = -RIDE_LEAN * Math.sign(glide.path.getTangent(u).x);
        }
      }
      if (settleAnim) {
        if (settleAnim.start === null) settleAnim.start = timeSec;
        const k = (timeSec - settleAnim.start) / SETTLE_SECONDS;
        if (k >= 1) {
          settleAnim = null;
          body.scale.set(1, 1, 1);
        } else {
          const sq = squashStretch(-0.3 * Math.sin(Math.PI * k));
          body.scale.set(sq.sx, sq.sy, sq.sx);
        }
      }
      if (walk) {
        if (walk.start === null) walk.start = timeSec;
        const elapsed = timeSec - walk.start;
        const pose = walkPose(elapsed, walk.from, walk.to);
        group.position.set(pose.x, pose.y, pose.z);
        if (timeSec - lastSpawn >= TRAIL_SPAWN_SECONDS && pose.phase !== 'done') {
          lastSpawn = timeSec;
          const t = trail[nextTrail]!;
          nextTrail = (nextTrail + 1) % TRAIL_MAX;
          t.born = timeSec;
          t.mesh.position.set(pose.x, pose.y + 0.5, pose.z);
          t.mesh.visible = true;
        }
        if (pose.phase === 'done') endWalk();
      }
      for (const t of trail) {
        if (!t.mesh.visible) continue;
        const o = trailOpacity(timeSec - t.born);
        t.mat.opacity = o;
        if (o === 0) t.mesh.visible = false;
      }
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      speech.setReducedMotion(on);
      if (on) {
        body.position.y = 0;
        cheerAnim = null;
        shrugAnim = null;
        settleAnim = null;
        sighAnim = null;
        pendingGlide = null;
        if (bowAnim) {
          bowAnim = null;
          body.rotation.x = 0;
        }
        if (flight) {
          flight.landed = true;
          flight.seconds = 0;
          group.position.copy(flight.to);
        }
        if (loopRun) {
          loopRun = null;
          if (placedRoom) group.position.copy(floorOf(placedRoom));
        }
        resetPose();
        applyEyes(1);
        for (const t of trail) t.mesh.visible = false;
        if (glide && placedRoom) {
          group.position.copy(floorOf(placedRoom));
          endGlide(false);
        }
        if (walk && placedRoom) {
          group.position.copy(placedRoom);
          group.position.y -= FLOOR_OFFSET;
          endWalk();
        }
      }
    },
    dispose(): void {
      speech.dispose();
      scene.remove(group);
      scene.remove(trailGroup);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
