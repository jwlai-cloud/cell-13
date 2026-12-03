// Light_Path part (Mansion design K, Requirement 10; the Spec 2 Ribbon reworked in the same place in the
// data flow). A thick glowing cyan core with a soft outer tube leaves the source Room through the bottom of
// its arch, steps out to the bay front, and runs just above the Balcony_Rail to the target (one floor) or
// bends out in front of the Bay_Tiers (two floors). It always stays in front of the room fronts, so it
// never crosses a wall or a Guest's face. It draws over 0.6 s from the source end and a trail of light runs
// from source to target, so the direction is never shown by colour alone. Under reduced motion it appears
// finished with no trail. Its existence is decided by the Hotel root from SceneState.corridors[]; the part
// knows nothing about Cells or formulas. Guests ride along `curve`.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import { easeOutCubic } from '../tween';
import { ROOM_HEIGHT } from './room';
import { BAY_BASE_Z, RAIL_HEIGHT, ROOM_FRONT_Z } from './shell/layout';
import { SLOT_PITCH_X, SLOT_PITCH_Y } from '../slots';

export type CorridorPart = {
  /** The path the Light_Path follows, in the same space as the Room positions. Guests ride along it. */
  readonly curve: THREE.CatmullRomCurve3;
  /** Play the draw once (or show it finished under reduced motion). Call on creation. */
  grow(reducedMotion: boolean): void;
  /** Share of the Light_Path that is drawn, 0 to 1. */
  progress(): number;
  /** Advance the draw and the trail. `timeSec` is wall-clock seconds. */
  tick(timeSec: number): void;
  /** True for the faint dashed preview style (no trail). */
  readonly preview: boolean;
  /** Remove the Light_Path. Called when the dependency edge disappears. */
  remove(): void;
  /** Same as remove(). */
  dispose(): void;
};

/** The facade numbers the path follows: rail height and bay front of each floor. */
export type PathFrame = {
  railY(floor: number): number;
  bayFront(floor: number, x: number): number;
};

/** Draw duration in seconds. */
export const GROW_SECONDS = 0.6;
export const PATH_RADIUS = 0.12;
/** The soft outer tube around the core. */
export const PATH_SOFT_RADIUS = 0.24;
export const TRAIL_SPRITES = 10;
export const TRAIL_SECONDS = 1.6;
/** The path never comes closer than this to a Room's front plane. */
export const PATH_CLEARANCE = 0.35;
/** Height of the path centre above the top of the Balcony_Rail. */
export const PATH_RAIL_LIFT = 0.02;
/** How far the path stands out in front of the bay front. */
export const PATH_BAY_OUT = 0.2;
/** How far a two-floor path bends out in front of the Bay_Tiers. */
export const PATH_BEND_OUT = 1.1;
const TUBE_SEGMENTS = 64;
const FLOOR_OFFSET = ROOM_HEIGHT / 2;

/** Kept for callers of the old Corridor: ease-out-back, 0 at 0 and 1 at 1. */
export function growScale(progress: number): number {
  const t = Math.min(1, Math.max(0, progress));
  const c3 = 2.70158;
  return 1 + c3 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
}

/** A plain frame for parts and tests without a Mansion: the rail on every floor and a flat bay front. */
export const PLAIN_FRAME: PathFrame = {
  railY: (floor) => floor * SLOT_PITCH_Y + RAIL_HEIGHT,
  bayFront: () => BAY_BASE_Z,
};

const floorOf = (p: THREE.Vector3): number => Math.max(0, Math.round((p.y - FLOOR_OFFSET) / SLOT_PITCH_Y));

/**
 * The Light_Path between two Room centres. Pure. Every point lies at least PATH_CLEARANCE in front of the
 * room front plane (z = ROOM_FRONT_Z relative to the Room centre z).
 */
