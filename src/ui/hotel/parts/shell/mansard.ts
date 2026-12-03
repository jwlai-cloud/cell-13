// Mansard and Dormers (Mansion design, Component G). A steep slate roof made from a bent box (the top
// vertices pulled in and back) with a fish-scale shingle texture, and five Dormers of three sizes, each a
// small box with a gable (or a round cap on the central one) and an amber arched window. The central
// Dormer is the large one that hides the Thirteenth_Room: in a Level without a Finale it shows closed
// wooden shutters; in a Level with a Finale the Thirteenth_Room part fills its opening instead.
import * as THREE from 'three';
import { BAY_BACK_Z, dormerCapHeight, mansardFrontAt, type DormerLayout, type MansionLayout } from './layout';
import { archFrameGeometry, archPoints, archRingGeometry, createKit, type ShellMaterials } from './arch';
import { createOutline } from '../../toon';

export type MansardOptions = {
  /** Show closed shutters in the central Dormer (no Finale in this Level). */
  centralShutters: boolean;
};

export type DormerOpening = {
  /** Bottom centre of the central Dormer's opening, on its front plane. */
  base: THREE.Vector3;
  width: number;
  height: number;
};

export type MansardPart = {
  readonly dormerCount: number;
  /** The central Dormer's opening, where the Thirteenth_Room sits. */
  readonly opening: DormerOpening;
  /** The glass of every Dormer window (for the haunt dim). */
  readonly windows: readonly THREE.Mesh[];
  dispose(): void;
};

/** How far a Dormer's front stands out from the Mansard front at its base. */
export const DORMER_PROUD = 0.35;
const DORMER_DEPTH = 1.1;

/** Bend a box into the Mansard: x pulled in and the front pulled back with height. */
function bentMansard(layout: MansionLayout): THREE.BufferGeometry {
  const m = layout.mansard;
  const geo = new THREE.BoxGeometry(m.width, m.height, 1, 10, 6, 1);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = (y + m.height / 2) / m.height;
    const xs = 1 + (m.topWidth / m.width - 1) * u;
    const front = m.frontZ + (m.topFrontZ - m.frontZ) * u;
    pos.setXYZ(i, x * xs, y + m.height / 2, BAY_BACK_Z + (z + 0.5) * (front - BAY_BACK_Z));
  }
  geo.computeVertexNormals();
  return geo;
}

