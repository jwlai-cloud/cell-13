import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  BASE_ANGLES,
  BUILDING_TILT,
  DRIFT,
  FILL_HEIGHT,
  FILL_WIDTH_MAX,
  buildingMatrix,
  buildingTilt,
  cameraPositionFor,
  driftAngles,
  extremeAngles,
  fitCameraDistance,
  placedCamera,
  slotPixelWidth,
} from '../../../../src/ui/hotel/camera';
import { PLINTH_HEIGHT } from '../../../../src/ui/hotel/parts/shell/layout';
import { createFacadePart, LETTER_Y } from '../../../../src/ui/hotel/parts/facade';
import { BADGE } from '../../../../src/ui/hotel/parts/axes';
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

/** The world frame box the Hotel fits, built exactly as Hotel.fitCamera does. */
export function worldFrameBox(columns: number, floors: number): { box: THREE.Box3; centreX: number } {
  const scene = new THREE.Scene();
  const occupied = new Set<string>();
  for (const s of allSlots({ columns, rows: floors })) occupied.add(`${s.col},${s.floor}`);
  const part = createFacadePart(scene, { columns, floors, occupied });
  const frame = part.frameBox.clone();
  part.dispose();
  const centreX = (frame.min.x + frame.max.x) / 2;
  return { box: frame.applyMatrix4(buildingMatrix(centreX, floors)), centreX };
}

describe('camera angles (Mansion 4.5, 4.6)', () => {
  it('looks from 10 degrees to the side and 5 degrees below, inside the 6-14 and 3-8 degree bands', () => {
    expect(BASE_ANGLES).toEqual({ azimuthDeg: 10, elevationDeg: -5 });
    for (const a of extremeAngles()) {
      expect(a.azimuthDeg).toBeGreaterThanOrEqual(6);
      expect(a.azimuthDeg).toBeLessThanOrEqual(14);
      expect(-a.elevationDeg).toBeGreaterThanOrEqual(3);
      expect(-a.elevationDeg).toBeLessThanOrEqual(8);
    }
  });

  it('places the camera below and to the right of the target, at the given distance', () => {
    const target = new THREE.Vector3(3, 5, 0);
    const pos = cameraPositionFor(target, BASE_ANGLES, 40);
    const d = pos.clone().sub(target);
    expect(d.length()).toBeCloseTo(40, 6);
    expect((Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180) / Math.PI).toBeCloseTo(-5, 6);
    expect((Math.atan2(d.x, d.z) * 180) / Math.PI).toBeCloseTo(10, 6);
    expect(pos.y).toBeLessThan(target.y);
    expect(pos.x).toBeGreaterThan(target.x);
  });

  it('keeps the Spec 2 overload: a number is an elevation, front-on', () => {
    const target = new THREE.Vector3(2, 2, 0);
    const pos = cameraPositionFor(target, 8, 14);
    const d = pos.clone().sub(target);
    expect(d.x).toBeCloseTo(0, 9);
    expect((Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180) / Math.PI).toBeCloseTo(8, 6);
  });

  it('drifts at most 2 by 1 degrees round the base, one lap every 24 s, smoothly', () => {
    expect(DRIFT).toEqual({ azimuthDeg: 2, elevationDeg: 1, periodSeconds: 24 });
    let prev = driftAngles(0);
    for (let t = 0; t <= 48; t += 0.05) {
      const a = driftAngles(t);
      expect(Math.abs(a.azimuthDeg - BASE_ANGLES.azimuthDeg)).toBeLessThanOrEqual(2 + 1e-9);
      expect(Math.abs(a.elevationDeg - BASE_ANGLES.elevationDeg)).toBeLessThanOrEqual(1 + 1e-9);
      // At most a hundredth of a degree per 50 ms: no jumps.
      expect(Math.abs(a.azimuthDeg - prev.azimuthDeg)).toBeLessThan(0.03);
      expect(Math.abs(a.elevationDeg - prev.elevationDeg)).toBeLessThan(0.03);
      prev = a;
    }
    const a0 = driftAngles(3);
    const a1 = driftAngles(3 + 24);
    expect(a1.azimuthDeg).toBeCloseTo(a0.azimuthDeg, 9);
    expect(a1.elevationDeg).toBeCloseTo(a0.elevationDeg, 9);
    expect(driftAngles(Number.NaN)).toEqual(driftAngles(0));
  });
});

