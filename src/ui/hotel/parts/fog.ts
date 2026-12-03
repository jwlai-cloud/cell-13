// Ground_Fog part (Haunting design F, Mansion design J). Soft, translucent grey-blue puffs that drift along
// the ground in two layers: one around the base of the plinth (behind the building) and, when `front` is
// given, a low one in front of the Yard. The front puffs stay flat on the ground, so they never reach a Room,
// a Cell address, an Axis_Label or the Sign. Opacity is at most 0.3 in the Calm_State and 0.35 (tinted red)
// while haunted.
// Under reduced motion the puffs hold still. The part reads no Cell text and no SceneState.
import * as THREE from 'three';
import { makeGlowTexture } from '../textures';

export type FogPlacement = {
  /** Left and right edge of the Hotel (the puffs spread a little beyond them). */
  minX: number;
  maxX: number;
  /** Ground level in the Hotel frame (the floor line of the ground floor). */
  groundY: number;
  /** Z of the fog layer: behind the building. */
  z: number;
  /** The second, low layer in front of the Yard (Mansion 8.5): its z and its x range. */
  front?: { z: number; minX: number; maxX: number };
};

export type FogPart = {
  /** Tint and strengthen toward the haunted look. 0 is calm, 1 is haunted. */
  setHaunt(k: number): void;
  /** Drift the puffs. `dt` in seconds. Does nothing under reduced motion. */
  tick(dt: number): void;
  setReducedMotion(on: boolean): void;
  /** Number of puffs. */
  readonly puffCount: number;
  /** The highest opacity of any puff right now. */
  readonly maxOpacity: number;
  /** Highest point (world y) any puff can reach, drift included. */
  readonly topY: number;
  /** Lowest and highest x any puff can reach, drift included. */
  readonly minReachX: number;
  readonly maxReachX: number;
  /** World z of the layer. */
  readonly layerZ: number;
  readonly group: THREE.Group;
  dispose(): void;
};

export const FOG_MAX_OPACITY_CALM = 0.3;
export const FOG_MAX_OPACITY_HAUNTED = 0.35;
const FOG_OPACITY_CALM = 0.26;
const FOG_OPACITY_HAUNTED = 0.32;
export const FOG_PUFF_COUNT = 9;
/** Puffs of the front layer, and their height: flat on the ground, well below the column letters. */
export const FOG_FRONT_PUFF_COUNT = 7;
export const FOG_FRONT_HEIGHT = 0.25;
/** Puff size in world units, and how far a puff drifts sideways. */
const PUFF_WIDTH = 5;
const PUFF_HEIGHT = 1.1;
const DRIFT = 1.2;
/** How far beyond the Hotel's sides the puffs spread. */
const SPREAD = 4;

const CALM_TINT = new THREE.Color(0x9fb0c6);
const HAUNTED_TINT = new THREE.Color(0xc87a86);

export function createFogPart(parent: THREE.Object3D, placement: FogPlacement): FogPart {
  const group = new THREE.Group();
  group.name = 'ground-fog';
  const texture = typeof document !== 'undefined' ? makeGlowTexture() : null;
  const geometry = new THREE.PlaneGeometry(1, 1);
  const materials: THREE.MeshBasicMaterial[] = [];
  const puffs: Array<{ mesh: THREE.Mesh; baseX: number; phase: number; speed: number; weight: number }> = [];

  const left = placement.minX - SPREAD;
  const right = placement.maxX + SPREAD;
  for (let i = 0; i < FOG_PUFF_COUNT; i++) {
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      color: CALM_TINT.clone(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    materials.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `fog-puff-${i}`;
    const baseX = left + ((right - left) * (i + 0.5)) / FOG_PUFF_COUNT;
    // Fixed, spread-out variation (no randomness): alternate heights, sizes and drift speeds.
    const lift = 0.05 + 0.25 * ((i * 5) % 3) / 2;
    mesh.position.set(baseX, placement.groundY + lift, placement.z - (i % 2) * 0.3);
    mesh.scale.set(PUFF_WIDTH * (0.85 + 0.15 * (i % 3)), PUFF_HEIGHT, 1);
    mesh.renderOrder = -1;
    group.add(mesh);
    puffs.push({
      mesh,
      baseX,
      phase: i * 1.7,
      speed: 0.12 + 0.03 * (i % 4),
      weight: 0.7 + 0.3 * ((i * 7) % 4) / 3,
    });
  }
  // The low front layer: flatter, smaller puffs half sunk into the ground in front of the Yard.
  const front = placement.front;
  if (front) {
    for (let i = 0; i < FOG_FRONT_PUFF_COUNT; i++) {
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        color: CALM_TINT.clone(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      });
      materials.push(material);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `fog-front-${i}`;
      const baseX = front.minX + ((front.maxX - front.minX) * (i + 0.5)) / FOG_FRONT_PUFF_COUNT;
      mesh.position.set(baseX, placement.groundY - 0.1, front.z + (i % 2) * 0.4);
      mesh.scale.set(PUFF_WIDTH * 0.8, FOG_FRONT_HEIGHT * 2, 1);
      mesh.renderOrder = 6;
      group.add(mesh);
      puffs.push({ mesh, baseX, phase: i * 2.3 + 0.5, speed: 0.1 + 0.02 * (i % 3), weight: 0.75 + 0.25 * ((i * 3) % 4) / 3 });
    }
  }
  parent.add(group);

  let k = 0;
  let reducedMotion = false;
  let t = 0;
  const tint = new THREE.Color();
  const apply = (): void => {
    const base = FOG_OPACITY_CALM + (FOG_OPACITY_HAUNTED - FOG_OPACITY_CALM) * k;
    tint.copy(CALM_TINT).lerp(HAUNTED_TINT, k);
    puffs.forEach((p, i) => {
      materials[i]!.opacity = base * p.weight;
      materials[i]!.color.copy(tint);
    });
  };
  const place = (): void => {
    for (const p of puffs) {
      p.mesh.position.x = p.baseX + (reducedMotion ? 0 : Math.sin(t * p.speed * Math.PI * 2 + p.phase) * DRIFT);
    }
  };
  apply();
  place();

  const topY = Math.max(...puffs.map((p) => p.mesh.position.y + p.mesh.scale.y / 2));

  return {
    group,
    puffCount: puffs.length,
    get maxOpacity(): number {
      return Math.max(...materials.map((m) => m.opacity));
    },
    topY,
    minReachX: Math.min(left, front?.minX ?? left) - DRIFT - (PUFF_WIDTH * 1.15) / 2,
    maxReachX: Math.max(right, front?.maxX ?? right) + DRIFT + (PUFF_WIDTH * 1.15) / 2,
    layerZ: placement.z,
    setHaunt(next: number): void {
      k = Math.min(1, Math.max(0, Number.isFinite(next) ? next : 0));
      apply();
    },
    tick(dt: number): void {
      if (reducedMotion) return;
      t += dt;
      place();
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      place();
    },
    dispose(): void {
      parent.remove(group);
      geometry.dispose();
      for (const m of materials) m.dispose();
      texture?.dispose();
    },
  };
}
