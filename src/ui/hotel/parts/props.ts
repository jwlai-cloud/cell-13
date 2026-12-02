// Props (Charm design, "Rooms with Wallpaper and Props"). Chunky furniture built only from primitive
// shapes (rounded boxes, cylinders, spheres, cones) with the shared toon material and an Outline.
// No model file is loaded. Each Prop stands on y = 0 and is centred on x = 0 and z = 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DUSK_MIX, PALETTE } from '../palette';
import { createOutline, toonMaterial } from '../toon';

export type PropKind = 'bed' | 'armchair' | 'lamp' | 'piano' | 'bathtub' | 'bookshelf' | 'candleTable';

export const PROP_KINDS: readonly PropKind[] = [
  'bed',
  'armchair',
  'lamp',
  'piano',
  'bathtub',
  'bookshelf',
  'candleTable',
];

export type PropHandle = {
  readonly kind: PropKind;
  readonly object: THREE.Group;
  /** Materials that glow (lamp shade, candle flames). The Room sets their `emissiveIntensity`. */
  readonly glow: THREE.MeshToonMaterial[];
  /** 0 gives the dusky unlit tones, 1 the full colours. Glow materials are left to the Room. */
  setLit(amount: number): void;
  dispose(): void;
};

const OUTLINE = 0.025;