describe('framing the Mansion (Mansion 4.7, 4.8)', () => {
  it('uses the fill limits of the design', () => {
    expect(FILL_HEIGHT).toBeLessThanOrEqual(0.96);
    expect(FILL_WIDTH_MAX).toBeLessThanOrEqual(0.98);
  });

  for (const [name, n] of [['3 by 3', 3], ['6 by 6', 6]] as const) {
    it(`fits the ${name} frame box inside the panel at every extreme Drift angle`, () => {
      const { box } = worldFrameBox(n, n);
      const d = fitCameraDistance(box, ASPECT);
      for (const a of extremeAngles()) {
        const cam = placedCamera(box, ASPECT, a, d);
        for (const x of [box.min.x, box.max.x])
          for (const y of [box.min.y, box.max.y])
            for (const z of [box.min.z, box.max.z]) {
              const p = new THREE.Vector3(x, y, z).project(cam);
              expect(Math.abs(p.x)).toBeLessThanOrEqual(1);
              expect(Math.abs(p.y)).toBeLessThanOrEqual(1);
            }
      }
    });
  }

  it('fills most of the panel with a 3 by 3 Mansion (no tiny house in a big sky)', () => {
    const { box } = worldFrameBox(3, 3);
    const d = fitCameraDistance(box, ASPECT, BASE_ANGLES);
    const cam = placedCamera(box, ASPECT, BASE_ANGLES, d);
    let minY = Infinity;
    let maxY = -Infinity;
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z]) {
          const p = new THREE.Vector3(x, y, z).project(cam);
          minY = Math.min(minY, p.y);
          maxY = Math.max(maxY, p.y);
        }
    expect((maxY - minY) / 2).toBeGreaterThan(0.85);
  });

  it('frames the room grid, the Mansard and the central Dormer', () => {
    const scene = new THREE.Scene();
    const part = createFacadePart(scene, { columns: 3, floors: 3, occupied: new Set() });
    const f = part.frameBox;
    expect(f.min.x).toBeLessThanOrEqual(part.layout.gridLeft);
    expect(f.max.x).toBeGreaterThanOrEqual(part.layout.gridRight);
    expect(f.min.y).toBeLessThanOrEqual(LETTER_Y - BADGE / 2); // the column letters on the plinth
    expect(f.max.y).toBeGreaterThanOrEqual(part.layout.mansard.baseY + part.layout.mansard.height);
    const central = part.layout.dormers.find((d) => d.central)!;
    expect(f.max.y).toBeGreaterThanOrEqual(central.y + central.height);
    part.dispose();
  });

  it('keeps every column letter and floor number on screen at every extreme Drift angle', () => {
    for (const n of [3, 6]) {
      const scene = new THREE.Scene();
      const part = createFacadePart(scene, { columns: n, floors: n, occupied: new Set() });
      const local = part.frameBox.clone();
      const centreX = (local.min.x + local.max.x) / 2;
      const m = buildingMatrix(centreX, n);
      const box = local.applyMatrix4(m);
      const d = fitCameraDistance(box, ASPECT);
      const points: THREE.Vector3[] = [];
      for (let c = 0; c < n; c++) {
        const x = c * SLOT_PITCH_X;
        for (const dx of [-BADGE / 2, BADGE / 2])
          for (const dy of [-BADGE / 2, BADGE / 2]) points.push(new THREE.Vector3(x + dx, LETTER_Y + dy, part.plinthFront(x) + 0.04));
      }
      for (let f = 0; f < n; f++) {
        for (const dy of [-BADGE / 2, BADGE / 2]) points.push(new THREE.Vector3(-SLOT_PITCH_X / 2 - BADGE / 2, f * 2.5 + 1.05 + dy, 1.7));
      }
      for (const a of extremeAngles()) {
        const cam = placedCamera(box, ASPECT, a, d);
        for (const p of points) {
          const q = p.clone().applyMatrix4(m).project(cam);
          expect(Math.abs(q.x)).toBeLessThanOrEqual(1);
          expect(Math.abs(q.y)).toBeLessThanOrEqual(1);
        }
      }
      part.dispose();
    }
  });

  it('measures a Slot at least 140 px wide for 3 by 3 and 100 px for 6 by 6 at the base angles', () => {
    expect(slotPixelWidth(worldFrameBox(3, 3).box, ASPECT, PANEL_W, SLOT_PITCH_X)).toBeGreaterThanOrEqual(140);
    expect(slotPixelWidth(worldFrameBox(6, 6).box, ASPECT, PANEL_W, SLOT_PITCH_X)).toBeGreaterThanOrEqual(100);
  });
});

describe('building matrix', () => {
  it('raises the building on its plinth and leans it about the pivot', () => {
    const m = buildingMatrix(3);
    const pivot = new THREE.Vector3(3, 0, 0).applyMatrix4(m);
    // The pivot point itself only moves up by the plinth (rotated a little).
    expect(pivot.y).toBeCloseTo(PLINTH_HEIGHT * Math.cos(BUILDING_TILT), 6);
    const up = new THREE.Vector3(3, 10, 0).applyMatrix4(m);
    expect(up.x).toBeLessThan(3); // a positive tilt leans the top to the left
  });

  it('is the same composition the Hotel builds from its pivot and building groups', () => {
    expect(hotelSource).toContain('pivot.rotation.z = buildingTilt(floors)');
    expect(hotelSource).toContain('building.position.set(-buildingCentreX, PLINTH_HEIGHT, 0)');
    expect(hotelSource).toContain('pivot.position.set(buildingCentreX, 0, 0)');
    expect(hotelSource).toContain('applyMatrix4(buildingMatrix(buildingCentreX, buildingFloors))');
  });

  it('leans a tall Sandbox less than a 3 by 3 Level', () => {
    expect(buildingTilt(3)).toBe(BUILDING_TILT);
    expect(buildingTilt(6)).toBeLessThan(BUILDING_TILT);
    expect(buildingTilt(1)).toBe(BUILDING_TILT);
  });
});

describe('the Hotel camera at run time (Mansion 4.6, 4.9)', () => {
  it('drifts only without reduced motion, and puts the Storm shake on top', () => {
    expect(hotelSource).toContain('placeCamera(reducedMotion ? BASE_ANGLES : driftAngles(now), lift)');
    expect(hotelSource).toContain('cameraBase.x + (shake?.x ?? 0)');
  });

  it('updates the live camera before hover is answered, so the pointer maps to the right Slot', () => {
    const live = hotelSource.indexOf('camera.updateMatrixWorld(true);\n    shadow?.tick(dt)');
    const flush = hotelSource.indexOf('slotHover?.flush()');
    expect(live).toBeGreaterThan(0);
    expect(flush).toBeGreaterThan(live);
  });

  it('has no Player camera control', () => {
    expect(hotelSource).not.toContain('OrbitControls');
    expect(hotelSource).not.toContain('addEventListener');
  });
});