export function lightPathCurve(from: THREE.Vector3, to: THREE.Vector3, frame: PathFrame = PLAIN_FRAME): THREE.CatmullRomCurve3 {
  const fs = floorOf(from);
  const ft = floorOf(to);
  const baseZ = Math.max(from.z, to.z) + ROOM_FRONT_Z + PATH_CLEARANCE + 0.05;
  const zAt = (floor: number, x: number): number => Math.max(baseZ, frame.bayFront(floor, x) + PATH_BAY_OUT);
  const railAt = (floor: number): number => frame.railY(floor) + PATH_RAIL_LIFT;
  const archBottom = (p: THREE.Vector3): number => p.y - FLOOR_OFFSET + 0.15;
  const pts: THREE.Vector3[] = [];
  // Leave through the bottom of the source arch, step out to the bay front.
  pts.push(new THREE.Vector3(from.x, archBottom(from), baseZ));
  if (fs === ft) {
    // One floor: along the Balcony_Rail, following the bay front.
    const steps = Math.max(2, Math.round(Math.abs(to.x - from.x) / (SLOT_PITCH_X / 2)));
    for (let i = 0; i <= steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps;
      pts.push(new THREE.Vector3(x, railAt(fs), zAt(fs, x)));
    }
  } else {
    // Two floors: out of the source rail, a quarter-loop in front of the Bay_Tiers, in at the target rail.
    const side = to.x > from.x ? 1 : to.x < from.x ? -1 : 1;
    const midX = (from.x + to.x) / 2 + side * SLOT_PITCH_X * 0.35;
    const midY = (railAt(fs) + railAt(ft)) / 2;
    const out = Math.max(zAt(fs, from.x), zAt(ft, to.x)) + PATH_BEND_OUT;
    pts.push(new THREE.Vector3(from.x, railAt(fs), zAt(fs, from.x)));
    pts.push(new THREE.Vector3(from.x * 0.6 + midX * 0.4, railAt(fs) * 0.7 + midY * 0.3, (zAt(fs, from.x) + out) / 2));
    pts.push(new THREE.Vector3(midX, midY, out));
    pts.push(new THREE.Vector3(to.x * 0.6 + midX * 0.4, railAt(ft) * 0.7 + midY * 0.3, (zAt(ft, to.x) + out) / 2));
    pts.push(new THREE.Vector3(to.x, railAt(ft), zAt(ft, to.x)));
  }
  // Come in at the bottom of the target arch.
  pts.push(new THREE.Vector3(to.x, archBottom(to), baseZ));
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

/** Number of tube indices to draw at a progress (a whole number of triangles). Pure. */
export function drawCount(totalIndices: number, progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return Math.floor((totalIndices * p) / 3) * 3;
}

/** Position along the path (0 to 1) of trail sprite `i` at `timeSec`; it always runs source to target. */
export function trailU(timeSec: number, i: number): number {
  const base = (((timeSec / TRAIL_SECONDS) % 1) + 1) % 1;
  return (base + i / TRAIL_SPRITES) % 1;
}

/** Opacity of a trail sprite at `u`: fading in at the source and out at the target. Pure. */
export function trailOpacity(u: number): number {
  return Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, u)))) * 0.9;
}

