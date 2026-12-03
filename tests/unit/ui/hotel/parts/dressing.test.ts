import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  BED_MAX_WIDTH,
  BOOKSHELF_MAX_HEIGHT,
  ROOM_SET_KINDS,
  SET_FRONT_LIMIT,
  clearsGuest,
  itemFootprint,
  roomSetForSlot,
  roomSetItems,
} from '../../../../../src/ui/hotel/parts/roomSet';
import { createRoomPart, roomWorldPosition, variantForSlot, PLATE_Y, ROOM_HEIGHT } from '../../../../../src/ui/hotel/parts/room';
import { createYardPart, yardLayout } from '../../../../../src/ui/hotel/parts/yard';
import { createLanternsPart } from '../../../../../src/ui/hotel/parts/lanterns';
import { createBranchesPart, branchSegments } from '../../../../../src/ui/hotel/parts/branches';
import { FOG_FRONT_PUFF_COUNT, FOG_MAX_OPACITY_CALM, FOG_MAX_OPACITY_HAUNTED, createFogPart } from '../../../../../src/ui/hotel/parts/fog';
import { createFakeDocument } from '../fakeCanvas';
import { fakeLibrary } from './fakeLibrary';

beforeAll(() => {
  vi.stubGlobal('document', createFakeDocument());
});
afterAll(() => {
  vi.unstubAllGlobals();
});

describe('Room_Set choice (Mansion 7.1, 7.3, 7.7)', () => {
  it('is a pure function of the slot index that uses all four sets', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 36; i++) {
      expect(roomSetForSlot(i)).toBe(roomSetForSlot(i));
      seen.add(roomSetForSlot(i));
    }
    expect([...seen].sort()).toEqual([...ROOM_SET_KINDS].sort());
    // Neighbouring Slots on a floor differ.
    for (let i = 0; i < 5; i++) expect(roomSetForSlot(i)).not.toBe(roomSetForSlot(i + 1));
  });

  it('gives a widening Room the dining set with one chair per Seat', () => {
    expect(roomSetForSlot(7, 3)).toBe('dining');
    const chairs = roomSetItems('dining', 3).filter((i) => i.role === 'chair');
    expect(chairs.map((c) => c.x)).toEqual([-3, 0, 3]);
    expect(variantForSlot(7, 3).set).toBe('dining');
  });

  it('holds the furniture of each set, keeps it clear of the Guest and the door plate, and caps bed and shelf size', () => {
    const roles = (k: (typeof ROOM_SET_KINDS)[number]) => roomSetItems(k).map((i) => i.role);
    expect(roles('bedroom')).toEqual(expect.arrayContaining(['bed', 'lampTable', 'pictureFrame', 'rug']));
    expect(roles('library')).toEqual(expect.arrayContaining(['bookshelf', 'books', 'armchair', 'lampTable']));
    expect(roles('dining')).toEqual(expect.arrayContaining(['tableLong', 'chair', 'candleTriple']));
    expect(roles('parlour')).toEqual(expect.arrayContaining(['couch', 'pictureFrame', 'cabinet']));
    for (const kind of ROOM_SET_KINDS) {
      for (const slots of [1, 3]) {
        for (const it of roomSetItems(kind, slots)) {
          expect(clearsGuest(it, 0), `${kind} ${it.role}`).toBe(true);
          expect(itemFootprint(it).maxZ).toBeLessThan(SET_FRONT_LIMIT);
          if (it.role === 'bed') expect(it.maxWidth).toBeLessThanOrEqual(BED_MAX_WIDTH);
          if (it.role === 'bookshelf') expect(it.height).toBeLessThanOrEqual(BOOKSHELF_MAX_HEIGHT);
        }
      }
    }
    // Widened dining: every chair sits at its Seat, behind the seated Guest.
    for (const it of roomSetItems('dining', 3)) {
      if (it.role === 'chair') expect(clearsGuest(it, it.x)).toBe(true);
    }
  });

  it('stands the side pieces forward and sizes the furniture up (play-test 16, item 4)', () => {
    const find = (k: (typeof ROOM_SET_KINDS)[number], role: string) => roomSetItems(k).filter((i) => i.role === role);
    for (const it of [...find('bedroom', 'lampTable'), ...find('library', 'armchair'), ...find('dining', 'chair'), ...find('parlour', 'cabinet')]) {
      expect(it.z, it.role).toBeGreaterThan(0);
    }
    expect(find('bedroom', 'bed')[0]!.height).toBeGreaterThanOrEqual(0.7);
    expect(find('library', 'bookshelf')[0]!.height).toBeGreaterThanOrEqual(1.7);
    // The candles still stand on the table top.
    const table = find('dining', 'tableLong')[0]!;
    expect(find('dining', 'candleTriple')[0]!.y).toBe(table.height);
  });
});

