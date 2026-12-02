import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  cameraPositionFor,
  fitCameraDistance,
  slotPixelWidth,
  FILL_HEIGHT,
  FILL_WIDTH_MAX,
} from '../../../../src/ui/hotel/Hotel';
import { CAMERA_ELEVATION_DEG, CAMERA_FOV_DEG } from '../../../../src/ui/hotel/palette';
import { createFacadePart } from '../../../../src/ui/hotel/parts/facade';
import { allSlots, SLOT_PITCH_X } from '../../../../src/ui/hotel/slots';
import hotelSource from '../../../../src/ui/hotel/Hotel.ts?raw';
import { createFakeDocument } from './fakeCanvas';

const PANEL_W = 896;
const PANEL_H = 720;
const ASPECT = PANEL_W / PANEL_H;

beforeEach(() => {
  vi.stubGlobal('document', createFakeDocument());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function boundsFor(columns: number, floors: number): THREE.Box3 {
  const scene = new THREE.Scene();
  const occupied = new Set<string>();
  for (const s of allSlots({ columns, rows: floors })) occupied.add(`${s.col},${s.floor}`);
  const part = createFacadePart(scene, { columns, floors, occupied });
  const box = part.bounds.clone();
  part.dispose();
  return box;
}

/** Largest of the height and width shares of the panel taken by the building at the fitted distance. */
function shares(box: THREE.Box3): { h: number; w: number } {
  const target = box.getCenter(new THREE.Vector3());
  const d = fitCameraDistance(box, ASPECT);
  const cam = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, ASPECT, 0.1, 400);
  cam.position.copy(cameraPositionFor(target, CAMERA_ELEVATION_DEG, d));
  cam.lookAt(target);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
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
  return { h: (maxY - minY) / 2, w: (maxX - minX) / 2 };
}

describe('fixed front-on camera and 85% fit (Charm 8.1 to 8.6)', () => {
  it('uses elevation 8 degrees, fill height 0.85 and width cap 0.9', () => {
    expect(CAMERA_ELEVATION_DEG).toBe(8);
    expect(FILL_HEIGHT).toBe(0.85);
    expect(FILL_WIDTH_MAX).toBe(0.9);
  });

  it('has no Player camera control in the Hotel source', () => {
    expect(hotelSource).not.toContain('OrbitControls');
    expect(hotelSource).not.toContain('addEventListener');
  });

  for (const [name, n] of [['3 by 3', 3], ['6 by 6', 6]] as const) {
    it(`fills 80% to 90% of the panel for a ${name} Grid`, () => {
      const s = shares(boundsFor(n, n));
      const larger = Math.max(s.h, s.w);
      expect(larger).toBeGreaterThanOrEqual(0.8);
      expect(larger).toBeLessThanOrEqual(0.9 + 1e-6);
    });
  }

  it('projects a Slot at least 140 px wide for a 3 by 3 Grid on the 896 by 720 panel', () => {
    const px = slotPixelWidth(boundsFor(3, 3), ASPECT, PANEL_W, SLOT_PITCH_X);
    expect(px).toBeGreaterThanOrEqual(140);
  });

  it('projects a Slot at least 100 px wide for a 6 by 6 Grid on the 896 by 720 panel', () => {
    const px = slotPixelWidth(boundsFor(6, 6), ASPECT, PANEL_W, SLOT_PITCH_X);
    expect(px).toBeGreaterThanOrEqual(100);
  });
});