/** A soft round dot as RGBA pixels, drawn in code (no canvas, so it works without a document). */
export function dotTexture(): THREE.DataTexture {
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2);
      const a = Math.max(0, 1 - d);
      data.set([255, 255, 255, Math.round(255 * a * a)], (y * n + x) * 4);
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/** A striped alpha texture for the dashed preview tube. */
function dashTexture(): THREE.DataTexture {
  const n = 16;
  const data = new Uint8Array(n * 4);
  for (let x = 0; x < n; x++) {
    const on = x < n / 2 ? 255 : 0;
    data.set([255, 255, 255, on], x * 4);
  }
  const tex = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(12, 1);
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createCorridorPart(
  scene: THREE.Object3D,
  fromPos: THREE.Vector3,
  toPos: THREE.Vector3,
  frame: PathFrame = PLAIN_FRAME,
  options: { preview?: boolean } = {},
): CorridorPart {
  const preview = options.preview === true;
  const group = new THREE.Group();
  group.name = 'corridor';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const curve = lightPathCurve(fromPos, toPos, frame);

  const coreGeo = new THREE.TubeGeometry(curve, TUBE_SEGMENTS, preview ? 0.06 : PATH_RADIUS, 8, false);
  geometries.push(coreGeo);
  const totalIndices = coreGeo.index ? coreGeo.index.count : 0;
  const coreColor = new THREE.Color(PALETTE.neonCyan).multiplyScalar(preview ? 0.8 : 1.8);
  const coreMat = new THREE.MeshBasicMaterial({ color: coreColor, toneMapped: false });
  if (preview) {
    const dash = dashTexture();
    textures.push(dash);
    coreMat.alphaMap = dash;
    coreMat.transparent = true;
    coreMat.opacity = 0.6;
    coreMat.depthWrite = false;
  }
  materials.push(coreMat);
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.name = 'light-path';
  group.add(core);

  // The soft outer tube: wide, faint and additive.
  let softGeo: THREE.TubeGeometry | null = null;
  if (!preview) {
    softGeo = new THREE.TubeGeometry(curve, TUBE_SEGMENTS, PATH_SOFT_RADIUS, 8, false);
    geometries.push(softGeo);
    const softMat = new THREE.MeshBasicMaterial({
      color: PALETTE.neonCyan,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    materials.push(softMat);
    const soft = new THREE.Mesh(softGeo, softMat);
    soft.name = 'light-path-soft';
    group.add(soft);
  }

  // The trail: additive sprites that run from the source to the target.
  const trail: THREE.Sprite[] = [];
  if (!preview) {
    const glow = dotTexture();
    textures.push(glow);
    for (let i = 0; i < TRAIL_SPRITES; i++) {
      const mat = new THREE.SpriteMaterial({
        map: glow,
        color: new THREE.Color(0xffffff),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      materials.push(mat);
      const sprite = new THREE.Sprite(mat);
      sprite.name = 'path-trail';
      sprite.scale.set(0.5, 0.5, 1);
      sprite.visible = false;
      group.add(sprite);
      trail.push(sprite);
    }
  }

  scene.add(group);

  let reduced = false;
  let state: 'pending' | 'growing' | 'done' = 'done';
  let startTime = 0;
  let drawn = 1;

  const setProgress = (p: number): void => {
    drawn = Math.min(1, Math.max(0, p));
    const n = drawCount(totalIndices, drawn);
    coreGeo.setDrawRange(0, n);
    softGeo?.setDrawRange(0, n);
  };
  const placeTrail = (timeSec: number): void => {
    trail.forEach((s, i) => {
      const u = trailU(timeSec, i);
      const visible = !reduced && state === 'done';
      s.visible = visible;
      if (!visible) return;
      s.position.copy(curve.getPoint(u));
      (s.material as THREE.SpriteMaterial).opacity = trailOpacity(u) * (1 - i / (TRAIL_SPRITES * 1.4));
    });
  };
  setProgress(1);

  return {
    curve,
    preview,
    grow(reducedMotion: boolean): void {
      reduced = reducedMotion;
      if (reducedMotion) {
        state = 'done';
        setProgress(1);
        placeTrail(0);
        return;
      }
      state = 'pending';
      setProgress(0);
      placeTrail(0);
    },
    progress(): number {
      return drawn;
    },
    tick(timeSec: number): void {
      if (state === 'pending') {
        startTime = timeSec;
        state = 'growing';
      }
      if (state === 'growing') {
        const k = (timeSec - startTime) / GROW_SECONDS;
        if (k >= 1) {
          state = 'done';
          setProgress(1);
        } else {
          setProgress(easeOutCubic(k));
        }
      }
      placeTrail(timeSec);
    },
    remove(): void {
      scene.remove(group);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
    dispose(): void {
      this.remove();
    },
  };
}
