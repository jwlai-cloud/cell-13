// Guest part (design Component 13c). A slightly see-through sheet with two eye dots, a soft cyan glow,
// a gentle bob and exactly one trait (hat, suitcase or monocle). No brand mark, no text.
// The Hotel root owns one Guest part per guestId; a Room part never creates one.
// Reads only plain data (visible, trait, position), never Cell text or the Evaluator.
import * as THREE from 'three';
import type { GuestTrait } from '../../../level/schema';
import { PALETTE } from '../palette';
import { ROOM_HEIGHT, ROOM_WIDTH } from './room';

export type GuestPartState = {
  visible: boolean;
  trait: GuestTrait | null;
  /** World position of the Room centre the Guest stands in. */
  position: THREE.Vector3;
};

export type GuestPart = {
  update(state: GuestPartState): void;
  /** True from the start of a walk until the Guest has settled in the destination Room. */
  isWalking(): boolean;
  /** Call `cb` once the Guest is standing still. Runs at once when no walk is in progress. */
  whenSettled(cb: () => void): void;
  /** Advance the bobbing. `timeSec` is wall-clock seconds. Holds still under reduced motion. */
  tick(timeSec: number): void;
  setReducedMotion(on: boolean): void;
  dispose(): void;
};

/** Sheet opacity: see-through but still readable against the near-black Room. */
export const GUEST_OPACITY = 0.55;
/** Bob amplitude in world units and angular speed in radians per second. */
export const BOB_AMPLITUDE = 0.06;
export const BOB_SPEED = 2.2;

/** Walk along the Corridor, then drift through the destination wall. Seconds. */
export const WALK_SECONDS = 1.2;
export const DRIFT_SECONDS = 0.6;
/** Trail afterimages: spawn spacing and fade time. The fade stays under the 1.5 s limit. */
export const TRAIL_SPAWN_SECONDS = 0.1;
export const TRAIL_FADE_SECONDS = 1.2;
export const TRAIL_MAX = 16;
const TRAIL_OPACITY = 0.3;
/** Sheet opacity while the Guest is inside the destination wall. */
const WALL_OPACITY = 0.2;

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
  const dip = Math.sin(Math.PI * d);
  return { x: p.x, y: p.y, z: p.z, opacity: GUEST_OPACITY - (GUEST_OPACITY - WALL_OPACITY) * dip, phase: 'drift' };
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

