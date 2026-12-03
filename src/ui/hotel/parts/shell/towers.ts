// Side_Tower and Turrets (Mansion design, Component G). The round tower on the left: a cylinder body with
// tall arched amber windows on the lower floors, wood bands at every floor and a brass cornice. Turrets:
// a small round body (the two on the Mansard corners) and a slate cone with a brass finial turned on a
// lathe. The cap of the Side_Tower is the third Turret.
import * as THREE from 'three';
import { FINIAL_HEIGHT, PITCH_Y, type MansionLayout } from './layout';
import { archPoints, archRingGeometry, createKit, type ShellMaterials } from './arch';
import { createOutline } from '../../toon';

export type TowersPart = {
  readonly turretCount: number;
  /** Amber tower and turret window panes. */
  readonly windows: readonly THREE.Mesh[];
  /** Finial tips in the building frame (exposed for tests). */
  readonly finials: readonly THREE.Vector3[];
  dispose(): void;
};

/** Profile of a finial for LatheGeometry: a ball on a collar under a thin spike. */
export function finialProfile(): THREE.Vector2[] {
  return [
    new THREE.Vector2(0.0, 0),
    new THREE.Vector2(0.07, 0),
    new THREE.Vector2(0.05, 0.05),
    new THREE.Vector2(0.09, 0.12),
    new THREE.Vector2(0.07, 0.19),
    new THREE.Vector2(0.025, 0.23),
    new THREE.Vector2(0.012, FINIAL_HEIGHT),
    new THREE.Vector2(0.0, FINIAL_HEIGHT),
  ];
}

export function createTowersPart(parent: THREE.Object3D, layout: MansionLayout, mats: ShellMaterials): TowersPart {
  const kit = createKit();
  const root = new THREE.Group();
  root.name = 'towers';
  parent.add(root);
  const windows: THREE.Mesh[] = [];
  const finials: THREE.Vector3[] = [];
  const finialGeo = kit.geo(new THREE.LatheGeometry(finialProfile(), 10));

  // Side_Tower body from the ground (the foot of the plinth) to its top.
  const s = layout.sideTower;
  const ground = -layout.plinthHeight;
  const tower = new THREE.Group();
  tower.name = 'side-tower';
  tower.position.set(s.x, 0, s.z);
  root.add(tower);
  const bodyH = s.topY - ground;
  const towerBody = kit.mesh(new THREE.CylinderGeometry(s.radius, s.radius + 0.08, bodyH, 28), mats.wall, tower, 0, ground + bodyH / 2, 0);
  towerBody.name = 'side-tower-body';
  createOutline(towerBody, 0.03);
  kit.mesh(new THREE.CylinderGeometry(s.radius + 0.16, s.radius + 0.16, layout.plinthHeight, 28), mats.stone, tower, 0, ground + layout.plinthHeight / 2, 0);
  kit.mesh(new THREE.CylinderGeometry(s.radius + 0.12, s.radius + 0.1, 0.16, 28), mats.brass, tower, 0, s.topY - 0.08, 0);
  for (let f = 1; f <= s.windowFloors; f++) {
    kit.mesh(new THREE.CylinderGeometry(s.radius + 0.06, s.radius + 0.06, 0.12, 28), mats.wood, tower, 0, f * PITCH_Y - 0.2, 0);
  }
  // Tall arched windows facing the camera, one per lower floor, set into the curved front.
  for (let f = 0; f < s.windowFloors; f++) {
    const w = 0.62;
    const bottom = f * PITCH_Y + 0.35;
    const top = f * PITCH_Y + 1.85;
    const hole = { width: w, bottom: 0, top: top - bottom, rise: w / 2 };
    const win = new THREE.Group();
    win.name = 'tower-window';
    // Turned a little toward the front-right, where the camera stands.
    const a = 0.25;
    win.position.set(Math.sin(a) * (s.radius + 0.01), bottom, Math.cos(a) * (s.radius + 0.01));
    win.rotation.y = a;
    tower.add(win);
    const pane = kit.mesh(new THREE.ShapeGeometry(new THREE.Shape(archPoints(w, 0, top - bottom, w / 2))), mats.glass, win);
    windows.push(pane);
    kit.mesh(archRingGeometry(hole, 0.06, 0.05), mats.brass, win);
    kit.mesh(new THREE.BoxGeometry(0.035, top - bottom, 0.03), mats.wood, win, 0, (top - bottom) / 2, 0.02);
    kit.mesh(new THREE.BoxGeometry(w + 0.16, 0.07, 0.12), mats.wood, win, 0, -0.03, 0.04);
  }

  // Turrets: optional round body, a slate cone and a brass finial on the tip.
  for (const t of layout.turrets) {
    const g = new THREE.Group();
    g.name = 'turret';
    g.position.set(t.x, t.baseY, t.z);
    root.add(g);
    const cone = t.height - t.bodyHeight;
    if (t.bodyHeight > 0.3) {
      kit.mesh(new THREE.CylinderGeometry(t.radius * 0.82, t.radius * 0.86, t.bodyHeight, 20), mats.wall, g, 0, t.bodyHeight / 2, 0);
      kit.mesh(new THREE.CylinderGeometry(t.radius * 0.9, t.radius * 0.9, 0.08, 20), mats.brass, g, 0, t.bodyHeight, 0);
      // A small amber window in the turret body.
      const ww = t.radius * 0.6;
      const hh = t.bodyHeight * 0.55;
      const win = new THREE.Group();
      win.position.set(0, t.bodyHeight * 0.22, t.radius * 0.84 + 0.01);
      g.add(win);
      windows.push(kit.mesh(new THREE.ShapeGeometry(new THREE.Shape(archPoints(ww, 0, hh, ww / 2))), mats.glass, win));
      kit.mesh(archRingGeometry({ width: ww, bottom: 0, top: hh, rise: ww / 2 }, 0.045, 0.04), mats.brass, win);
    }
    const coneMesh = kit.mesh(new THREE.ConeGeometry(t.radius, cone, 24), mats.slate, g, 0, t.bodyHeight + cone / 2, 0);
    coneMesh.name = 'turret-cone';
    createOutline(coneMesh, 0.03);
    kit.mesh(finialGeo, mats.brass, g, 0, t.bodyHeight + cone - 0.02, 0);
    finials.push(new THREE.Vector3(t.x, t.baseY + t.height + FINIAL_HEIGHT, t.z));
  }

  return {
    turretCount: layout.turrets.length,
    windows,
    finials,
    dispose(): void {
      parent.remove(root);
      kit.dispose();
    },
  };
}
