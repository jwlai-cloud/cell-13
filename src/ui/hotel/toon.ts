// Toon look helpers (Charm design, "Toon shading" and "Outlines"). One shared 4-step gradient texture
// gives MeshToonMaterial hard light bands. An outline is an inverted hull: a BackSide copy of the mesh,
// slightly larger, in the flat Outline colour. Built in code; no file is loaded.
import * as THREE from 'three';
import { PALETTE } from './palette';

/** Brightness of the four light bands, darkest first. The darkest band stays well above black. */
export const TOON_STEPS: readonly number[] = [110, 160, 210, 255];

let sharedGradient: THREE.DataTexture | null = null;

/** The shared 4-step gradient. `NearestFilter` keeps the bands hard. Created once and reused. */
export function toonGradient(): THREE.DataTexture {
  if (sharedGradient) return sharedGradient;
  const data = new Uint8Array(TOON_STEPS);
  const tex = new THREE.DataTexture(data, TOON_STEPS.length, 1, THREE.RedFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedGradient = tex;
  return tex;
}

export type ToonOptions = {
  map?: THREE.Texture | null;
  emissive?: number;
  emissiveIntensity?: number;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
};

/** A MeshToonMaterial using the shared gradient. The caller owns (and disposes) the material, not the gradient. */
export function toonMaterial(color: number, opts: ToonOptions = {}): THREE.MeshToonMaterial {
  const m = new THREE.MeshToonMaterial({
    color,
    gradientMap: toonGradient(),
    map: opts.map ?? null,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
  if (opts.emissive !== undefined) m.emissive = new THREE.Color(opts.emissive);
  if (opts.emissiveIntensity !== undefined) m.emissiveIntensity = opts.emissiveIntensity;
  return m;
}

let sharedOutlineMaterial: THREE.MeshBasicMaterial | null = null;

/** Shared flat Outline-colour material (BackSide). Shared by every outline, so parts never dispose it. */
export function outlineMaterial(): THREE.MeshBasicMaterial {
  if (!sharedOutlineMaterial) {
    sharedOutlineMaterial = new THREE.MeshBasicMaterial({ color: PALETTE.outline, side: THREE.BackSide });
  }
  return sharedOutlineMaterial;
}

/**
 * Add an inverted-hull outline to `mesh` as a child and return it. The hull shares the mesh geometry and
 * is scaled per axis so every face grows outward by about `thickness` world units. It casts no shadow.
 */
export function createOutline(mesh: THREE.Mesh, thickness = 0.04): THREE.Mesh {
  const geometry = mesh.geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const size = geometry.boundingBox!.getSize(new THREE.Vector3());
  const grow = (extent: number): number => (extent > 1e-6 ? 1 + (2 * thickness) / extent : 1 + thickness);
  const hull = new THREE.Mesh(geometry, outlineMaterial());
  hull.name = 'outline';
  hull.scale.set(grow(size.x), grow(size.y), grow(size.z));
  hull.castShadow = false;
  hull.receiveShadow = false;
  mesh.add(hull);
  return hull;
}
