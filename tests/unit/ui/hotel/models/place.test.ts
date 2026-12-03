import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { ModelLibrary } from '../../../../../src/ui/hotel/models/library';
import { MODEL_UNLIT_TONE, TINT_COLORS, manifestEntry, type ModelRole } from '../../../../../src/ui/hotel/models/manifest';
import { litColor, placeModel, toonize } from '../../../../../src/ui/hotel/models/place';
import { DUSK_MIX } from '../../../../../src/ui/hotel/palette';

// A loaded "model": two meshes sharing one atlas material, offset from the origin and 4 units tall.
function fakeModel() {
  const map = new THREE.Texture();
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, map });
  material.name = 'FurnitureBits';
  const geometry = new THREE.BoxGeometry(2, 4, 2);
  const root = new THREE.Group();
  const a = new THREE.Mesh(geometry, material);
  a.position.set(3, 2, -1); // spans y 0..4, x 2..4
  const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  b.position.set(3, 1, -1);
  root.add(a, b);
  return { root, map, material, geometry };
}

function libraryWith(role: ModelRole, object: THREE.Object3D): ModelLibrary {
  return { get: (r) => (r === role ? object : null), missing: [] };
}

function meshes(object: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  object.traverse((n) => {
    if ((n as THREE.Mesh).isMesh) out.push(n as THREE.Mesh);
  });
  return out;
}

describe('placeModel', () => {
  it('returns null for a missing role', () => {
    const library: ModelLibrary = { get: () => null, missing: ['bed'] };
    expect(placeModel(library, 'bed', { at: new THREE.Vector3() })).toBeNull();
  });

  it('places a clone that shares geometry and textures with the original', () => {
    const { root, map, geometry, material } = fakeModel();
    const placed = placeModel(libraryWith('bed', root), 'bed', { at: new THREE.Vector3() })!;
    const clones = meshes(placed.object);
    expect(clones).toHaveLength(2);
    expect(clones[0]!.geometry).toBe(geometry);
    expect(clones.some((m) => m === root.children[0])).toBe(false);
    const toon = clones[0]!.material as THREE.MeshToonMaterial;
    expect(toon).toBeInstanceOf(THREE.MeshToonMaterial);
    expect(toon.map).toBe(map);
    expect(toon.gradientMap).not.toBeNull();
    // One toon copy per distinct source material; the original material is untouched.
    expect(placed.materials).toHaveLength(1);
    expect(clones[1]!.material).toBe(toon);
    expect((root.children[0] as THREE.Mesh).material).toBe(material);
  });

  it('scales from the bounding box to the height and stands the bottom centre on `at`', () => {
    const { root } = fakeModel();
    const at = new THREE.Vector3(1, 2, 3);
    const placed = placeModel(libraryWith('bed', root), 'bed', { at, height: 0.5 })!;
    const box = new THREE.Box3().setFromObject(placed.object);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    expect(size.y).toBeCloseTo(0.5, 6);
    expect(box.min.y).toBeCloseTo(2, 6);
    expect(center.x).toBeCloseTo(1, 6);
    expect(center.z).toBeCloseTo(3, 6);
  });

  it('defaults the height and tint to the manifest entry and applies rotY', () => {
    const { root } = fakeModel();
    const placed = placeModel(libraryWith('crypt', root), 'crypt', { at: new THREE.Vector3(), rotY: 0.5 })!;
    const box = new THREE.Box3().setFromObject(placed.object);
    expect(box.getSize(new THREE.Vector3()).y).toBeCloseTo(manifestEntry('crypt')!.fitHeight, 6);
    expect(placed.object.rotation.y).toBeCloseTo(0.5, 9);
    expect(placed.materials[0]!.color.getHex()).toBe(new THREE.Color(TINT_COLORS.stone).getHex());
  });

  it('adds no shadow caster', () => {
    const { root } = fakeModel();
    for (const m of meshes(root)) m.castShadow = true;
    const placed = placeModel(libraryWith('bed', root), 'bed', { at: new THREE.Vector3() })!;
    for (const m of meshes(placed.object)) expect(m.castShadow).toBe(false);
  });

  it('setLit blends between the unlit teal tone and the tinted colour', () => {
    const { root } = fakeModel();
    const placed = placeModel(libraryWith('bed', root), 'bed', { at: new THREE.Vector3(), tint: 'wine' })!;
    const lit = new THREE.Color(TINT_COLORS.wine);
    const unlit = lit.clone().lerp(new THREE.Color(MODEL_UNLIT_TONE), DUSK_MIX);
    placed.setLit(0);
    expect(placed.materials[0]!.color.equals(unlit)).toBe(true);
    placed.setLit(1);
    expect(placed.materials[0]!.color.getHex()).toBe(lit.getHex());
    placed.setLit(0.5);
    const half = placed.materials[0]!.color;
    expect(half.r).toBeGreaterThan(Math.min(unlit.r, lit.r) - 1e-9);
    expect(half.r).toBeLessThan(Math.max(unlit.r, lit.r) + 1e-9);
    // Out-of-range values clamp.
    placed.setLit(7);
    expect(placed.materials[0]!.color.getHex()).toBe(lit.getHex());
  });

  it('dispose removes the clone and frees only its own materials', () => {
    const { root, map, geometry, material } = fakeModel();
    const parent = new THREE.Group();
    const placed = placeModel(libraryWith('bed', root), 'bed', { at: new THREE.Vector3() })!;
    parent.add(placed.object);
    const toonDispose = vi.spyOn(placed.materials[0]!, 'dispose');
    const sourceDispose = vi.spyOn(material, 'dispose');
    const mapDispose = vi.spyOn(map, 'dispose');
    const geometryDispose = vi.spyOn(geometry, 'dispose');
    placed.dispose();
    expect(parent.children).toHaveLength(0);
    expect(toonDispose).toHaveBeenCalledTimes(1);
    expect(sourceDispose).not.toHaveBeenCalled();
    expect(mapDispose).not.toHaveBeenCalled();
    expect(geometryDispose).not.toHaveBeenCalled();
  });
});

describe('toonize', () => {
  it('multiplies the source colour by the tint and keeps map, side and opacity', () => {
    const map = new THREE.Texture();
    const source = new THREE.MeshStandardMaterial({ color: 0x808080, map, side: THREE.DoubleSide, transparent: true, opacity: 0.5 });
    const toon = toonize(source, 'brass');
    const expected = new THREE.Color(0x808080).multiply(new THREE.Color(TINT_COLORS.brass));
    expect(toon.color.equals(expected)).toBe(true);
    expect(toon.map).toBe(map);
    expect(toon.side).toBe(THREE.DoubleSide);
    expect(toon.transparent).toBe(true);
    expect(toon.opacity).toBe(0.5);
  });

  it('keeps the colour for tint none and uses white for a material with no colour', () => {
    const source = new THREE.MeshStandardMaterial({ color: 0x336699 });
    expect(toonize(source, 'none').color.equals(source.color)).toBe(true);
    const plain = new THREE.Material();
    expect(toonize(plain, 'none').color.getHex()).toBe(0xffffff);
  });
});

describe('litColor', () => {
  it('is the lit colour at 1 and pulled toward the unlit tone at 0', () => {
    const lit = new THREE.Color(0xffcc88);
    expect(litColor(lit, 1).equals(lit)).toBe(true);
    const dark = litColor(lit, 0);
    expect(dark.equals(lit.clone().lerp(new THREE.Color(MODEL_UNLIT_TONE), DUSK_MIX))).toBe(true);
    expect(dark.r + dark.g + dark.b).toBeLessThan(lit.r + lit.g + lit.b);
  });
});
