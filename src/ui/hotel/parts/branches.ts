// Branch_Frame part (Mansion design J, Requirement 8.4). Two bare, twisted branch clusters in the top-left
// and top-right corners of the panel, drawn with TubeGeometry along fixed recursive curves (depth 3, no
// randomness). The group is a child of the camera, so the branches stay in the corners while the camera
// drifts. Dark `castle` colour with a faint cool rim. `setAspect` keeps them in the corners on resize.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import { toonMaterial } from '../toon';

export type BranchesPart = {
  /** Place the clusters in the corners of a view with this aspect (width / height). */
  setAspect(aspect: number): void;
  tick(timeSec: number): void;
  setReducedMotion(on: boolean): void;
  /** The two cluster groups, left then right. */
  readonly clusters: readonly THREE.Group[];
  readonly group: THREE.Group;
  /** Number of tube segments drawn. */
  readonly tubeCount: number;
  dispose(): void;
};

/** Distance in front of the camera the branches hang at, and the share of the view height a cluster takes. */
export const BRANCH_DISTANCE = 4;
export const BRANCH_SIZE = 0.15;
export const BRANCH_DEPTH = 3;

type Seg = { from: THREE.Vector3; to: THREE.Vector3; radius: number };

/**
 * The segments of one cluster in its own unit frame: the root at (0, 0) in the corner, growing inward
 * (+x) and down (-y). Fixed angles per depth, so every run draws the same branches.
 */
export function branchSegments(depth = BRANCH_DEPTH): Seg[] {
  const out: Seg[] = [];
  const grow = (from: THREE.Vector3, angle: number, length: number, radius: number, d: number): void => {
    const to = new THREE.Vector3(from.x + Math.cos(angle) * length, from.y + Math.sin(angle) * length, 0);
    out.push({ from, to, radius });
    if (d <= 0) return;
    const spread = 0.55 - 0.08 * (depth - d);
    grow(to, angle + spread, length * 0.62, radius * 0.6, d - 1);
    grow(to, angle - spread * 0.8, length * 0.7, radius * 0.6, d - 1);
  };
  grow(new THREE.Vector3(0, 0, 0), -0.45, 0.42, 0.035, depth);
  return out;
}

export function createBranchesPart(camera: THREE.PerspectiveCamera): BranchesPart {
  const group = new THREE.Group();
  group.name = 'branch-frame';
  const material = toonMaterial(PALETTE.castle, { emissive: PALETTE.rimBlue, emissiveIntensity: 0.08 });
  const geometries: THREE.BufferGeometry[] = [];
  const clusters: THREE.Group[] = [];
  const segs = branchSegments();
  for (const side of [-1, 1]) {
    const cluster = new THREE.Group();
    cluster.name = side < 0 ? 'branches-left' : 'branches-right';
    for (const s of segs) {
      // A slight kink in the middle of every segment makes the branch twisted, not straight.
      const mid = s.from.clone().lerp(s.to, 0.5);
      const len = s.from.distanceTo(s.to);
      mid.y += 0.08 * len;
      mid.z = 0.02 * len;
      const curve = new THREE.CatmullRomCurve3([s.from, mid, s.to]);
      const g = new THREE.TubeGeometry(curve, 6, s.radius, 5, false);
      geometries.push(g);
      cluster.add(new THREE.Mesh(g, material));
    }
    // The right cluster is the left one mirrored.
    cluster.scale.x = side;
    group.add(cluster);
    clusters.push(cluster);
  }
  camera.add(group);

  const setAspect = (aspect: number): void => {
    const halfH = BRANCH_DISTANCE * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const halfW = halfH * (Number.isFinite(aspect) && aspect > 0 ? aspect : camera.aspect);
    const size = 2 * halfH * BRANCH_SIZE;
    clusters.forEach((c, i) => {
      const side = i === 0 ? -1 : 1;
      c.position.set(side * halfW * 1.02, halfH * 1.04, -BRANCH_DISTANCE);
      c.scale.set(side * size * 1.4, size * 1.4, size * 1.4);
      // The mirrored group grows inward from each corner.
      c.scale.x = -side * Math.abs(c.scale.x);
    });
  };
  setAspect(camera.aspect);

  return {
    group,
    clusters,
    tubeCount: geometries.length,
    setAspect,
    tick(): void {
      // The branches hold still (no sway), so there is nothing to stop under reduced motion.
    },
    setReducedMotion(): void {},
    dispose(): void {
      camera.remove(group);
      for (const g of geometries) g.dispose();
      material.dispose();
    },
  };
}
