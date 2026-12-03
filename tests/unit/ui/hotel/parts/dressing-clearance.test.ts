// Mansion 8.7: no Yard model, Lantern, Branch_Frame branch or front fog layer covers a Room's Arch_Opening,
// a door plate, an Axis_Label or the Sign at the extreme Drift angles. Every item's world bounding box is
// projected with the live camera of the Hotel (the same frame, building matrix and fitted distance) and its
// screen rectangle must not overlap any protected rectangle. The back fog layer lies behind the building
// walls, so the walls hide it; the fog unit test checks that it stays behind the building.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { BASE_ANGLES, DRIFT, buildingMatrix, fitCameraDistance, placedCamera, type CameraAngles } from '../../../../../src/ui/hotel/camera';
import { createFacadePart, LETTER_Y, type FacadePart } from '../../../../../src/ui/hotel/parts/facade';
import { ARCH_DEPTH, PLATE_HEIGHT, PLATE_WIDTH, PLATE_Y, ROOM_DEPTH, ROOM_WIDTH, archHole } from '../../../../../src/ui/hotel/parts/room';
import { allSlots, slotWorldCenter, SLOT_INNER_HEIGHT, SLOT_PITCH_X } from '../../../../../src/ui/hotel/slots';
import { createAxesPart } from '../../../../../src/ui/hotel/parts/axes';
import { createSignPart } from '../../../../../src/ui/hotel/parts/sign';
import { createYardPart, yardLayout } from '../../../../../src/ui/hotel/parts/yard';
import { createLanternsPart } from '../../../../../src/ui/hotel/parts/lanterns';
import { createFogPart } from '../../../../../src/ui/hotel/parts/fog';
import { createBranchesPart } from '../../../../../src/ui/hotel/parts/branches';
import { PLINTH_HEIGHT } from '../../../../../src/ui/hotel/parts/shell/layout';
import { FOG_FRONT_OFFSET } from '../../../../../src/ui/hotel/Hotel';
import { createFakeDocument } from '../fakeCanvas';
import { fakeLibrary } from './fakeLibrary';

const PANEL_W = 896;
const PANEL_H = 720;
const ASPECT = PANEL_W / PANEL_H;

type Rect = { minX: number; maxX: number; minY: number; maxY: number; name: string };

const EXTREMES: CameraAngles[] = [
  { azimuthDeg: BASE_ANGLES.azimuthDeg - DRIFT.azimuthDeg, elevationDeg: BASE_ANGLES.elevationDeg - DRIFT.elevationDeg },
  { azimuthDeg: BASE_ANGLES.azimuthDeg - DRIFT.azimuthDeg, elevationDeg: BASE_ANGLES.elevationDeg + DRIFT.elevationDeg },
  { azimuthDeg: BASE_ANGLES.azimuthDeg + DRIFT.azimuthDeg, elevationDeg: BASE_ANGLES.elevationDeg - DRIFT.elevationDeg },
  { azimuthDeg: BASE_ANGLES.azimuthDeg + DRIFT.azimuthDeg, elevationDeg: BASE_ANGLES.elevationDeg + DRIFT.elevationDeg },
];

function rectOf(box: THREE.Box3, cam: THREE.Camera, name: string): Rect {
  const r: Rect = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, name };
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) {
        const p = new THREE.Vector3(x, y, z).project(cam);
        r.minX = Math.min(r.minX, p.x);
        r.maxX = Math.max(r.maxX, p.x);
        r.minY = Math.min(r.minY, p.y);
        r.maxY = Math.max(r.maxY, p.y);
      }
    }
  }
  return r;
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.minX < b.maxX - 1e-4 && a.maxX > b.minX + 1e-4 && a.minY < b.maxY - 1e-4 && a.maxY > b.minY + 1e-4;

function meshBoxes(root: THREE.Object3D): THREE.Box3[] {
  root.updateMatrixWorld(true);
  const out: THREE.Box3[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.visible) out.push(new THREE.Box3().setFromObject(m));
  });
  return out;
}

beforeAll(() => {
  vi.stubGlobal('document', createFakeDocument());
});
afterAll(() => {
  vi.unstubAllGlobals();
});