describe('furnished Rooms (Mansion 6.5, 6.6, 7.2, 7.4, 7.5, 7.6)', () => {
  const bedroomIndex = [...Array(12).keys()].find((i) => variantForSlot(i).set === 'bedroom')!;

  it('places models from the library, fitted to their bounding boxes, with a canopy in code', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1', variant: variantForSlot(bedroomIndex), library: fakeLibrary() });
    expect(part.roomSet).toBe('bedroom');
    expect(part.furniture.every((f) => f.model)).toBe(true);
    const group = scene.getObjectByName('room:r')!;
    group.updateMatrixWorld(true);
    for (const f of part.furniture) {
      const size = new THREE.Box3().setFromObject(f.object).getSize(new THREE.Vector3());
      expect(size.x).toBeLessThanOrEqual(f.item.maxWidth + 1e-6);
      expect(size.y).toBeLessThanOrEqual(f.item.height + 1e-6);
      const box = new THREE.Box3().setFromObject(f.object);
      // Nothing reaches the door plate on the front edge.
      expect(box.max.z - group.position.z).toBeLessThan(SET_FRONT_LIMIT + 0.05);
      if (f.role !== 'pictureFrame') expect(box.min.y - group.position.y).toBeGreaterThanOrEqual(-ROOM_HEIGHT / 2);
    }
    expect(PLATE_Y).toBeLessThan(0);
    expect(group.getObjectByName('canopy')!.children.length).toBeGreaterThanOrEqual(6);
    expect(group.getObjectByName('canopy-drape')).toBeDefined();
    part.dispose();
  });

  it('falls back to the Spec 2 primitive props for a missing furniture role and leaves out roles with no prop', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), {
      cellName: 'A1',
      variant: variantForSlot(bedroomIndex),
      library: fakeLibrary(['bed', 'rug']),
    });
    const bed = part.furniture.find((f) => f.role === 'bed')!;
    expect(bed.model).toBe(false);
    expect(bed.object.name).toBe('prop:bed');
    expect(part.furniture.some((f) => f.role === 'rug')).toBe(false);
    expect(part.furniture.find((f) => f.role === 'lampTable')!.model).toBe(true);
    part.dispose();
  });

  it('dims the models while unlit, glows lamps amber while lit and goes dark while haunted', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1', variant: variantForSlot(bedroomIndex), library: fakeLibrary() });
    const lamp = part.furniture.find((f) => f.role === 'lampTable')!;
    const mat = (lamp.object.getObjectByProperty('type', 'Mesh') as THREE.Mesh).material as THREE.MeshToonMaterial;
    const unlit = mat.color.clone();
    expect(mat.emissiveIntensity).toBe(0);
    part.update({ roomId: 'r', lit: true, value: 5, seats: 0 });
    expect(mat.emissiveIntensity).toBeGreaterThan(0);
    expect(mat.emissive.getHex()).not.toBe(0);
    expect(mat.color.equals(unlit)).toBe(false);
    part.setHaunted(1, 0);
    expect(mat.emissiveIntensity).toBe(0);
    part.dispose();
  });

  it('places again on furnish(library), and one chair per Seat when the dining Room widens', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(1, 1), { cellName: 'B2', variant: variantForSlot(7, 3) });
    expect(part.furniture.every((f) => !f.model)).toBe(true);
    part.furnish(fakeLibrary());
    expect(part.furniture.some((f) => f.model)).toBe(true);
    part.setReducedMotion(true);
    part.setWidthSlots(3);
    const chairs = part.furniture.filter((f) => f.role === 'chair');
    expect(chairs).toHaveLength(3);
    const pos = roomWorldPosition(1, 1);
    chairs.forEach((c, i) => expect(c.object.position.x).toBeCloseTo(part.seatPosition(i).x - pos.x, 6));
    part.dispose();
    expect(scene.children).toHaveLength(0);
  });
});

const YARD_INPUT = () => ({
  columnXs: [0, 3, 6],
  gridLeft: -1.5,
  gridRight: 7.5,
  groundY: -1,
  bayFront: () => 2.2,
  stepX: 1.5,
  stairSteps: Array.from({ length: 12 }, (_, i) => new THREE.Vector3(8.2 + Math.sin(i / 3) * 1.2, i * 0.4, 1 + Math.cos(i / 3))),
  leftX: -3.5,
  rightX: 10,
  rooms: [{ id: 'a', centre: new THREE.Vector3(0, 1.05, 0), halfWidth: 1.3, frontZ: 1.3 }],
});

