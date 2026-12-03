// Staircase (Mansion design, Component G). An outside curved staircase on the right of the Mansion that
// sweeps from the ground round the front up to floor 2: one InstancedMesh of step blocks placed along a
// helix, a brass balustrade (a tube along the outer edge with balusters) and a dark wood stringer.
// It exposes the step positions for the jack-o'-lanterns and skull candles of later tasks.
import * as THREE from 'three';
import { stairStep, type MansionLayout } from './layout';
import { createKit, type ShellMaterials } from './arch';

export type StaircasePart = {
  /** Top centre of every step tread in the building frame, from the ground up. */
  readonly steps: readonly THREE.Vector3[];
  dispose(): void;
};

const TREAD = 1.0;
const RAIL_UP = 0.8;

export function createStaircasePart(parent: THREE.Object3D, layout: MansionLayout, mats: ShellMaterials): StaircasePart {
  const kit = createKit();
  const root = new THREE.Group();
  root.name = 'staircase';
  parent.add(root);
  const st = layout.staircase;
  const n = st.steps;
  const rise = (st.toFloor * 2.5 - st.fromY) / n;
  const blockGeo = kit.geo(new THREE.BoxGeometry(TREAD, rise * 2, 0.46));
  const blocks = new THREE.InstancedMesh(blockGeo, mats.stone, n);
  blocks.name = 'stair-steps';
  const balusterGeo = kit.geo(new THREE.CylinderGeometry(0.025, 0.025, RAIL_UP, 6));
  const balusters = new THREE.InstancedMesh(balusterGeo, mats.brass, n);
  balusters.name = 'stair-balusters';
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const steps: THREE.Vector3[] = [];
  const outer: THREE.Vector3[] = [];
  const inner: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const s = stairStep(layout, i);
    steps.push(new THREE.Vector3(s.x, s.y, s.z));
    // The tread runs radially, so its long side points from the helix centre outward.
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.angle + Math.PI / 2);
    m.compose(new THREE.Vector3(s.x, s.y - rise, s.z), q, one);
    blocks.setMatrixAt(i, m);
    const out = new THREE.Vector3(st.centreX + (st.radius + TREAD / 2 - 0.06) * Math.sin(s.angle), s.y, st.centreZ + (st.radius + TREAD / 2 - 0.06) * Math.cos(s.angle));
    outer.push(out);
    inner.push(new THREE.Vector3(st.centreX + (st.radius - TREAD / 2) * Math.sin(s.angle), s.y - rise * 2, st.centreZ + (st.radius - TREAD / 2) * Math.cos(s.angle)));
    m.compose(new THREE.Vector3(out.x, out.y + RAIL_UP / 2, out.z), new THREE.Quaternion(), one);
    balusters.setMatrixAt(i, m);
  }
  blocks.castShadow = false;
  balusters.castShadow = false;
  root.add(blocks, balusters);
  // Brass hand rail along the outer edge, and a wooden stringer under the inner edge.
  const railCurve = new THREE.CatmullRomCurve3(outer.map((p) => p.clone().setY(p.y + RAIL_UP)));
  kit.mesh(new THREE.TubeGeometry(railCurve, 48, 0.045, 6, false), mats.brass, root).name = 'stair-rail';
  const stringer = new THREE.CatmullRomCurve3(inner);
  kit.mesh(new THREE.TubeGeometry(stringer, 48, 0.07, 6, false), mats.wood, root);
  // A newel post at the foot of the stairs.
  const foot = outer[0]!;
  kit.mesh(new THREE.CylinderGeometry(0.07, 0.09, RAIL_UP + 0.25, 10), mats.wood, root, foot.x, foot.y + (RAIL_UP + 0.25) / 2 - rise, foot.z);
  return {
    steps,
    dispose(): void {
      parent.remove(root);
      blocks.dispose();
      balusters.dispose();
      kit.dispose();
    },
  };
}
