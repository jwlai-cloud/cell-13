// Shared Shell helpers (Mansion design, Component G): the arch outline used by Room openings, Dormer and
// tower windows, the rounded bay floor plan, and a small kit that tracks geometries and materials so every
// part can dispose what it made. Geometry only; no Cell text, no SceneState.
import * as THREE from 'three';
import { BAY_BACK_Z, arcFrontZ } from './layout';

/**
 * Points (counter-clockwise) of an opening `width` wide whose sides rise from `bottom` and whose top is an
 * elliptical arch of height `rise` ending at `top`. Centred on x = 0.
 */
export function archPoints(width: number, bottom: number, top: number, rise: number, segments = 16): THREE.Vector2[] {
  const hw = width / 2;
  const r = Math.max(0.01, Math.min(rise, top - bottom - 0.01));
  const spring = top - r;
  const pts: THREE.Vector2[] = [new THREE.Vector2(-hw, bottom), new THREE.Vector2(hw, bottom), new THREE.Vector2(hw, spring)];
  for (let i = 1; i < segments; i++) {
    const a = (i / segments) * Math.PI;
    pts.push(new THREE.Vector2(hw * Math.cos(a), spring + r * Math.sin(a)));
  }
  pts.push(new THREE.Vector2(-hw, spring));
  return pts;
}

/** A flat arch shape (for glass panes and outlines). */
export function archShape(width: number, bottom: number, top: number, rise: number): THREE.Shape {
  return new THREE.Shape(archPoints(width, bottom, top, rise));
}

/**
 * A frame: the rectangle `outerW` by (outerBottom..outerTop) with an arched hole. Extruded `depth` toward +z
 * from z = 0. Used for the Room Arch_Openings.
 */
export function archFrameGeometry(
  outerW: number,
  outerBottom: number,
  outerTop: number,
  hole: { width: number; bottom: number; top: number; rise: number },
  depth: number,
): THREE.ExtrudeGeometry {
  const ow = outerW / 2;
  const shape = new THREE.Shape([
    new THREE.Vector2(-ow, outerBottom),
    new THREE.Vector2(ow, outerBottom),
    new THREE.Vector2(ow, outerTop),
    new THREE.Vector2(-ow, outerTop),
  ]);
  shape.holes.push(new THREE.Path(archPoints(hole.width, hole.bottom, hole.top, hole.rise).reverse()));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
}

/** A ring along an arch outline: the band between the arch and the same arch grown by `band`. */
export function archRingGeometry(
  hole: { width: number; bottom: number; top: number; rise: number },
  band: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const outer = archPoints(hole.width + 2 * band, hole.bottom, hole.top + band, hole.rise + band);
  const shape = new THREE.Shape(outer);
  shape.holes.push(new THREE.Path(archPoints(hole.width, hole.bottom, hole.top, hole.rise).reverse()));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
}

/** Points of the bay front arc of a tier, left to right, as (x, z) relative to the tier centre. */
export function bayArcPoints(width: number, bulge: number, segments = 28): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  for (let i = 0; i <= segments; i++) {
    const x = -width / 2 + (width * i) / segments;
    out.push(new THREE.Vector2(x, arcFrontZ(width, bulge, x)));
  }
  return out;
}

/**
 * A horizontal slab with the rounded bay floor plan (flat back at BAY_BACK_Z, arc front), `thickness` tall,
 * from y = 0 up. Only the part with x in [fromX, toX] (relative to the tier centre) is kept, so side walls
 * can use the same shape.
 */
export function baySlabGeometry(
  width: number,
  bulge: number,
  thickness: number,
  fromX = -width / 2,
  toX = width / 2,
): THREE.ExtrudeGeometry {
  // Shape coordinates are (x, -z); after rotating -90 degrees about x the extrusion runs up the y axis.
  const pts: THREE.Vector2[] = [new THREE.Vector2(fromX, -BAY_BACK_Z), new THREE.Vector2(toX, -BAY_BACK_Z)];
  const arc = bayArcPoints(width, bulge).filter((p) => p.x > fromX && p.x < toX);
  pts.push(new THREE.Vector2(toX, -arcFrontZ(width, bulge, toX)));
  for (let i = arc.length - 1; i >= 0; i--) pts.push(new THREE.Vector2(arc[i]!.x, -arc[i]!.y));
  pts.push(new THREE.Vector2(fromX, -arcFrontZ(width, bulge, fromX)));
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: thickness, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export type Kit = {
  readonly geometries: THREE.BufferGeometry[];
  readonly materials: THREE.Material[];
  geo<T extends THREE.BufferGeometry>(g: T): T;
  mat<T extends THREE.Material>(m: T): T;
  mesh(geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, x?: number, y?: number, z?: number): THREE.Mesh;
  dispose(): void;
};

/** Tracks geometries and materials made by a part. Meshes never cast shadows (the Shell casts none). */
export function createKit(): Kit {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  return {
    geometries,
    materials,
    geo(g) {
      geometries.push(g);
      return g;
    },
    mat(m) {
      materials.push(m);
      return m;
    },
    mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
      if (!geometries.includes(geometry)) geometries.push(geometry);
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z);
      m.castShadow = false;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      geometries.length = 0;
      materials.length = 0;
    },
  };
}

/** Shared Shell materials, made by the Mansion root and passed to every Shell part. */
export type ShellMaterials = {
  wall: THREE.Material;
  stone: THREE.Material;
  slate: THREE.Material;
  wood: THREE.Material;
  brass: THREE.Material;
  glass: THREE.Material;
};