describe('Yard (Mansion 8.2, 8.3, 8.6, 8.8)', () => {
  it('uses fixed positions: the same layout every time, with fence, gate, trees, graves, crypt and jack-o-lanterns', () => {
    const a = yardLayout(YARD_INPUT());
    const b = yardLayout(YARD_INPUT());
    expect(a.map((s) => [s.role, s.at.toArray()])).toEqual(b.map((s) => [s.role, s.at.toArray()]));
    const count = (r: string) => a.filter((s) => s.role === r).length;
    expect(count('gate')).toBe(1);
    expect(count('fence') + count('fenceBroken')).toBeGreaterThanOrEqual(2);
    expect(count('fenceBroken')).toBeGreaterThanOrEqual(1);
    expect(count('treeDead')).toBeGreaterThanOrEqual(2);
    expect(count('grave') + count('graveAlt')).toBeGreaterThanOrEqual(2);
    expect(count('crypt')).toBe(1);
    expect(count('jackOLantern')).toBeGreaterThanOrEqual(2);
  });

  it('shows skull candles only while haunted, on the stairs and the sills of the Loop_Rooms', () => {
    const scene = new THREE.Scene();
    const yard = createYardPart(scene, yardLayout(YARD_INPUT()), fakeLibrary());
    const skulls = () => yard.items.filter((i) => i.spot.role === 'skullCandle');
    expect(skulls().length).toBeGreaterThanOrEqual(3);
    expect(skulls().every((s) => !s.object.visible)).toBe(true);
    yard.setHaunt(1, []);
    expect(skulls().filter((s) => s.object.visible).every((s) => s.spot.kind === 'stairs')).toBe(true);
    expect(skulls().some((s) => s.object.visible)).toBe(true);
    yard.setHaunt(1, ['a']);
    expect(skulls().find((s) => s.spot.kind === 'sill')!.object.visible).toBe(true);
    yard.setHaunt(0, ['a']);
    expect(skulls().every((s) => !s.object.visible)).toBe(true);
    yard.dispose();
    expect(scene.getObjectByName('yard')).toBeUndefined();
  });

  it('skips a missing role and places nothing without a library', () => {
    const scene = new THREE.Scene();
    const yard = createYardPart(scene, yardLayout(YARD_INPUT()), fakeLibrary(['crypt']));
    expect(yard.items.some((i) => i.spot.role === 'crypt')).toBe(false);
    expect(createYardPart(scene, yardLayout(YARD_INPUT()), null).items).toHaveLength(0);
  });
});

describe('Lanterns (Mansion 8.1)', () => {
  const spots = [
    { at: new THREE.Vector3(-1.7, 7.3, 2), kind: 'hanging' as const },
    { at: new THREE.Vector3(7.7, 7.3, 2), kind: 'hanging' as const },
    { at: new THREE.Vector3(0.75, -1, 3), kind: 'standing' as const },
    { at: new THREE.Vector3(2.05, -1, 3), kind: 'standing' as const },
  ];
  it('hangs Lanterns on brackets, stands two by the steps, owns two lights and dims with the haunt', () => {
    const scene = new THREE.Scene();
    const part = createLanternsPart(scene, spots, fakeLibrary());
    expect(part.lanterns).toHaveLength(4);
    expect(part.brackets).toHaveLength(2);
    expect(part.brackets[0]!.geometry.type).toBe('TubeGeometry');
    expect(part.lights).toHaveLength(2);
    expect(part.lights.every((l) => l.intensity > 0)).toBe(true);
    part.setHaunt(1);
    expect(part.lights.every((l) => l.intensity === 0)).toBe(true);
    part.dispose();
  });
  it('keeps the lights when the Lantern models are missing, so the light count never changes', () => {
    const part = createLanternsPart(new THREE.Scene(), spots, fakeLibrary(['lanternHanging', 'lanternStanding']));
    expect(part.lanterns).toHaveLength(0);
    expect(part.lights).toHaveLength(2);
  });
});

describe('Branch_Frame (Mansion 8.4)', () => {
  it('draws fixed recursive TubeGeometry branches in both top corners as camera children', () => {
    expect(branchSegments()).toEqual(branchSegments());
    expect(branchSegments().length).toBe(15); // depth 3: 1 + 2 + 4 + 8
    const cam = new THREE.PerspectiveCamera(30, 896 / 720, 0.1, 100);
    const part = createBranchesPart(cam);
    expect(part.group.parent).toBe(cam);
    const [left, right] = part.clusters;
    expect(left!.position.x).toBeLessThan(0);
    expect(right!.position.x).toBeGreaterThan(0);
    expect(left!.position.y).toBeGreaterThan(0);
    part.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) expect((o as THREE.Mesh).geometry.type).toBe('TubeGeometry');
    });
    part.dispose();
    expect(cam.children).toHaveLength(0);
  });
});

describe('Ground_Fog front layer (Mansion 8.5)', () => {
  it('adds a low grey-blue layer in front of the Yard, at most 0.3 calm and 0.35 haunted', () => {
    const scene = new THREE.Scene();
    const fog = createFogPart(scene, { minX: -1, maxX: 11, groundY: -1, z: -2.6, front: { z: 5.5, minX: -3, maxX: 13 } });
    const front = fog.group.children.filter((c) => c.name.startsWith('fog-front'));
    expect(front).toHaveLength(FOG_FRONT_PUFF_COUNT);
    for (const p of front) {
      expect(p.position.z).toBeGreaterThan(5);
      expect(p.position.y + p.scale.y / 2).toBeLessThan(-0.6);
      const c = ((p as THREE.Mesh).material as THREE.MeshBasicMaterial).color;
      expect(c.b).toBeGreaterThan(c.r);
    }
    expect(fog.maxOpacity).toBeLessThanOrEqual(FOG_MAX_OPACITY_CALM);
    expect(FOG_MAX_OPACITY_CALM).toBeLessThanOrEqual(0.3);
    fog.setHaunt(1);
    expect(fog.maxOpacity).toBeLessThanOrEqual(FOG_MAX_OPACITY_HAUNTED);
    fog.dispose();
  });
});
