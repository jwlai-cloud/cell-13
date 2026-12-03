// Yard part (Mansion design J, Requirement 8). A broken iron fence with a gate in front of the plinth,
// two dead trees at the far sides, two graves and a crypt on the left, two jack-o'-lanterns on the
// Staircase, and skull candles that show only while haunted (on the Staircase and the sills of the
// Loop_Rooms). Every item is a placed model at a fixed position from the Mansion layout; a missing role is
// skipped. No randomness. The fence leaves gaps in front of the column letters, so no Axis_Label is covered.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import type { ModelLibrary } from '../models/library';
import type { ModelRole } from '../models/manifest';
import { placeModel, type PlacedModel } from '../models/place';

/** One fixed Yard item in the building frame (feet point, height, largest width). */
export type YardSpot = {
  readonly role: ModelRole;
  readonly at: THREE.Vector3;
  readonly height: number;
  readonly maxWidth: number;
  readonly rotY: number;
  /** 'stairs' and 'sill' skull candles show only while haunted; `roomId` names the sill's Room. */
  readonly kind: 'static' | 'stairs' | 'sill';
  readonly roomId?: string;
};

export type YardLayoutInput = {
  /** x of every column centre (the column letters sit under them). */
  readonly columnXs: readonly number[];
  /** Left and right ends of the room grid. */
  readonly gridLeft: number;
  readonly gridRight: number;
  /** Ground level in the building frame. */
  readonly groundY: number;
  /** z of the ground-floor bay front at x. */
  readonly bayFront: (x: number) => number;
  /** x of the front steps (where the gate stands). */
  readonly stepX: number;
  /** Top centre of every Staircase step, from the ground up. */
  readonly stairSteps: readonly THREE.Vector3[];
  /** Left end of the whole Mansion (the Side_Tower). */
  readonly leftX: number;
  /** Right end of the whole Mansion (the Staircase). */
  readonly rightX: number;
  /** Rooms: id, Room centre and its half width, for the sill skull candles. */
  readonly rooms: ReadonlyArray<{ id: string; centre: THREE.Vector3; halfWidth: number; frontZ: number }>;
};

/**
 * Fence line in front of the bay front and its height (design J: about bay front + 2.2, at most 0.7). It
 * stands a little further out and lower than the design sketch so that, seen from below, its top stays
 * under the column letters in the Sandbox too (the clearance test measured it).
 */
export const FENCE_OFFSET = 3.0;
export const FENCE_HEIGHT = 0.36;
/** Half width of the gap the fence keeps in front of each column letter. */
export const LETTER_GAP = 0.6;
/** Steps far enough right of the grid that a jack-o'-lantern or candle there covers no Room. */
const STEP_CLEAR = 0.9;

