import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  bulbCountFor,
  bulbTwinkle,
  createRoofPart,
  MIN_BULBS,
  puffState,
  BAT_COUNT,
} from '../../../../../src/ui/hotel/parts/roof';

const OPTIONS = {
  chimneyTop: new THREE.Vector3(2, 8, -0.5),
  eaveLeft: new THREE.Vector3(-3, 6, 1.6),
  eaveRight: new THREE.Vector3(6, 6, 1.6),
  moon: new THREE.Vector3(-7.5, 6, -9.5),
  columns: 3,
};

function snapshot(scene: THREE.Object3D): string {
  const parts: number[] = [];
  scene.getObjectByName('roof-dressing')!.traverse((o) => {
    if (o.name === 'bat' || o.name === 'smoke-puff') parts.push(o.position.x, o.position.y, o.scale.x);
  });
  const mesh = scene.getObjectByName('light-string') as THREE.InstancedMesh;
  parts.push(...Array.from(mesh.instanceMatrix.array).slice(0, 48));
  return parts.map((n) => n.toFixed(4)).join(',');
}

describe('bulbCountFor', () => {
  it('is at least 12 for any Grid width', () => {
    for (const c of [0, 1, 2, 3, 6]) expect(bulbCountFor(c)).toBeGreaterThanOrEqual(MIN_BULBS);
  });
});

describe('createRoofPart', () => {
  it('draws at least 12 bulbs as one InstancedMesh, three bats and three smoke puffs', () => {
    const scene = new THREE.Scene();
    const part = createRoofPart(scene, OPTIONS);
    const mesh = scene.getObjectByName('light-string') as THREE.InstancedMesh;
    expect(mesh.isInstancedMesh).toBe(true);
    expect(mesh.count).toBeGreaterThanOrEqual(12);
    expect(part.bulbCount).toBe(mesh.count);
    let bats = 0;
    let puffs = 0;
    scene.traverse((o) => {
      if (o.name === 'bat') bats += 1;
      if (o.name === 'smoke-puff') puffs += 1;
    });
    expect(bats).toBeGreaterThanOrEqual(3);
    expect(part.batCount).toBe(bats);
    expect(puffs).toBe(3);
    expect(BAT_COUNT).toBeGreaterThanOrEqual(3);
    part.dispose();
    expect(scene.getObjectByName('roof-dressing')).toBeUndefined();
  });

  it('gives every bulb its own twinkle cycle', () => {
    const levels = new Set<string>();
    for (let i = 0; i < 12; i++) levels.add(bulbTwinkle(1.3, i).toFixed(3));
    expect(levels.size).toBeGreaterThan(8);
    for (let i = 0; i < 12; i++)
      for (let t = 0; t < 10; t += 0.1) {
        expect(bulbTwinkle(t, i)).toBeGreaterThanOrEqual(0.3);
        expect(bulbTwinkle(t, i)).toBeLessThanOrEqual(1);
      }
  });

  it('keeps smoke puffs rising and looping', () => {
    for (let i = 0; i < 3; i++)
      for (let t = 0; t < 12; t += 0.2) {
        const { u, scale } = puffState(t, i);
        expect(u).toBeGreaterThanOrEqual(0);
        expect(u).toBeLessThan(1);
        expect(scale).toBeGreaterThan(0);
      }
  });

  it('moves something on the very first ticks (within 2 s of load)', () => {
    const scene = new THREE.Scene();
    const part = createRoofPart(scene, OPTIONS);
    part.tick(0);
    const a = snapshot(scene);
    part.tick(1.5);
    expect(snapshot(scene)).not.toBe(a);
  });

  it('stops every animation under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createRoofPart(scene, OPTIONS);
    part.tick(0.3);
    part.setReducedMotion(true);
    const still = snapshot(scene);
    part.tick(1);
    part.tick(7.7);
    expect(snapshot(scene)).toBe(still);
    part.setReducedMotion(false);
    part.tick(2);
    expect(snapshot(scene)).not.toBe(still);
  });

  it('paints no near-black bat', () => {
    const scene = new THREE.Scene();
    createRoofPart(scene, OPTIONS);
    scene.traverse((o) => {
      if (o.name !== 'bat') return;
      o.traverse((c) => {
        const m = c as THREE.Mesh;
        const col = (m.material as THREE.MeshToonMaterial | undefined)?.color;
        if (m.isMesh && col && (m.material as THREE.Material).type === 'MeshToonMaterial') {
          expect(col.r + col.g + col.b).toBeGreaterThan(0.3);
        }
      });
    });
  });
});
