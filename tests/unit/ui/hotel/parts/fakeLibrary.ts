// A fake Model_Library for the Room, Yard and Lantern tests: every role is a small box model with a plain
// material, shaped roughly like the real model (a wide, thin fence; a tall tree), so fitting and placing run
// without a network or WebGL. This fakes the loaded files only; the placing code under test is the real one.
import * as THREE from 'three';
import type { ModelLibrary } from '../../../../../src/ui/hotel/models/library';
import type { ModelRole } from '../../../../../src/ui/hotel/models/manifest';

const SHAPES: Partial<Record<ModelRole, [number, number, number]>> = {
  bed: [1.6, 0.8, 2.2],
  couch: [2, 0.9, 0.9],
  tableLong: [2.4, 0.8, 1],
  bookshelf: [1.2, 2, 0.4],
  rug: [2, 0.02, 1.4],
  fence: [2, 1, 0.15],
  fenceBroken: [2, 1, 0.15],
  gate: [1.6, 1.2, 0.15],
  treeDead: [2, 4, 2],
  crypt: [2, 2.4, 2.4],
};

export function fakeModel(role: ModelRole): THREE.Object3D {
  const [w, h, d] = SHAPES[role] ?? [0.6, 0.8, 0.6];
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ color: 0xffffff })));
  return root;
}

/** A library holding every role except `missing`. */
export function fakeLibrary(missing: readonly ModelRole[] = []): ModelLibrary {
  const cache = new Map<ModelRole, THREE.Object3D>();
  return {
    get(role) {
      if (missing.includes(role)) return null;
      if (!cache.has(role)) cache.set(role, fakeModel(role));
      return cache.get(role)!;
    },
    missing,
  };
}
