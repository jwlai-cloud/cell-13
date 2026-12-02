// Guest part (design Component 13c). A slightly see-through sheet with two eye dots, a soft cyan glow,
// a gentle bob and exactly one trait (hat, suitcase or monocle). No brand mark, no text.
// The Hotel root owns one Guest part per guestId; a Room part never creates one.
// Reads only plain data (visible, trait, position), never Cell text or the Evaluator.
import * as THREE from 'three';
import type { GuestTrait } from '../../../level/schema';
import { PALETTE } from '../palette';
import { ROOM_HEIGHT } from './room';

export type GuestPartState = {
  visible: boolean;
  trait: GuestTrait | null;
  /** World position of the Room centre the Guest stands in. */
  position: THREE.Vector3;
};

export type GuestPart = {
  update(state: GuestPartState): void;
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

/** Vertical bob offset at a time. Deterministic. */
export function bobOffset(timeSec: number, phase: number): number {
  return BOB_AMPLITUDE * Math.sin(timeSec * BOB_SPEED + phase);
}

export function createGuestPart(scene: THREE.Scene, guestId: string): GuestPart {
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
    new THREE.MeshStandardMaterial({ color: PALETTE.brass, roughness: 0.6, metalness: 0.3 }),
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

  // Bobbing body: a sheet that flares toward the floor, topped by a round head.
  const body = new THREE.Group();
  body.name = 'body';
  group.add(body);
  addMesh(new THREE.CylinderGeometry(0.22, 0.42, 0.85, 16), sheetMat, body, 0, 0.45, 0);
  addMesh(new THREE.SphereGeometry(0.26, 16, 12), sheetMat, body, 0, 1.0, 0);

  // Two eye dots on the front of the head.
  const eyeGeo = new THREE.SphereGeometry(0.045, 8, 8);
  addMesh(eyeGeo, darkMat, body, -0.09, 1.04, 0.23).name = 'guest-eye';
  addMesh(eyeGeo, darkMat, body, 0.09, 1.04, 0.23).name = 'guest-eye';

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
      addMesh(new THREE.BoxGeometry(0.34, 0.26, 0.12), traitMat, g, 0.4, 0.2, 0.18); // case
      addMesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), darkMat, g, 0.4, 0.37, 0.18); // handle
    } else {
      const ring = new THREE.TorusGeometry(0.075, 0.012, 8, 20);
      addMesh(ring, traitMat, g, 0.09, 1.04, 0.255); // ring around the right eye
      addMesh(new THREE.BoxGeometry(0.012, 0.2, 0.012), traitMat, g, 0.13, 0.9, 0.255); // chain
    }
    body.add(g);
    traitGroup = g;
  };

  scene.add(group);

  let reducedMotion = false;
  let phase = 0;
  for (let i = 0; i < guestId.length; i++) phase += guestId.charCodeAt(i) * (i + 1);

  return {
    update(state: GuestPartState): void {
      group.visible = state.visible;
      group.position.copy(state.position);
      // Stand on the Room floor (the Room centre sits half a room height above it).
      group.position.y -= ROOM_HEIGHT / 2 - 0.05;
      if (state.trait !== currentTrait) buildTrait(state.trait);
    },
    tick(timeSec: number): void {
      body.position.y = reducedMotion ? 0 : bobOffset(timeSec, phase);
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      if (on) body.position.y = 0;
    },
    dispose(): void {
      scene.remove(group);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      glow.dispose();
    },
  };
}
