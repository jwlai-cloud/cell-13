// Chimneys (Mansion design, Component G). Crooked chimneys from bent boxes: the box is sheared more toward
// its top, then leaned as a whole, and capped with a slate crown. Their tops feed the roof smoke.
import * as THREE from 'three';
import type { MansionLayout } from './layout';
import { createKit, type ShellMaterials } from './arch';
import { createOutline } from '../../toon';

export type ChimneysPart = {
  /** Tops of the chimneys in the building frame, where the smoke starts. */
  readonly tops: readonly THREE.Vector3[];
  /** The chimney groups (exposed for tests: lean). */
  readonly groups: readonly THREE.Group[];
  dispose(): void;
};

const WIDTH = 0.6;

/** A box `h` tall whose upper part bends sideways by `bend` (a quadratic shear). */
export function bentBox(w: number, h: number, d: number, bend: number): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, 1, 6, 1);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getY(i) + h / 2) / h;
    pos.setX(i, pos.getX(i) + bend * u * u);
    pos.setY(i, pos.getY(i) + h / 2);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createChimneysPart(parent: THREE.Object3D, layout: MansionLayout, mats: ShellMaterials): ChimneysPart {
  const kit = createKit();
  const root = new THREE.Group();
  root.name = 'chimneys';
  parent.add(root);
  const tops: THREE.Vector3[] = [];
  const groups: THREE.Group[] = [];
  layout.chimneys.forEach((c, i) => {
    const g = new THREE.Group();
    g.name = 'chimney';
    g.position.set(c.x, c.baseY, c.z);
    g.rotation.z = (c.leanDeg * Math.PI) / 180;
    root.add(g);
    groups.push(g);
    const bend = i % 2 === 0 ? -0.12 : 0.1;
    createOutline(kit.mesh(bentBox(WIDTH, c.height, WIDTH, bend), mats.wall, g), 0.03);
    kit.mesh(new THREE.BoxGeometry(WIDTH + 0.18, 0.12, WIDTH + 0.18), mats.slate, g, bend, c.height + 0.06, 0);
    kit.mesh(new THREE.BoxGeometry(WIDTH + 0.06, 0.06, WIDTH + 0.06), mats.brass, g, bend * 0.7, c.height - 0.18, 0);
    g.updateMatrix();
    tops.push(new THREE.Vector3(bend, c.height + 0.12, 0).applyMatrix4(g.matrix));
  });
  return {
    tops,
    groups,
    dispose(): void {
      parent.remove(root);
      kit.dispose();
    },
  };
}
