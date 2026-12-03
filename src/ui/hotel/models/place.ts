// Placing a loaded model (Mansion design, Component F). Each placed model is a clone that shares geometry
// and textures with the loaded original; only its materials are new. They are toon copies of the model's
// materials with the same atlas `map`, multiplied by a palette tint, and they dim toward the unlit
// teal-blue tone while their Room is unlit. `dispose` frees only those cloned materials.
import * as THREE from 'three';
import { DUSK_MIX } from '../palette';
import { toonGradient } from '../toon';
import type { ModelLibrary } from './library';
import { MODEL_UNLIT_TONE, TINT_COLORS, manifestEntry, type ModelRole, type TintKind } from './manifest';

export type PlaceOptions = {
  /** Where the model's feet stand (bottom centre of its bounding box). */
  readonly at: THREE.Vector3;
  /** Turn about the vertical axis, in radians. */
  readonly rotY?: number;
  /** World height; defaults to the manifest `fitHeight`. */
  readonly height?: number;
  /** Tint; defaults to the manifest `tint`. */
  readonly tint?: TintKind;
};

export type PlacedModel = {
  /** The wrapper group to add to a scene. Its origin is the feet point `at`. */
  readonly object: THREE.Object3D;
  /** The cloned toon materials, one per distinct source material. */
  readonly materials: readonly THREE.MeshToonMaterial[];
  /** 1 shows the tinted colours, 0 the unlit teal-blue tone, values between blend. */
  setLit(k: number): void;
  /** Remove from the parent and free the cloned materials (never the shared geometry or textures). */
  dispose(): void;
};

type ColoredMaterial = THREE.Material & { color?: THREE.Color; map?: THREE.Texture | null };

/** A MeshToonMaterial with the source's map, side and opacity, its colour multiplied by the tint. */
export function toonize(source: THREE.Material, tint: TintKind): THREE.MeshToonMaterial {
  const src = source as ColoredMaterial;
  const color = src.color instanceof THREE.Color ? src.color.clone() : new THREE.Color(0xffffff);
  color.multiply(new THREE.Color(TINT_COLORS[tint]));
  const material = new THREE.MeshToonMaterial({
    color,
    map: src.map ?? null,
    gradientMap: toonGradient(),
    side: source.side,
    transparent: source.transparent,
    opacity: source.opacity,
  });
  material.name = source.name;
  return material;
}

/** The colour a material shows at lit level `k` (0 to 1), given its tinted lit colour. */
export function litColor(lit: THREE.Color, k: number): THREE.Color {
  const t = Math.min(1, Math.max(0, k));
  const unlit = lit.clone().lerp(new THREE.Color(MODEL_UNLIT_TONE), DUSK_MIX);
  return unlit.lerp(lit, t);
}

/** Place a clone of `role` from the library, or return null when the role is missing. */
export function placeModel(library: ModelLibrary, role: ModelRole, opts: PlaceOptions): PlacedModel | null {
  const original = library.get(role);
  if (!original) return null;
  const entry = manifestEntry(role);
  const tint = opts.tint ?? entry?.tint ?? 'none';
  const height = opts.height ?? entry?.fitHeight ?? 1;

  const clone = original.clone(true);
  const materials: THREE.MeshToonMaterial[] = [];
  const litColors: THREE.Color[] = [];
  const bySource = new Map<THREE.Material, THREE.MeshToonMaterial>();
  const swap = (source: THREE.Material): THREE.MeshToonMaterial => {
    let toon = bySource.get(source);
    if (!toon) {
      toon = toonize(source, tint);
      bySource.set(source, toon);
      materials.push(toon);
      litColors.push(toon.color.clone());
    }
    return toon;
  };
  clone.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    // At most one light casts shadows and the models add no new shadow casters.
    mesh.castShadow = false;
    mesh.receiveShadow = true;
  });

  // Scale from the bounding box and stand the bottom centre on the origin of the wrapper.
  const inner = new THREE.Group();
  inner.add(clone);
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = size.y > 1e-6 ? height / size.y : 1;
  inner.scale.setScalar(scale);
  inner.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  const object = new THREE.Group();
  object.name = `model-${role}`;
  object.userData.role = role;
  object.add(inner);
  object.position.copy(opts.at);
  object.rotation.y = opts.rotY ?? 0;

  return {
    object,
    materials,
    setLit(k: number) {
      materials.forEach((m, i) => m.color.copy(litColor(litColors[i]!, k)));
    },
    dispose() {
      object.removeFromParent();
      for (const m of materials) m.dispose();
    },
  };
}