export function createMansardPart(
  parent: THREE.Object3D,
  layout: MansionLayout,
  mats: ShellMaterials & { roof: THREE.Material },
  options: MansardOptions,
): MansardPart {
  const kit = createKit();
  const root = new THREE.Group();
  root.name = 'mansard';
  parent.add(root);
  const m = layout.mansard;
  kit.mesh(kit.geo(bentMansard(layout)), mats.roof, root, layout.centreX, m.baseY, 0).name = 'mansard-roof';
  // Brass ridge cap along the top.
  kit.mesh(new THREE.BoxGeometry(m.topWidth + 0.1, 0.1, Math.abs(m.topFrontZ - BAY_BACK_Z) + 0.1), mats.brass, root, layout.centreX, m.baseY + m.height + 0.05, (m.topFrontZ + BAY_BACK_Z) / 2);

  const windows: THREE.Mesh[] = [];
  let opening: DormerOpening = { base: new THREE.Vector3(layout.centreX, m.baseY, m.frontZ), width: 2, height: 1 };

  const addDormer = (d: DormerLayout, index: number): void => {
    const g = new THREE.Group();
    g.name = d.central ? 'dormer-central' : `dormer-${index}`;
    const frontZ = mansardFrontAt(layout, d.y) + DORMER_PROUD;
    g.position.set(d.x, d.y, frontZ);
    g.rotation.z = d.central ? 0 : (index % 2 === 0 ? 0.03 : -0.035);
    root.add(g);
    const w = d.width;
    const h = d.height;
    // Arched window (or the central opening).
    const ow = d.central ? Math.min(2.2, w - 0.4) : w * 0.56;
    const bottom = d.central ? 0.12 : h * 0.16;
    const top = h - (d.central ? 0.08 : h * 0.12);
    const rise = Math.min(ow / 2, (top - bottom) * 0.5);
    const hole = { width: ow, bottom, top, rise };
    // Body, with its front at the group's z = 0. The central one is hollow behind its opening.
    if (d.central) kit.mesh(archFrameGeometry(w, 0, h, hole, DORMER_DEPTH), mats.wall, g, 0, 0, -DORMER_DEPTH);
    else createOutline(kit.mesh(new THREE.BoxGeometry(w, h, DORMER_DEPTH), mats.wall, g, 0, h / 2, -DORMER_DEPTH / 2), 0.025);
    // Cap: a round cap on the central Dormer, a slate gable on the others.
    const cap = dormerCapHeight(w, d.central);
    if (d.central) {
      const r = w / 2 + 0.12;
      const capGeo = new THREE.CylinderGeometry(r, r, DORMER_DEPTH + 0.15, 20, 1, false, -Math.PI / 2, Math.PI);
      const capMesh = kit.mesh(capGeo, mats.slate, g, 0, h, -DORMER_DEPTH / 2 + 0.05);
      capMesh.rotation.x = -Math.PI / 2;
      capMesh.scale.set(1, 1, cap / r);
    } else {
      const tri = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.12, 0), new THREE.Vector2(w / 2 + 0.12, 0), new THREE.Vector2(0, cap)]);
      const capGeo = new THREE.ExtrudeGeometry(tri, { depth: DORMER_DEPTH + 0.15, bevelEnabled: false });
      kit.mesh(capGeo, mats.slate, g, 0, h, -DORMER_DEPTH - 0.05);
    }
    kit.mesh(new THREE.BoxGeometry(w + 0.28, 0.06, 0.08), mats.brass, g, 0, h + 0.02, 0.06);
    // Brass ring round the window.
    kit.mesh(archRingGeometry(hole, 0.07, 0.06), mats.brass, g, 0, 0, 0.0);
    if (d.central) {
      opening = { base: new THREE.Vector3(d.x, d.y + bottom, frontZ), width: ow, height: top - bottom };
      // The back of the recess behind the opening, where the Thirteenth_Room (or the shutters) sits.
      const recess = new THREE.Shape(archPoints(ow, bottom, top, rise));
      kit.mesh(new THREE.ShapeGeometry(recess), mats.wood, g, 0, 0, -0.9);
      if (options.centralShutters) {
        // Closed shutters: two wooden leaves with brass bands, meeting in the middle.
        for (const s of [-1, 1]) {
          const leaf = kit.mesh(new THREE.BoxGeometry(ow / 2 - 0.02, top - bottom, 0.06), mats.wood, g, (s * ow) / 4, bottom + (top - bottom) / 2, -0.04);
          leaf.name = 'dormer-shutter';
          for (const yy of [0.25, 0.75]) {
            kit.mesh(new THREE.BoxGeometry(ow / 2 - 0.08, 0.05, 0.02), mats.brass, leaf, 0, (yy - 0.5) * (top - bottom), 0.04);
          }
        }
      }
    } else {
      const glass = kit.mesh(new THREE.ShapeGeometry(new THREE.Shape(archPoints(ow, bottom, top, rise))), mats.glass, g, 0, 0, 0.01);
      glass.name = 'dormer-window';
      windows.push(glass);
      // Window bars, a shape cue that this is a window.
      kit.mesh(new THREE.BoxGeometry(0.04, top - bottom, 0.03), mats.wood, g, 0, (top + bottom) / 2, 0.03);
      kit.mesh(new THREE.BoxGeometry(ow, 0.04, 0.03), mats.wood, g, 0, bottom + (top - bottom) * 0.45, 0.03);
    }
    // Sill.
    kit.mesh(new THREE.BoxGeometry(ow + 0.3, 0.07, 0.18), mats.wood, g, 0, bottom - 0.04, 0.05);
  };
  layout.dormers.forEach((d, i) => addDormer(d, i));

  return {
    dormerCount: layout.dormers.length,
    get opening(): DormerOpening {
      return opening;
    },
    windows,
    dispose(): void {
      parent.remove(root);
      kit.dispose();
    },
  };
}
