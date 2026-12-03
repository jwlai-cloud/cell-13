import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  CASTLE_TOWERS,
  CASTLE_WINDOWS,
  CASTLE_WINDOW_GLOW,
  CLOUD_BANDS,
  createBackdropPart,
} from '../../../../../src/ui/hotel/parts/backdrop';
import { makeSkyTexture } from '../../../../../src/ui/hotel/textures';
import { PALETTE } from '../../../../../src/ui/hotel/palette';
import textureSource from '../../../../../src/ui/hotel/textures.ts?raw';
import { createFakeDocument } from '../fakeCanvas';

// Fake browser API only: a canvas with a recording 2D context.
beforeEach(() => {
  vi.stubGlobal('document', createFakeDocument());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Night backdrop (Mansion 2.2, 2.3, 2.8)', () => {
  it('draws the sky from navy at the top to teal at the horizon', () => {
    // The default gradient stops are the night palette (the canvas is faked, so check the defaults).
    expect(textureSource).toContain('top: number = PALETTE.nightTop');
    expect(textureSource).toContain('bottom: number = PALETTE.nightHorizon');
    expect(makeSkyTexture()).toBeInstanceOf(THREE.CanvasTexture);
  });

  it('stands at least three crooked Far_Castle towers with pointed roofs and at least four amber windows', () => {
    const scene = new THREE.Scene();
    const part = createBackdropPart(scene);
    const towers = part.castles.children.filter((o) => o.name === 'castle-tower') as THREE.Mesh[];
    const windows = part.castles.children.filter((o) => o.name === 'castle-window') as THREE.Mesh[];
    expect(towers.length).toBeGreaterThanOrEqual(3);
    expect(towers).toHaveLength(CASTLE_TOWERS.length);
    expect(windows.length).toBeGreaterThanOrEqual(4);
    expect(windows).toHaveLength(CASTLE_WINDOWS.length);
    for (const t of CASTLE_TOWERS) {
      expect(t.roof).toBeGreaterThan(0); // pointed roof
      expect(t.lean).not.toBe(0); // crooked
    }
    // Each tower is taller than its wall alone: the roof point rises above the wall top.
    towers.forEach((m, i) => {
      m.geometry.computeBoundingBox();
      expect(m.geometry.boundingBox!.max.y).toBeCloseTo(CASTLE_TOWERS[i]!.h + CASTLE_TOWERS[i]!.roof, 6);
      expect((m.material as THREE.MeshBasicMaterial).color.getHex()).toBe(PALETTE.castle);
    });
    const glass = windows[0]!.material as THREE.MeshBasicMaterial;
    expect(glass.toneMapped).toBe(false);
    expect(glass.color.r).toBeGreaterThan(1); // above 1 so the windows bloom
    expect(CASTLE_WINDOW_GLOW).toBeGreaterThan(1);
    part.setCentre(4);
    expect(part.castles.position.x).toBe(4);
    part.dispose();
  });

  it('has soft grey-blue cloud bands that drift slowly and hold still under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createBackdropPart(scene);
    expect(part.clouds.length).toBeGreaterThanOrEqual(3);
    expect(part.clouds).toHaveLength(CLOUD_BANDS.length);
    for (const c of part.clouds) {
      const m = c.material as THREE.MeshBasicMaterial;
      expect(m.color.getHex()).toBe(PALETTE.cloud);
      expect(m.opacity).toBeLessThanOrEqual(0.5);
      expect(c.visible).toBe(true);
    }
    for (const b of CLOUD_BANDS) expect(b.speed).toBeLessThanOrEqual(0.01);
    const offset = (): number[] => part.clouds.map((c) => (c.material as THREE.MeshBasicMaterial).map!.offset.x);
    part.tick(0);
    const start = offset();
    part.tick(10);
    expect(offset()).not.toEqual(start);
    part.setReducedMotion(true);
    const held = offset();
    part.tick(30);
    expect(offset()).toEqual(held);
    // Still shown under reduced motion.
    expect(part.clouds.every((c) => c.visible)).toBe(true);
    part.dispose();
  });

  it('shows a white-grey moon with a soft halo that follows the moon', () => {
    const scene = new THREE.Scene();
    const part = createBackdropPart(scene);
    const halo = scene.getObjectByName('moon-halo') as THREE.Sprite;
    expect(halo).toBeInstanceOf(THREE.Sprite);
    expect((halo.material as THREE.SpriteMaterial).color.getHex()).toBe(PALETTE.moon);
    expect((halo.material as THREE.SpriteMaterial).opacity).toBeLessThan(0.5);
    part.setMoonPosition(new THREE.Vector3(9, 8, -9.5));
    expect(halo.position.x).toBe(9);
    expect(halo.position.y).toBe(8);
    part.dispose();
  });

  it('still eases the sky to the Haunt_Sky and darkens the clouds and castle windows', () => {
    const scene = new THREE.Scene();
    const part = createBackdropPart(scene);
    const hauntSky = scene.getObjectByName('haunt-sky') as THREE.Mesh;
    part.setHaunt(0.5);
    expect((hauntSky.material as THREE.MeshBasicMaterial).opacity).toBe(0.5);
    part.setHaunt(1);
    const cloud = part.clouds[0]!.material as THREE.MeshBasicMaterial;
    expect(cloud.color.getHex()).toBe(PALETTE.hauntSkyBottom);
    const glass = (part.castles.children.find((o) => o.name === 'castle-window') as THREE.Mesh).material as THREE.MeshBasicMaterial;
    const hauntedR = glass.color.r;
    part.setHaunt(0);
    expect(glass.color.r).toBeGreaterThan(hauntedR);
    expect(cloud.color.getHex()).toBe(PALETTE.cloud);
    part.dispose();
    expect(scene.getObjectByName('backdrop')).toBeUndefined();
  });
});
