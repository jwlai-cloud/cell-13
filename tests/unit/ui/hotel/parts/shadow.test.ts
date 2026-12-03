import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createShadowPart, MAX_PANEL_SHARE, TIP_SECONDS } from '../../../../../src/ui/hotel/parts/shadow';
import { FIGURE_SECONDS } from '../../../../../src/ui/hotel/haunt';
import { PALETTE } from '../../../../../src/ui/hotel/palette';
import { CAMERA_FOV_DEG } from '../../../../../src/ui/hotel/palette';
import { BASE_ANGLES, cameraPositionFor, fitCameraDistance } from '../../../../../src/ui/hotel/camera';

// A 3 by 3 Mansion frame box (Mansion task 2: the camera frames the room grid, the Mansard and the central
// Dormer, and the Hotel sizes the figure from the same box).
const HOTEL = new THREE.Box3(new THREE.Vector3(-1.95, -0.82, -0.4), new THREE.Vector3(7.8, 10.35, 1.5));
const HEIGHT = (HOTEL.max.y - HOTEL.min.y) * 1.05;

function make() {
  const parent = new THREE.Group();
  const base = new THREE.Vector3(3.5, HOTEL.min.y + (HOTEL.max.y - HOTEL.min.y) * 0.1, -5);
  const part = createShadowPart(parent, { base, height: HEIGHT });
  return { parent, part, base };
}

function run(part: ReturnType<typeof createShadowPart>, seconds: number): void {
  for (let t = 0; t < seconds; t += 1 / 60) part.tick(1 / 60);
}

describe('Shadow_Figure shape', () => {
  it('has a tall hat, a long body and two white eyes, all from primitives', () => {
    const { part } = make();
    const meshes: THREE.Mesh[] = [];
    part.object.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes.push(o);
    });
    const white = meshes.filter((m) => (m.material as THREE.MeshBasicMaterial).color.getHex() === PALETTE.shadowEyes);
    expect(white).toHaveLength(2);
    // Robe, head, two eyes, brim and crown.
    expect(meshes.length).toBeGreaterThanOrEqual(6);
  });

  it('stands taller than the Hotel (its top clears the Hotel top)', () => {
    const { part, base } = make();
    part.rise();
    run(part, FIGURE_SECONDS + 0.1);
    const box = new THREE.Box3().setFromObject(part.object);
    expect(box.max.y).toBeGreaterThan(HOTEL.max.y);
    expect(box.max.y - base.y).toBeGreaterThan(HOTEL.max.y - HOTEL.min.y);
    expect(part.size.height).toBeGreaterThan(HOTEL.max.y - HOTEL.min.y);
  });

  it('covers at most 40% of the panel at the fitted camera', () => {
    const { part } = make();
    part.rise();
    run(part, FIGURE_SECONDS + 0.1);
    for (const aspect of [896 / 720, 16 / 9, 1]) {
      const d = fitCameraDistance(HOTEL, aspect);
      const target = HOTEL.getCenter(new THREE.Vector3());
      const cam = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, aspect, 0.1, 400);
      cam.position.copy(cameraPositionFor(target, BASE_ANGLES, d));
      cam.lookAt(target);
      cam.updateMatrixWorld(true);
      cam.updateProjectionMatrix();
      part.object.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(part.object);
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const x of [box.min.x, box.max.x])
        for (const y of [box.min.y, box.max.y])
          for (const z of [box.min.z, box.max.z]) {
            const p = new THREE.Vector3(x, y, z).project(cam);
            minX = Math.min(minX, p.x);
            maxX = Math.max(maxX, p.x);
            minY = Math.min(minY, p.y);
            maxY = Math.max(maxY, p.y);
          }
      // Normalised device coordinates cover a 2 by 2 square, so the panel area is 4.
      const share = ((maxX - minX) * (maxY - minY)) / 4;
      expect(share).toBeLessThanOrEqual(MAX_PANEL_SHARE);
    }
  });
});

describe('Shadow_Figure rise and sink', () => {
  it('starts hidden and down', () => {
    const { part } = make();
    expect(part.amount).toBe(0);
    expect(part.visible).toBe(false);
  });

  it('rises over 1 s to fully up, then sinks back to hidden', () => {
    const { part } = make();
    part.rise();
    run(part, FIGURE_SECONDS / 2);
    expect(part.amount).toBeGreaterThan(0.2);
    expect(part.amount).toBeLessThan(0.8);
    expect(part.visible).toBe(true);
    run(part, FIGURE_SECONDS);
    expect(part.amount).toBe(1);
    part.sink();
    run(part, FIGURE_SECONDS + 0.1);
    expect(part.amount).toBe(0);
    expect(part.visible).toBe(false);
  });

  it('under reduced motion shows the end state at once', () => {
    const { part } = make();
    part.setReducedMotion(true);
    part.rise();
    expect(part.amount).toBe(1);
    expect(part.visible).toBe(true);
    part.sink();
    expect(part.amount).toBe(0);
    expect(part.visible).toBe(false);
  });

  it('switching reduced motion on mid-rise jumps to the target', () => {
    const { part } = make();
    part.rise();
    run(part, 0.3);
    part.setReducedMotion(true);
    expect(part.amount).toBe(1);
  });
});

describe('Shadow_Figure hat tip', () => {
  it('lifts the hat once over a second and comes back to rest', () => {
    const { part } = make();
    part.rise();
    run(part, FIGURE_SECONDS + 0.1);
    expect(part.hatAngle).toBe(0);
    part.tipHat();
    let peak = 0;
    for (let t = 0; t < TIP_SECONDS + 0.2; t += 1 / 60) {
      part.tick(1 / 60);
      peak = Math.max(peak, Math.abs(part.hatAngle));
    }
    expect(peak).toBeGreaterThan(0.3);
    expect(part.hatAngle).toBe(0);
    expect(part.tipSeconds).toBe(1);
  });

  it('does nothing while hidden or under reduced motion', () => {
    const hidden = make().part;
    hidden.tipHat();
    run(hidden, 0.5);
    expect(hidden.hatAngle).toBe(0);
    const calm = make().part;
    calm.setReducedMotion(true);
    calm.rise();
    calm.tipHat();
    run(calm, 0.5);
    expect(calm.hatAngle).toBe(0);
  });
});

describe('Shadow_Figure dispose', () => {
  it('removes its group from the parent', () => {
    const { parent, part } = make();
    expect(parent.getObjectByName('shadow-figure')).toBeDefined();
    part.dispose();
    expect(parent.getObjectByName('shadow-figure')).toBeUndefined();
  });
});
