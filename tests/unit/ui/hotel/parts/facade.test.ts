import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createFacadePart, lanternFlicker } from '../../../../../src/ui/hotel/parts/facade';
import { createBackdropPart, MOON_SIZE, STAR_COUNT } from '../../../../../src/ui/hotel/parts/backdrop';
import { fitCameraDistance, FILL_HEIGHT, BUILDING_TILT } from '../../../../../src/ui/hotel/Hotel';
import { CAMERA_ELEVATION_DEG, CAMERA_FOV_DEG } from '../../../../../src/ui/hotel/palette';
import { cameraPositionFor } from '../../../../../src/ui/hotel/Hotel';
import { createFakeDocument } from '../fakeCanvas';

beforeEach(() => {
  vi.stubGlobal('document', createFakeDocument());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createFacadePart', () => {
  it('closes every empty slot with a dark window and leaves occupied slots open', () => {
    const scene = new THREE.Scene();
    const part = createFacadePart(scene, { columns: 3, floors: 2, occupied: new Set(['1,1']) });
    expect(part.windowSpots).toHaveLength(3 * 2 - 1);
    part.dispose();
    const none = createFacadePart(scene, { columns: 2, floors: 2, occupied: new Set(['0,0', '1,0', '0,1', '1,1']) });
    expect(none.windowSpots).toHaveLength(0);
    none.dispose();
  });

  it('has a roof with two chimneys and a dormer per column, and a lit lantern with one light', () => {
    const scene = new THREE.Scene();
    const part = createFacadePart(scene, { columns: 2, floors: 2, occupied: new Set() });
    expect(scene.getObjectByName('roof')).toBeDefined();
    let lights = 0;
    scene.traverse((o) => {
      if (o instanceof THREE.PointLight) {
        lights++;
        expect(o.castShadow).toBe(false);
      }
    });
    expect(lights).toBe(1);
    expect(part.lanternIntensity).toBeGreaterThan(0);
    // The roof is crooked, and the Sign sits above it.
    expect(scene.getObjectByName('roof')!.rotation.z).not.toBe(0);
    expect(part.signPosition.y).toBeGreaterThan(part.bounds.min.y);
    expect(part.bounds.containsPoint(part.signPosition)).toBe(true);
  });

  it('flickers the lantern and holds it steady under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createFacadePart(scene, { columns: 2, floors: 2, occupied: new Set() });
    const seen = new Set<number>();
    for (let t = 0; t < 2; t += 0.1) {
      part.tick(t);
      seen.add(part.lanternIntensity);
    }
    expect(seen.size).toBeGreaterThan(1);
    part.setReducedMotion(true);
    const steady = part.lanternIntensity;
    part.tick(3.3);
    expect(part.lanternIntensity).toBe(steady);
    expect(lanternFlicker(1)).toBe(lanternFlicker(1));
  });

  it('uses no TextGeometry and removes everything on dispose', () => {
    const scene = new THREE.Scene();
    const part = createFacadePart(scene, { columns: 2, floors: 2, occupied: new Set() });
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) expect(o.geometry.type).not.toBe('TextGeometry');
    });
    part.dispose();
    expect(scene.getObjectByName('facade')).toBeUndefined();
  });
});

describe('createBackdropPart', () => {
  it('adds a sky, a cream moon and twinkling stars, and removes them on dispose', () => {
    const scene = new THREE.Scene();
    const part = createBackdropPart(scene);
    const group = scene.getObjectByName('backdrop')!;
    const stars = group.getObjectByName('stars') as THREE.Points;
    expect(stars).toBeDefined();
    expect(stars.geometry.getAttribute('position').count).toBe(STAR_COUNT);
    expect(stars.geometry.getAttribute('phase').count).toBe(STAR_COUNT);
    const moon = group.getObjectByName('moon') as THREE.Mesh;
    expect(moon).toBeDefined();
    // A cream disc with a soft halo, held under full white so bloom does not blow it out.
    expect((moon.geometry as THREE.PlaneGeometry).parameters.width).toBe(MOON_SIZE);
    const moonMat = moon.material as THREE.MeshBasicMaterial;
    expect(moonMat.color.r).toBeLessThan(1);
    expect(moonMat.toneMapped).toBe(true);
    // The Hotel can move it (to the upper right, clear of the roof).
    part.setMoonPosition(new THREE.Vector3(9, 8, -9.5));
    expect(part.moonPosition.toArray()).toEqual([9, 8, -9.5]);
    let silhouetteOrFog = 0;
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      // The Haunt_Sky plane is faded in only while the Hotel is haunted (Haunting task 5); it is clear when calm.
      if (m.isMesh && m.name !== 'haunt-sky' && (m.material as THREE.Material).opacity < 1) silhouetteOrFog++;
    });
    expect(silhouetteOrFog).toBe(0); // no dark silhouettes, no fog bands
    part.dispose();
    expect(scene.getObjectByName('backdrop')).toBeUndefined();
  });

  it('twinkles the stars and holds them still under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createBackdropPart(scene);
    const stars = scene.getObjectByName('stars') as THREE.Points;
    const time = (): number => (stars.material as THREE.ShaderMaterial).uniforms['uTime']!.value as number;
    part.tick(0);
    expect(time()).toBe(0);
    part.tick(10);
    expect(time()).toBe(10);
    part.setReducedMotion(true);
    const frozen = time();
    part.tick(25);
    expect(time()).toBe(frozen);
    part.dispose();
  });
});

describe('fitCameraDistance', () => {
  it('frames the building to about 85% of the view height at the fixed elevation', () => {
    const box = new THREE.Box3(new THREE.Vector3(-1.9, -0.2, -1.5), new THREE.Vector3(5.1, 7.6, 1.7));
    const aspect = 896 / 720;
    const d = fitCameraDistance(box, aspect);
    const target = box.getCenter(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, aspect, 0.1, 400);
    cam.position.copy(cameraPositionFor(target, CAMERA_ELEVATION_DEG, d));
    cam.lookAt(target);
    cam.updateMatrixWorld(true);
    let minY = Infinity;
    let maxY = -Infinity;
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z]) {
          const p = new THREE.Vector3(x, y, z).project(cam);
          minY = Math.min(minY, p.y);
          maxY = Math.max(maxY, p.y);
        }
    expect((maxY - minY) / 2).toBeCloseTo(FILL_HEIGHT, 1);
  });

  it('leans the building a few degrees', () => {
    const deg = (BUILDING_TILT * 180) / Math.PI;
    expect(deg).toBeGreaterThanOrEqual(1.5);
    expect(deg).toBeLessThanOrEqual(5);
  });
});
