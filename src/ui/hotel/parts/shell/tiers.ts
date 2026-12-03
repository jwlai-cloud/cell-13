// Bay_Tiers (Mansion design, Component G). One stacked "cake tier" per floor: a slab with a rounded,
// forward-bulging front, wood and brass lips, side walls that follow the arc outside the room grid,
// pillars between the Rooms and a brass Balcony_Rail (a tube along the arc and one InstancedMesh of
// balusters). Each tier group leans a little about its own base. The Rooms are not inside the tiers, so
// they stay in straight columns and floors.
import * as THREE from 'three';
import { BAY_BACK_Z, PITCH_X, RAIL_HEIGHT, ROOM_FRONT_Z, ROOM_INNER_HEIGHT, arcFrontZ, type MansionLayout } from './layout';
import { bayArcPoints, baySlabGeometry, createKit, type ShellMaterials } from './arch';

export type TiersPart = {
  /** The tier groups from the ground up (exposed for tests: lean and contents). */
  readonly tiers: readonly THREE.Group[];
  /** Number of balusters per tier. */
  readonly balusterCounts: readonly number[];
  dispose(): void;
};

const SLAB = 0.34;
const LIP = 0.06;
const BALUSTER_GAP = 0.34;

export function createTiersPart(parent: THREE.Object3D, layout: MansionLayout, mats: ShellMaterials): TiersPart {
  const kit = createKit();
  const root = new THREE.Group();
  root.name = 'bay-tiers';
  parent.add(root);
  const groups: THREE.Group[] = [];
  const balusterCounts: number[] = [];
  const balusterGeo = kit.geo(new THREE.CylinderGeometry(0.022, 0.022, RAIL_HEIGHT, 6));
  const cx = layout.centreX;
  const gl = layout.gridLeft - cx;
  const gr = layout.gridRight - cx;

  layout.tiers.forEach((t, f) => {
    const g = new THREE.Group();
    g.name = `bay-tier-${f}`;
    g.position.set(cx, t.baseY, 0);
    g.rotation.z = (t.leanDeg * Math.PI) / 180;
    root.add(g);
    groups.push(g);

    // The floor slab of this tier (on the ground floor the plinth is the slab, so only the lips show).
    if (f > 0) kit.mesh(baySlabGeometry(t.width, t.bulge, SLAB), mats.wall, g, 0, -SLAB - LIP, 0);
    kit.mesh(baySlabGeometry(t.width + 0.12, t.bulge + 0.05, LIP), mats.wood, g, 0, -LIP, 0).name = 'tier-lip';
    if (f > 0) kit.mesh(baySlabGeometry(t.width + 0.08, t.bulge + 0.04, 0.05), mats.brass, g, 0, -SLAB - LIP - 0.05, 0);

    // Side walls outside the room grid, following the arc, the full room height.
    for (const [from, to] of [
      [-t.width / 2, gl],
      [gr, t.width / 2],
    ] as const) {
      if (to - from > 0.02) kit.mesh(baySlabGeometry(t.width, t.bulge, ROOM_INNER_HEIGHT, from, to), mats.wall, g, 0, 0, 0);
    }
    // Back wall behind the Rooms, and pillars between Room columns (back part only, so a corridor between
    // two Rooms stays visible at the front).
    kit.mesh(new THREE.BoxGeometry(gr - gl, ROOM_INNER_HEIGHT, 0.2), mats.wall, g, 0, ROOM_INNER_HEIGHT / 2, BAY_BACK_Z + 0.1);
    for (let c = 1; c < layout.columns; c++) {
      const x = gl + c * PITCH_X;
      const d = -0.6 - BAY_BACK_Z;
      kit.mesh(new THREE.BoxGeometry(PITCH_X - 2.6 - 0.04, ROOM_INNER_HEIGHT, d), mats.wall, g, x, ROOM_INNER_HEIGHT / 2, BAY_BACK_Z + d / 2);
    }
    // Brass trim strip up each outer corner of the grid, where the room fronts meet the side walls.
    for (const x of [gl, gr]) {
      kit.mesh(new THREE.BoxGeometry(0.1, ROOM_INNER_HEIGHT, 0.1), mats.brass, g, x, ROOM_INNER_HEIGHT / 2, ROOM_FRONT_Z + 0.08);
    }

    // Balcony_Rail: a brass tube along the front arc and thin balusters under it.
    const arc = bayArcPoints(t.width + 0.04, t.bulge + 0.02, 32).map((p) => new THREE.Vector3(p.x, RAIL_HEIGHT, p.y - 0.06));
    const curve = new THREE.CatmullRomCurve3(arc);
    const rail = kit.mesh(new THREE.TubeGeometry(curve, 64, 0.035, 6, false), mats.brass, g);
    rail.name = 'balcony-rail';
    const length = curve.getLength();
    const count = Math.max(2, Math.floor(length / BALUSTER_GAP));
    const balusters = new THREE.InstancedMesh(balusterGeo, mats.brass, count);
    balusters.name = 'balusters';
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const p = curve.getPointAt((i + 0.5) / count);
      m.makeTranslation(p.x, RAIL_HEIGHT / 2, p.z);
      balusters.setMatrixAt(i, m);
    }
    balusters.castShadow = false;
    g.add(balusters);
    balusterCounts.push(count);
    // Newel posts at the two ends of the rail.
    for (const end of [arc[0]!, arc[arc.length - 1]!]) {
      kit.mesh(new THREE.CylinderGeometry(0.06, 0.07, RAIL_HEIGHT + 0.12, 8), mats.wood, g, end.x, (RAIL_HEIGHT + 0.12) / 2, end.z);
    }
  });

  // The roof slab over the top floor, with the top tier's plan, under the Mansard.
  const top = layout.tiers[layout.tiers.length - 1]!;
  const roof = new THREE.Group();
  roof.name = 'roof-slab';
  roof.position.set(cx, layout.gridTop, 0);
  roof.rotation.z = (top.leanDeg * Math.PI) / 180;
  root.add(roof);
  kit.mesh(baySlabGeometry(top.width, top.bulge, SLAB), mats.wall, roof, 0, -SLAB - LIP, 0);
  kit.mesh(baySlabGeometry(top.width + 0.16, top.bulge + 0.06, LIP), mats.wood, roof, 0, -LIP, 0);
  kit.mesh(baySlabGeometry(top.width + 0.08, top.bulge + 0.04, 0.05), mats.brass, roof, 0, -SLAB - LIP - 0.05, 0);

  return {
    tiers: groups,
    balusterCounts,
    dispose(): void {
      parent.remove(root);
      root.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
      kit.dispose();
    },
  };
}

/** z of the bay front of `floor` at world-frame x (BAY_BASE_Z outside the arc). */
export function bayFrontAt(layout: MansionLayout, floor: number, x: number): number {
  const t = layout.tiers[Math.min(layout.tiers.length - 1, Math.max(0, floor))]!;
  return arcFrontZ(t.width, t.bulge, x - layout.centreX);
}