function scenario(columns: number, floors: number) {
  const scene = new THREE.Scene();
  const building = new THREE.Group();
  scene.add(building);
  const occupied = new Set<string>();
  const slots = allSlots({ columns, rows: floors });
  for (const s of slots) occupied.add(`${s.col},${s.floor}`);
  const facade: FacadePart = createFacadePart(building, { columns, floors, occupied });
  const local = facade.frameBox.clone();
  const matrix = buildingMatrix((local.min.x + local.max.x) / 2, floors);
  building.matrixAutoUpdate = false;
  building.matrix.copy(matrix);
  const box = local.clone().applyMatrix4(matrix);
  const distance = fitCameraDistance(box, ASPECT);
  const axes = createAxesPart(building, { columns, rows: floors }, SLOT_INNER_HEIGHT / 2, {
    letterY: LETTER_Y,
    letterZ: (x) => facade.plinthFront(x) + 0.04,
    numberZ: Math.max(facade.bayFront(0, -SLOT_PITCH_X / 2), facade.bayFront(1, -SLOT_PITCH_X / 2)) + 0.12,
  });
  const sign = createSignPart(building, facade.signPosition);
  const library = fakeLibrary();
  const rooms = slots.map((s) => ({ id: s.cell, centre: slotWorldCenter(s), halfWidth: SLOT_PITCH_X / 2 - 0.2, frontZ: ROOM_DEPTH / 2 }));
  const yard = createYardPart(
    building,
    yardLayout({
      columnXs: Array.from({ length: columns }, (_, c) => slotWorldCenter({ col: c, floor: 0 }).x),
      gridLeft: facade.layout.gridLeft,
      gridRight: facade.layout.gridRight,
      groundY: -PLINTH_HEIGHT,
      bayFront: (x) => facade.bayFront(0, x),
      stepX: facade.layout.gridLeft + SLOT_PITCH_X,
      stairSteps: facade.stairSteps,
      leftX: facade.bounds.min.x,
      rightX: facade.bounds.max.x,
      rooms,
    }),
    library,
  );
  // Haunted, with every Room a Loop_Room: every skull candle shows.
  yard.setHaunt(1, rooms.map((r) => r.id));
  const lanterns = createLanternsPart(building, facade.lanternSpots.slice(1), library);
  const sky = facade.bounds;
  const fog = createFogPart(building, {
    minX: sky.min.x,
    maxX: sky.max.x,
    groundY: -PLINTH_HEIGHT,
    z: -2.6,
    front: { z: facade.bayFront(0, facade.layout.centreX) + FOG_FRONT_OFFSET, minX: sky.min.x - 2, maxX: sky.max.x + 2 },
  });
  building.updateMatrixWorld(true);

  const protectedBoxes: Array<{ box: THREE.Box3; name: string }> = [];
  const hole = archHole(ROOM_WIDTH);
  const front = ROOM_DEPTH / 2 + ARCH_DEPTH;
  for (const s of slots) {
    const c = slotWorldCenter(s);
    protectedBoxes.push({
      name: `arch ${s.cell}`,
      box: new THREE.Box3(new THREE.Vector3(c.x - hole.width / 2, c.y + hole.bottom, front), new THREE.Vector3(c.x + hole.width / 2, c.y + hole.top, front)).applyMatrix4(matrix),
    });
    protectedBoxes.push({
      name: `plate ${s.cell}`,
      box: new THREE.Box3(
        new THREE.Vector3(c.x - PLATE_WIDTH / 2 - 0.04, c.y + PLATE_Y - PLATE_HEIGHT / 2 - 0.03, front),
        new THREE.Vector3(c.x + PLATE_WIDTH / 2 + 0.04, c.y + PLATE_Y + PLATE_HEIGHT / 2 + 0.03, front + 0.1),
      ).applyMatrix4(matrix),
    });
  }
  for (const b of meshBoxes(building.getObjectByName('axes')!)) protectedBoxes.push({ name: 'axis label', box: b });
  const signRoot = building.getObjectByName('sign');
  if (signRoot) for (const b of meshBoxes(signRoot)) protectedBoxes.push({ name: 'sign', box: b });

  const dressing: Array<{ box: THREE.Box3; name: string }> = [];
  for (const item of yard.items) for (const b of meshBoxes(item.object)) dressing.push({ box: b, name: `yard ${item.spot.role}` });
  for (const l of lanterns.lanterns) for (const b of meshBoxes(l)) dressing.push({ box: b, name: 'lantern' });
  for (const arm of lanterns.brackets) dressing.push({ box: new THREE.Box3().setFromObject(arm), name: 'bracket' });
  fog.group.updateMatrixWorld(true);
  for (const puff of fog.group.children.filter((c) => c.name.startsWith('fog-front'))) {
    dressing.push({ box: new THREE.Box3().setFromObject(puff), name: puff.name });
  }
  return { distance, box, protectedBoxes, dressing, yard, lanterns, fog, sign, axes };
}

describe('Yard, Lanterns, branches and fog keep clear of the Rooms and labels (Mansion 8.7)', () => {
  for (const [columns, floors] of [
    [3, 3],
    [6, 6],
  ] as const) {
    it(`covers no Arch_Opening, door plate, Axis_Label or Sign at any extreme Drift angle (${columns} by ${floors})`, () => {
      const s = scenario(columns, floors);
      expect(s.dressing.length).toBeGreaterThan(10);
      expect(s.protectedBoxes.some((p) => p.name === 'axis label')).toBe(true);
      expect(s.protectedBoxes.some((p) => p.name === 'sign')).toBe(true);
      const covered = new Set<string>();
      for (const angles of EXTREMES) {
        const cam = placedCamera(s.box, ASPECT, angles, s.distance);
        const branches = createBranchesPart(cam);
        cam.updateMatrixWorld(true);
        const items = [...s.dressing];
        for (const b of meshBoxes(branches.group)) items.push({ box: b, name: 'branch' });
        const shielded = s.protectedBoxes.map((p) => rectOf(p.box, cam, p.name));
        for (const item of items) {
          const r = rectOf(item.box, cam, item.name);
          for (const p of shielded) {
            if (overlaps(r, p)) covered.add(`${item.name} covers ${p.name}`);
          }
        }
        branches.dispose();
      }
      expect([...covered]).toEqual([]);
    });
  }
});
