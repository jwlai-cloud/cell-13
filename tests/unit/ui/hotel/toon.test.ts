import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  TOON_STEPS,
  createOutline,
  outlineMaterial,
  toonGradient,
  toonMaterial,
} from '../../../../src/ui/hotel/toon';
import { createFacadePart } from '../../../../src/ui/hotel/parts/facade';
import { PALETTE } from '../../../../src/ui/hotel/palette';
import { createFakeDocument } from './fakeCanvas';

describe('toonGradient', () => {
  it('is one shared 4-step texture with hard (nearest) filtering', () => {
    const g = toonGradient();
    expect(g).toBeInstanceOf(THREE.DataTexture);
    expect(g.image.width).toBe(4);
    expect(g.image.height).toBe(1);
    expect(g.minFilter).toBe(THREE.NearestFilter);
    expect(g.magFilter).toBe(THREE.NearestFilter);
    expect(g.generateMipmaps).toBe(false);
    expect(toonGradient()).toBe(g);
  });

  it('has four rising bands and the darkest band is not black', () => {
    expect(TOON_STEPS).toHaveLength(4);
    for (let i = 1; i < TOON_STEPS.length; i++) expect(TOON_STEPS[i]!).toBeGreaterThan(TOON_STEPS[i - 1]!);
    expect(TOON_STEPS[0]!).toBeGreaterThanOrEqual(80);
  });
});

describe('toonMaterial', () => {
  it('is a MeshToonMaterial using the shared gradient', () => {
    const m = toonMaterial(PALETTE.wallPlum);
    expect(m).toBeInstanceOf(THREE.MeshToonMaterial);
    expect(m.gradientMap).toBe(toonGradient());
    expect(m.color.getHex()).toBe(PALETTE.wallPlum);
    m.dispose();
  });

  it('passes emissive options through', () => {
    const m = toonMaterial(0xffffff, { emissive: PALETTE.litOrange, emissiveIntensity: 1.5 });
    expect(m.emissive.getHex()).toBe(PALETTE.litOrange);
    expect(m.emissiveIntensity).toBe(1.5);
    m.dispose();
  });
});

describe('createOutline', () => {
  it('adds a BackSide child in the Outline colour, slightly larger than the mesh', () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), toonMaterial(0xffffff));
    const hull = createOutline(mesh, 0.05);
    expect(mesh.children).toContain(hull);
    const mat = hull.material as THREE.MeshBasicMaterial;
    expect(mat.side).toBe(THREE.BackSide);
    expect(mat.color.getHex()).toBe(PALETTE.outline);
    expect(mat).toBe(outlineMaterial());
    expect(hull.geometry).toBe(mesh.geometry);
    expect(hull.scale.x).toBeCloseTo(1 + 0.1 / 2, 6);
    expect(hull.scale.y).toBeCloseTo(1 + 0.1 / 1, 6);
    expect(hull.castShadow).toBe(false);
  });
});

describe('facade uses the toon look', () => {
  beforeEach(() => {
    vi.stubGlobal('document', createFakeDocument());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('has only toon materials, outlined shell pieces, and at most one shadow-casting light', () => {
    const scene = new THREE.Scene();
    const part = createFacadePart(scene, { columns: 2, floors: 2, occupied: new Set() });
    let outlines = 0;
    let meshes = 0;
    let shadowLights = 0;
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && o.name !== 'outline') {
        meshes++;
        expect(mesh.material).toBeInstanceOf(THREE.MeshToonMaterial);
      }
      if (o.name === 'outline') {
        outlines++;
        expect(((o as THREE.Mesh).material as THREE.Material).side).toBe(THREE.BackSide);
      }
      if ((o as THREE.Light).isLight && (o as THREE.Light).castShadow) shadowLights++;
    });
    expect(meshes).toBeGreaterThan(0);
    expect(outlines).toBeGreaterThan(5);
    expect(shadowLights).toBeLessThanOrEqual(1);
    part.dispose();
  });
});
