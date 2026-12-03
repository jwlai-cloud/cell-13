import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  FOG_MAX_OPACITY_CALM,
  FOG_MAX_OPACITY_HAUNTED,
  FOG_PUFF_COUNT,
  createFogPart,
} from '../../../../../src/ui/hotel/parts/fog';
import { createFakeDocument } from '../fakeCanvas';

const PLACEMENT = { minX: -1, maxX: 11, groundY: 0, z: -2.6 };

describe('createFogPart', () => {
  beforeEach(() => {
    (globalThis as { document?: unknown }).document = createFakeDocument();
  });
  afterEach(() => {
    delete (globalThis as { document?: unknown }).document;
  });

  it('adds a group of soft puffs and removes it on dispose', () => {
    const scene = new THREE.Scene();
    const fog = createFogPart(scene, PLACEMENT);
    expect(fog.puffCount).toBe(FOG_PUFF_COUNT);
    expect(scene.getObjectByName('ground-fog')).toBeDefined();
    fog.dispose();
    expect(scene.getObjectByName('ground-fog')).toBeUndefined();
  });

  it('keeps opacity at 0.25 or less when calm and 0.35 or less when haunted', () => {
    const fog = createFogPart(new THREE.Scene(), PLACEMENT);
    expect(fog.maxOpacity).toBeGreaterThan(0);
    expect(fog.maxOpacity).toBeLessThanOrEqual(FOG_MAX_OPACITY_CALM);
    for (let k = 0; k <= 1; k += 0.1) {
      fog.setHaunt(k);
      expect(fog.maxOpacity).toBeLessThanOrEqual(FOG_MAX_OPACITY_HAUNTED);
    }
    fog.setHaunt(1);
    expect(fog.maxOpacity).toBeGreaterThan(FOG_MAX_OPACITY_CALM * 0.9);
    expect(fog.maxOpacity).toBeLessThanOrEqual(FOG_MAX_OPACITY_HAUNTED);
    fog.setHaunt(99);
    expect(fog.maxOpacity).toBeLessThanOrEqual(FOG_MAX_OPACITY_HAUNTED);
    fog.setHaunt(-4);
    expect(fog.maxOpacity).toBeLessThanOrEqual(FOG_MAX_OPACITY_CALM);
  });

  it('tints red while haunted', () => {
    const scene = new THREE.Scene();
    const fog = createFogPart(scene, PLACEMENT);
    const puff = scene.getObjectByName('fog-puff-0') as THREE.Mesh;
    const mat = puff.material as THREE.MeshBasicMaterial;
    const calmRedShare = mat.color.r / (mat.color.r + mat.color.g + mat.color.b);
    fog.setHaunt(1);
    const hauntRedShare = mat.color.r / (mat.color.r + mat.color.g + mat.color.b);
    expect(hauntRedShare).toBeGreaterThan(calmRedShare);
  });

  it('sits at the ground behind the building, below the first floor and clear of the Sign', () => {
    const fog = createFogPart(new THREE.Scene(), PLACEMENT);
    expect(fog.layerZ).toBeLessThan(0);
    // The top of every puff stays below the first floor (a Slot is 2.5 world units tall).
    expect(fog.topY).toBeLessThan(1);
    expect(fog.topY).toBeGreaterThan(0);
    // The layer spreads beyond both sides of the Hotel.
    expect(fog.minReachX).toBeLessThan(PLACEMENT.minX);
    expect(fog.maxReachX).toBeGreaterThan(PLACEMENT.maxX);
    fog.group.children.forEach((c) => {
      expect(c.position.z).toBeLessThan(0);
    });
  });

  it('drifts, and holds still under reduced motion', () => {
    const scene = new THREE.Scene();
    const fog = createFogPart(scene, PLACEMENT);
    const puff = scene.getObjectByName('fog-puff-0')!;
    const x0 = puff.position.x;
    fog.tick(2);
    expect(puff.position.x).not.toBe(x0);
    fog.setReducedMotion(true);
    const still = puff.position.x;
    fog.tick(5);
    expect(puff.position.x).toBe(still);
    // The end state is the rest position, the same on every run.
    const again = createFogPart(new THREE.Scene(), PLACEMENT);
    again.setReducedMotion(true);
    expect(again.group.children[0]!.position.x).toBe(puff.position.x);
  });
});