/** The fixed Yard layout. Pure apart from building vectors. */
export function yardLayout(input: YardLayoutInput): YardSpot[] {
  const spots: YardSpot[] = [];
  const g = input.groundY;
  const fenceZ = (x: number): number => input.bayFront(Math.min(input.gridRight, Math.max(input.gridLeft, x))) + FENCE_OFFSET;
  const add = (role: ModelRole, x: number, y: number, z: number, height: number, maxWidth: number, rotY = 0): void => {
    spots.push({ role, at: new THREE.Vector3(x, y, z), height, maxWidth, rotY, kind: 'static' });
  };
  // Fence: a gate at the steps, whole and broken panels between the column letters, open gaps beside them.
  add('gate', input.stepX, g, fenceZ(input.stepX), FENCE_HEIGHT, 1.2);
  const xs = input.columnXs;
  const panels: number[] = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    const mid = (xs[i]! + xs[i + 1]!) / 2;
    if (Math.abs(mid - input.stepX) > 0.5) panels.push(mid);
  }
  panels.push(xs[0]! - 2.4, xs[xs.length - 1]! + 1.8);
  const panelWidth = Math.max(0.6, Math.min(1.6, (xs.length > 1 ? xs[1]! - xs[0]! : 3) - 2 * LETTER_GAP));
  panels.forEach((x, i) => add(i % 2 === 1 ? 'fenceBroken' : 'fence', x, g, fenceZ(x), FENCE_HEIGHT, panelWidth));
  // Dead trees at the far left and right, a little behind the fence.
  add('treeDead', input.leftX - 2.2, g, fenceZ(input.gridLeft) - 1.2, 4, 2.4, 0.4);
  add('treeDead', input.rightX + 2.2, g, fenceZ(input.gridRight) - 1.2, 3.6, 2.2, -0.6);
  // Two graves and the crypt on the left, behind the fence.
  add('crypt', input.leftX - 1.6, g, fenceZ(input.gridLeft) - 2.6, 2.2, 2.0, 0.35);
  add('grave', input.leftX - 0.2, g, fenceZ(input.gridLeft) - 0.9, 0.7, 0.6, 0.15);
  add('graveAlt', input.leftX - 1.0, g, fenceZ(input.gridLeft) - 0.5, 0.6, 0.55, -0.2);
  // Jack-o'-lanterns and skull candles on Staircase steps clear of the room grid.
  const steps = input.stairSteps.filter((s) => s.x > input.gridRight + STEP_CLEAR);
  const pick = (k: number): THREE.Vector3 | undefined => steps[Math.min(steps.length - 1, Math.floor((k * steps.length) / 4))];
  [0, 2].forEach((k) => {
    const s = pick(k);
    if (s) add('jackOLantern', s.x, s.y, s.z, 0.32, 0.36);
  });
  [1, 3].forEach((k) => {
    const s = pick(k);
    if (s) spots.push({ role: 'skullCandle', at: s.clone(), height: 0.26, maxWidth: 0.24, rotY: 0, kind: 'stairs' });
  });
  // One skull candle per Room on the sill beside its arch (inside the frame, never over the opening).
  for (const r of input.rooms) {
    spots.push({
      role: 'skullCandle',
      at: new THREE.Vector3(r.centre.x + r.halfWidth + 0.1, r.centre.y - 1.05 + 0.02, r.frontZ + 0.16),
      height: 0.2,
      maxWidth: 0.12,
      rotY: 0,
      kind: 'sill',
      roomId: r.id,
    });
  }
  return spots;
}

export type YardPart = {
  /** Show the skull candles while haunted: on the stairs and on the sills of `loopRoomIds`. */
  setHaunt(k: number, loopRoomIds?: readonly string[]): void;
  tick(timeSec: number): void;
  setReducedMotion(on: boolean): void;
  /** Placed items with their spot (models only; a missing role is skipped). */
  readonly items: ReadonlyArray<{ spot: YardSpot; object: THREE.Object3D }>;
  readonly group: THREE.Group;
  dispose(): void;
};

export function createYardPart(parent: THREE.Object3D, spots: readonly YardSpot[], library: ModelLibrary | null): YardPart {
  const group = new THREE.Group();
  group.name = 'yard';
  const placed: Array<{ spot: YardSpot; model: PlacedModel }> = [];
  const glowing: THREE.MeshToonMaterial[] = [];
  for (const spot of spots) {
    const model = library ? placeModel(library, spot.role, { at: spot.at.clone(), height: spot.height, rotY: spot.rotY }) : null;
    if (!model) continue;
    model.object.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(model.object).getSize(new THREE.Vector3());
    const across = Math.max(size.x, size.z);
    if (across > spot.maxWidth) model.object.scale.multiplyScalar(spot.maxWidth / across);
    model.object.name = `yard-${spot.role}`;
    if (spot.role === 'jackOLantern' || spot.role === 'skullCandle') {
      for (const m of model.materials) {
        m.emissive.set(PALETTE.amber);
        m.emissiveIntensity = 0.55;
        glowing.push(m);
      }
    }
    if (spot.kind !== 'static') model.object.visible = false;
    group.add(model.object);
    placed.push({ spot, model });
  }
  parent.add(group);

  return {
    group,
    get items() {
      return placed.map((p) => ({ spot: p.spot, object: p.model.object }));
    },
    setHaunt(k: number, loopRoomIds: readonly string[] = []): void {
      const on = Number.isFinite(k) && k > 0.01;
      const loop = new Set(loopRoomIds);
      for (const p of placed) {
        if (p.spot.kind === 'stairs') p.model.object.visible = on;
        else if (p.spot.kind === 'sill') p.model.object.visible = on && loop.has(p.spot.roomId ?? '');
      }
    },
    tick(): void {
      // The Yard holds still; its glow is steady (no animation to stop under reduced motion).
    },
    setReducedMotion(): void {},
    dispose(): void {
      parent.remove(group);
      for (const p of placed) p.model.dispose();
    },
  };
}