export function createGuestPart(scene: THREE.Object3D, guestId: string): GuestPart {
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
    new THREE.MeshStandardMaterial({
      color: 0xdff6f2,
      emissive: new THREE.Color(PALETTE.ghostCyan),
      emissiveIntensity: 0.35,
      roughness: 0.8,
      transparent: true,
      opacity: GUEST_OPACITY,
      depthWrite: false,
    }),
  );
  const darkMat = track(new THREE.MeshBasicMaterial({ color: 0x050a10 }));
  const traitMat = track(
    new THREE.MeshStandardMaterial({ color: PALETTE.trimGold, roughness: 0.6, metalness: 0.3 }),
  );
  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
  ): THREE.Mesh => {
    geometries.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // Bobbing body: a classic sheet ghost. A rounded head over a draped body whose hem is wavy.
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
  const sheet = addMesh(sheetGeo, sheetMat, body, 0, 0.45, 0);
  sheet.name = 'guest-sheet';
  addMesh(new THREE.SphereGeometry(0.26, 20, 16), sheetMat, body, 0, 1.0, 0); // rounded head
  // Soft cyan rim glow: a slightly larger back-face shell, additive.
  const rimMat = track(
    new THREE.MeshBasicMaterial({
      color: PALETTE.ghostCyan,
      transparent: true,
      opacity: 0.28,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const rimBody = addMesh(sheetGeo, rimMat, body, 0, 0.45, 0);
  rimBody.scale.set(1.1, 1.02, 1.1);
  const rimHead = addMesh(new THREE.SphereGeometry(0.26, 20, 16), rimMat, body, 0, 1.0, 0);
  rimHead.scale.setScalar(1.12);

  // Two dark oval eyes and a small mouth on the front of the head.
  const eyeGeo = new THREE.SphereGeometry(0.045, 10, 10);
  addMesh(eyeGeo, darkMat, body, -0.09, 1.04, 0.23).name = 'guest-eye';
  addMesh(eyeGeo, darkMat, body, 0.09, 1.04, 0.23).name = 'guest-eye';
  for (const m of body.children) if (m.name === 'guest-eye') m.scale.set(1, 1.4, 0.6);
  const mouth = addMesh(new THREE.SphereGeometry(0.04, 10, 8), darkMat, body, 0, 0.93, 0.235);
  mouth.name = 'guest-mouth';
  mouth.scale.set(1.2, 0.8, 0.5);

  // Soft cyan glow. No shadow: the moon is the only shadow-casting light.
  const glow = new THREE.PointLight(PALETTE.ghostCyan, 0.9, 3.5, 1.8);
  glow.position.set(0, 0.9, 0.5);
  glow.castShadow = false;
  group.add(glow);

  // One trait group, rebuilt only when the trait changes. Each trait has a distinct shape.
  let traitGroup: THREE.Group | null = null;
  let currentTrait: GuestTrait | null = null;
  const buildTrait = (trait: GuestTrait | null): void => {
    if (traitGroup) {
      body.remove(traitGroup);
      traitGroup = null;
    }
    // Trait geometries are tracked in `geometries` and freed on dispose.
    currentTrait = trait;
    if (trait === null) return;
    const g = new THREE.Group();
    g.name = `trait:${trait}`;
    if (trait === 'hat') {
      addMesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 20), traitMat, g, 0, 1.24, 0); // brim
      addMesh(new THREE.CylinderGeometry(0.17, 0.2, 0.28, 16), traitMat, g, 0, 1.38, 0); // crown
    } else if (trait === 'suitcase') {
      // Held out front at the side, big enough to read above the Room's front edge and door plate.
      addMesh(new THREE.BoxGeometry(0.46, 0.34, 0.14), traitMat, g, -0.46, 0.42, 0.3); // case
      addMesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), darkMat, g, -0.46, 0.63, 0.3); // handle
      addMesh(new THREE.BoxGeometry(0.47, 0.04, 0.15), darkMat, g, -0.46, 0.42, 0.3); // strap
    } else {
      const ring = new THREE.TorusGeometry(0.075, 0.012, 8, 20);
      addMesh(ring, traitMat, g, 0.09, 1.04, 0.255); // ring around the right eye
      addMesh(new THREE.BoxGeometry(0.012, 0.2, 0.012), traitMat, g, 0.13, 0.9, 0.255); // chain
    }
    body.add(g);
    traitGroup = g;
  };

  scene.add(group);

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
      color: PALETTE.ghostCyan,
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
    sheetMat.opacity = GUEST_OPACITY;
    flushSettled();
  };
  // Stand toward the open front so the fixed 40 degree camera sees the whole figure under the ceiling.
  const floorOf = (p: THREE.Vector3): THREE.Vector3 =>
    new THREE.Vector3(p.x, p.y - FLOOR_OFFSET, p.z + GUEST_FORWARD_Z);

  return {
    update(state: GuestPartState): void {
      const target = state.position;
      const moved = placedRoom !== null && !placedRoom.equals(target);
      if (moved && wasVisible && state.visible && !reducedMotion) {
        // Walk from where the Guest stands now (mid-walk moves restart from the current spot).
        const from = walk ? group.position.clone() : floorOf(placedRoom!);
        walk = { from, to: floorOf(target), start: null };
      } else if (moved) {
        // Reduced motion or not on screen: show the end state at once.
        if (walk) endWalk();
      }
      placedRoom = target.clone();
      wasVisible = state.visible;
      group.visible = state.visible;
      if (!walk) {
        // Stand on the Room floor (the Room centre sits half a room height above it).
        group.position.copy(floorOf(target));
      }
      if (state.trait !== currentTrait) buildTrait(state.trait);
    },
    isWalking(): boolean {
      return walk !== null;
    },
    whenSettled(cb: () => void): void {
      if (walk === null) cb();
      else settledCallbacks.push(cb);
    },
    tick(timeSec: number): void {
      body.position.y = reducedMotion ? 0 : bobOffset(timeSec, phase);
      if (walk) {
        if (walk.start === null) walk.start = timeSec;
        const elapsed = timeSec - walk.start;
        const pose = walkPose(elapsed, walk.from, walk.to);
        group.position.set(pose.x, pose.y, pose.z);
        sheetMat.opacity = pose.opacity;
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
      if (on) {
        body.position.y = 0;
        for (const t of trail) t.mesh.visible = false;
        if (walk && placedRoom) {
          group.position.copy(placedRoom);
          group.position.y -= FLOOR_OFFSET;
          endWalk();
        }
      }
    },
    dispose(): void {
      scene.remove(group);
      scene.remove(trailGroup);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      glow.dispose();
    },
  };
}
