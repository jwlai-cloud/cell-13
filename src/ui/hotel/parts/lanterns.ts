// Lanterns part (Mansion design J, Requirement 8.1). Hanging Lanterns on wrought-iron brackets (a bent
// TubeGeometry arm) at the facade's hanging spots, and standing Lanterns by the front steps. Each glass
// glows amber by emissive colour; the two standing Lanterns own the two entrance Lantern point lights (the
// third Lantern light belongs to the Side_Tower lantern of the facade). The lights exist whether or not
// the models loaded, so the light count of a Level never changes; a missing Lantern role is left out.
// Everything dims with the haunt. Fixed positions only, no randomness.
import * as THREE from 'three';
import { LANTERN_LIGHT_DISTANCE, LANTERN_LIGHT_INTENSITY } from '../lights';
import { PALETTE } from '../palette';
import { toonMaterial } from '../toon';
import type { ModelLibrary } from '../models/library';
import { placeModel, type PlacedModel } from '../models/place';
import type { LanternSpot } from './facade';

export type LanternsPart = {
  /** Gentle flicker of the glass and lights. No-op under reduced motion. */
  tick(timeSec: number, lightScale?: number): void;
  setReducedMotion(on: boolean): void;
  /** 0 calm, 1 haunted: the lights go out and the glass dims. */
  setHaunt(k: number): void;
  /** The entrance Lantern point lights owned by this part. */
  readonly lights: readonly THREE.PointLight[];
  /** Every placed Lantern model (hanging and standing). */
  readonly lanterns: readonly THREE.Object3D[];
  /** The bracket arm meshes of the hanging Lanterns. */
  readonly brackets: readonly THREE.Mesh[];
  readonly group: THREE.Group;
  dispose(): void;
};

/** Heights of the Lantern models and the bracket arm reach. */
export const HANGING_HEIGHT = 0.5;
export const STANDING_HEIGHT = 0.5;
export const STANDING_MAX_WIDTH = 0.3;
export const HANGING_MAX_WIDTH = 0.3;
const ARM_REACH = 0.45;

/** Flicker multiplier near 1. Deterministic. */
export function lanternGlowFlicker(timeSec: number, phase: number): number {
  return 1 + 0.08 * Math.sin(timeSec * 5.3 + phase) + 0.05 * Math.sin(timeSec * 11.9 + phase * 2.1);
}

export function createLanternsPart(
  parent: THREE.Object3D,
  spots: readonly LanternSpot[],
  library: ModelLibrary | null,
): LanternsPart {
  const group = new THREE.Group();
  group.name = 'lanterns';
  const geometries: THREE.BufferGeometry[] = [];
  const ironMat = toonMaterial(0x2a2f38);
  const placed: PlacedModel[] = [];
  const glass: THREE.MeshToonMaterial[] = [];
  const lights: THREE.PointLight[] = [];
  const brackets: THREE.Mesh[] = [];

  const glow = (p: PlacedModel): void => {
    for (const m of p.materials) {
      m.emissive.set(PALETTE.amber);
      m.emissiveIntensity = 0.7;
      glass.push(m);
    }
  };

  for (const spot of spots) {
    if (spot.kind === 'hanging') {
      // The arm leaves the wall behind the spot and curls over the top of the Lantern.
      const top = spot.at.clone();
      const wall = new THREE.Vector3(top.x, top.y + 0.1, top.z - ARM_REACH);
      const curve = new THREE.CatmullRomCurve3([
        wall,
        new THREE.Vector3(top.x, top.y + 0.22, top.z - ARM_REACH * 0.45),
        new THREE.Vector3(top.x, top.y + 0.16, top.z),
        new THREE.Vector3(top.x, top.y + 0.02, top.z + 0.02),
      ]);
      const g = new THREE.TubeGeometry(curve, 16, 0.025, 6, false);
      geometries.push(g);
      const arm = new THREE.Mesh(g, ironMat);
      arm.name = 'lantern-bracket';
      group.add(arm);
      brackets.push(arm);
      const model = library
        ? placeModel(library, 'lanternHanging', {
            at: new THREE.Vector3(top.x, top.y - HANGING_HEIGHT, top.z),
            height: HANGING_HEIGHT,
          })
        : null;
      if (model) {
        model.object.name = 'lantern-hanging';
        model.object.updateMatrixWorld(true);
        const size = new THREE.Box3().setFromObject(model.object).getSize(new THREE.Vector3());
        const across = Math.max(size.x, size.z);
        if (across > HANGING_MAX_WIDTH) model.object.scale.multiplyScalar(HANGING_MAX_WIDTH / across);
        group.add(model.object);
        placed.push(model);
        glow(model);
      }
    } else {
      const model = library
        ? placeModel(library, 'lanternStanding', { at: spot.at.clone(), height: STANDING_HEIGHT })
        : null;
      if (model) {
        model.object.name = 'lantern-standing';
        // A slender post: never wider than STANDING_MAX_WIDTH, so it stays between the column letters.
        model.object.updateMatrixWorld(true);
        const size = new THREE.Box3().setFromObject(model.object).getSize(new THREE.Vector3());
        const across = Math.max(size.x, size.z);
        if (across > STANDING_MAX_WIDTH) model.object.scale.multiplyScalar(STANDING_MAX_WIDTH / across);
        group.add(model.object);
        placed.push(model);
        glow(model);
      }
      const l = new THREE.PointLight(PALETTE.amber, LANTERN_LIGHT_INTENSITY, LANTERN_LIGHT_DISTANCE, 2);
      l.name = 'lantern-light';
      l.position.set(spot.at.x, spot.at.y + 1.2, spot.at.z);
      l.castShadow = false;
      group.add(l);
      lights.push(l);
    }
  }
  parent.add(group);

  let hauntK = 0;
  let reducedMotion = false;
  let factor = 1;
  const apply = (): void => {
    const on = 1 - hauntK;
    for (const l of lights) l.intensity = LANTERN_LIGHT_INTENSITY * on * factor;
    for (const m of glass) m.emissiveIntensity = 0.7 * (1 - 0.75 * hauntK) * factor;
  };
  apply();

  return {
    group,
    lights,
    get lanterns(): readonly THREE.Object3D[] {
      return placed.map((p) => p.object);
    },
    brackets,
    tick(timeSec: number, lightScale = 1): void {
      if (reducedMotion) return;
      factor = lanternGlowFlicker(timeSec, 0.7) * lightScale;
      apply();
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      if (on) {
        factor = 1;
        apply();
      }
    },
    setHaunt(k: number): void {
      hauntK = Math.min(1, Math.max(0, Number.isFinite(k) ? k : 0));
      apply();
    },
    dispose(): void {
      parent.remove(group);
      for (const p of placed) p.dispose();
      for (const g of geometries) g.dispose();
      ironMat.dispose();
      for (const l of lights) l.dispose();
    },
  };
}