export function createProp(kind: PropKind): PropHandle {
  const object = new THREE.Group();
  object.name = `prop:${kind}`;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.MeshToonMaterial[] = [];
  const tinted: { material: THREE.MeshToonMaterial; full: THREE.Color; dusk: THREE.Color }[] = [];
  const glow: THREE.MeshToonMaterial[] = [];

  const solid = (color: number): THREE.MeshToonMaterial => {
    const material = toonMaterial(color);
    materials.push(material);
    const full = new THREE.Color(color);
    tinted.push({ material, full, dusk: full.clone().lerp(new THREE.Color(PALETTE.unlitDusk), DUSK_MIX) });
    return material;
  };
  const glowing = (color: number): THREE.MeshToonMaterial => {
    const material = toonMaterial(color, { emissive: PALETTE.litOrange, emissiveIntensity: 0 });
    materials.push(material);
    glow.push(material);
    return material;
  };
  const place = (mesh: THREE.Mesh, x: number, y: number, z: number, outline: boolean): THREE.Mesh => {
    mesh.position.set(x, y, z);
    if (outline) createOutline(mesh, OUTLINE);
    object.add(mesh);
    return mesh;
  };
  const box = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    outline = false,
  ): THREE.Mesh => {
    const radius = Math.min(0.04, w / 2.2, h / 2.2, d / 2.2);
    const g = new RoundedBoxGeometry(w, h, d, 2, radius);
    geometries.push(g);
    return place(new THREE.Mesh(g, mat), x, y, z, outline);
  };
  const cylinder = (
    rTop: number,
    rBottom: number,
    h: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    outline = false,
  ): THREE.Mesh => {
    const g = new THREE.CylinderGeometry(rTop, rBottom, h, 20);
    geometries.push(g);
    return place(new THREE.Mesh(g, mat), x, y, z, outline);
  };
  const sphere = (r: number, x: number, y: number, z: number, mat: THREE.Material, outline = false): THREE.Mesh => {
    const g = new THREE.SphereGeometry(r, 14, 10);
    geometries.push(g);
    return place(new THREE.Mesh(g, mat), x, y, z, outline);
  };
  const cone = (r: number, h: number, x: number, y: number, z: number, mat: THREE.Material): THREE.Mesh => {
    const g = new THREE.ConeGeometry(r, h, 16);
    geometries.push(g);
    return place(new THREE.Mesh(g, mat), x, y, z, false);
  };

  switch (kind) {
    case 'bed': {
      const frame = solid(PALETTE.trimGold);
      const sheet = solid(PALETTE.ghostMint);
      const blanket = solid(PALETTE.candyPink);
      box(0.8, 0.2, 1.0, 0, 0.1, 0, frame, true);
      box(0.72, 0.12, 0.92, 0, 0.26, 0, sheet);
      box(0.74, 0.12, 0.55, 0, 0.3, 0.19, blanket, true);
      box(0.5, 0.1, 0.22, 0, 0.35, -0.3, sheet, true);
      box(0.8, 0.55, 0.08, 0, 0.4, -0.5, frame, true);
      break;
    }
    case 'armchair': {
      const fabric = solid(PALETTE.candyPink);
      const trim = solid(PALETTE.trimGold);
      box(0.7, 0.26, 0.64, 0, 0.23, 0.02, fabric, true);
      box(0.7, 0.6, 0.15, 0, 0.5, -0.27, fabric, true);
      box(0.13, 0.36, 0.56, -0.29, 0.34, 0.04, fabric, true);
      box(0.13, 0.36, 0.56, 0.29, 0.34, 0.04, fabric, true);
      for (const [x, z] of [[-0.27, -0.22], [0.27, -0.22], [-0.27, 0.26], [0.27, 0.26]] as const) {
        sphere(0.05, x, 0.05, z, trim);
      }
      break;
    }
    case 'lamp': {
      const brass = solid(PALETTE.trimGold);
      const shade = glowing(PALETTE.paper);
      cylinder(0.14, 0.16, 0.05, 0, 0.025, 0, brass, true);
      cylinder(0.025, 0.025, 0.7, 0, 0.4, 0, brass);
      cylinder(0.12, 0.22, 0.3, 0, 0.84, 0, shade, true);
      sphere(0.04, 0, 1.02, 0, brass);
      break;
    }
    case 'piano': {
      const body = solid(PALETTE.unlitDusk);
      const keys = solid(PALETTE.paper);
      const brass = solid(PALETTE.trimGold);
      const stool = solid(PALETTE.lime);
      box(1.0, 0.5, 0.5, 0, 0.6, -0.1, body, true);
      box(0.92, 0.05, 0.2, 0, 0.55, 0.2, keys);
      box(1.0, 0.06, 0.14, 0, 0.36, 0.25, body);
      for (const x of [-0.42, 0.42]) cylinder(0.04, 0.04, 0.36, x, 0.18, 0.05, brass);
      cylinder(0.16, 0.16, 0.1, 0, 0.3, 0.55, stool, true);
      cylinder(0.03, 0.03, 0.25, 0, 0.12, 0.55, brass);
      break;
    }
    case 'bathtub': {
      const shell = solid(PALETTE.ghostMint);
      const water = solid(PALETTE.ghostCyan);
      const brass = solid(PALETTE.trimGold);
      const bubble = solid(PALETTE.paper);
      box(1.0, 0.4, 0.56, 0, 0.3, 0, shell, true);
      box(0.84, 0.03, 0.42, 0, 0.5, 0, water);
      for (const [x, z] of [[-0.4, -0.2], [0.4, -0.2], [-0.4, 0.2], [0.4, 0.2]] as const) {
        sphere(0.06, x, 0.06, z, brass);
      }
      cylinder(0.025, 0.025, 0.3, 0.42, 0.6, -0.26, brass);
      sphere(0.07, -0.15, 0.55, 0.03, bubble);
      sphere(0.05, 0.05, 0.54, -0.08, bubble);
      sphere(0.06, 0.25, 0.55, 0.08, bubble);
      break;
    }
    case 'bookshelf': {
      const wood = solid(PALETTE.trimGold);
      const back = solid(PALETTE.unlitDusk);
      const books = [PALETTE.candyPink, PALETTE.lime, PALETTE.ghostCyan, PALETTE.litOrange].map(solid);
      box(0.78, 1.3, 0.1, 0, 0.65, -0.1, back, true);
      box(0.78, 0.06, 0.3, 0, 0.03, 0, wood);
      box(0.78, 0.06, 0.3, 0, 0.45, 0, wood);
      box(0.78, 0.06, 0.3, 0, 0.87, 0, wood);
      box(0.78, 0.07, 0.3, 0, 1.285, 0, wood, true);
      box(0.06, 1.3, 0.3, -0.36, 0.65, 0, wood);
      box(0.06, 1.3, 0.3, 0.36, 0.65, 0, wood);
      for (let row = 0; row < 3; row++) {
        for (let k = 0; k < 4; k++) {
          const h = 0.26 + ((k + row) % 3) * 0.04;
          box(0.12, h, 0.18, -0.24 + k * 0.16, 0.06 + row * 0.42 + h / 2, 0, books[(k + row) % 4]!);
        }
      }
      break;
    }
    case 'candleTable': {
      const wood = solid(PALETTE.trimGold);
      const cloth = solid(PALETTE.candyPink);
      const wax = solid(PALETTE.paper);
      cylinder(0.4, 0.4, 0.05, 0, 0.55, 0, wood, true);
      cylinder(0.28, 0.4, 0.14, 0, 0.47, 0, cloth);
      cylinder(0.06, 0.06, 0.5, 0, 0.27, 0, wood);
      cylinder(0.2, 0.22, 0.05, 0, 0.025, 0, wood, true);
      for (const x of [-0.17, 0.12]) {
        cylinder(0.045, 0.045, 0.22, x, 0.69, x * 0.4, wax, true);
        cone(0.04, 0.12, x, 0.86, x * 0.4, glowing(PALETTE.litOrange));
      }
      break;
    }
  }

  const handle: PropHandle = {
    kind,
    object,
    glow,
    setLit(amount: number): void {
      const k = Math.min(1, Math.max(0, amount));
      for (const t of tinted) t.material.color.copy(t.dusk).lerp(t.full, k);
    },
    dispose(): void {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      object.removeFromParent();
    },
  };
  handle.setLit(0);
  return handle;
}
