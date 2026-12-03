import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createRoomPart, glowIntensity, type RoomPart } from '../../../../../src/ui/hotel/parts/room';
import { createBackdropPart } from '../../../../../src/ui/hotel/parts/backdrop';
import { createFacadePart } from '../../../../../src/ui/hotel/parts/facade';
import { createSignPart } from '../../../../../src/ui/hotel/parts/sign';
import { createRoofPart } from '../../../../../src/ui/hotel/parts/roof';
import { createFakeDocument } from '../fakeCanvas';
import type { RoomSceneState } from '../../../../../src/scene/deriveSceneState';

beforeEach(() => {
  vi.stubGlobal('document', createFakeDocument());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function litRoom(value = 7): RoomSceneState {
  return { roomId: 'r', value, lit: true, seats: 0 } as unknown as RoomSceneState;
}

function makeRoom(): RoomPart {
  return createRoomPart(new THREE.Scene(), 'r', new THREE.Vector3(), { cellName: 'A1' });
}

describe('RoomPart.setHaunted', () => {
  it('forces the lamp out at k = 1 even when the Room holds a positive value', () => {
    const room = makeRoom();
    room.update(litRoom());
    const lampOn = room.lampLevel;
    expect(lampOn).toBeCloseTo(glowIntensity(7), 6);
    room.setHaunted(1, 0);
    expect(room.lampLevel).toBe(0);
    expect(room.hauntedK).toBe(1);
    room.setHaunted(0, 0);
    expect(room.lampLevel).toBeCloseTo(lampOn, 6);
  });

  it('fades the lamp in between and keeps a lit Room dusky when out', () => {
    const room = makeRoom();
    room.update(litRoom());
    room.setHaunted(0.5, 0);
    expect(room.lampLevel).toBeCloseTo(glowIntensity(7) * 0.5, 6);
    room.setHaunted(1, 0);
    const scene = new THREE.Scene();
    const calm = createRoomPart(scene, 'dark', new THREE.Vector3(), { cellName: 'A1' });
    const colour = (r: THREE.Object3D, name: string): number => {
      const m = r.getObjectByName(name) as THREE.Group;
      let c = -1;
      m.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (c < 0 && mesh.isMesh && mesh.material instanceof THREE.MeshToonMaterial) c = mesh.material.color.getHex();
      });
      return c;
    };
    // A fully haunted lit Room shows the same wall colour as an unlit one.
    const hauntedScene = new THREE.Scene();
    const haunted = createRoomPart(hauntedScene, 'h', new THREE.Vector3(), { cellName: 'A1' });
    haunted.update(litRoom());
    haunted.setHaunted(1, 0);
    expect(colour(hauntedScene, 'room:h')).toBe(colour(scene, 'room:dark'));
    calm.dispose();
    haunted.dispose();
  });

  it('keeps the value on the plate and does not change lit state', () => {
    const room = makeRoom();
    room.update(litRoom());
    room.setHaunted(1, 0);
    room.update(litRoom());
    expect(room.lampLevel).toBe(0);
    expect(room.hauntedK).toBe(1);
  });

  it('sets a wall-light flicker level for Loop_Rooms, clamped to 0..1', () => {
    const room = makeRoom();
    room.setHaunted(1, 0.6);
    expect(room.wallLight).toBe(0.6);
    room.setHaunted(1, 5);
    expect(room.wallLight).toBe(1);
    room.setHaunted(1, -1);
    expect(room.wallLight).toBe(0);
  });

  it('a Room with value 0 stays dark at every k', () => {
    const room = makeRoom();
    room.update({ roomId: 'r', value: 0, lit: false, seats: 0 } as unknown as RoomSceneState);
    for (const k of [0, 0.5, 1]) {
      room.setHaunted(k, 0);
      expect(room.lampLevel).toBe(0);
    }
  });

  it('shows the end state at once under reduced motion', () => {
    const room = makeRoom();
    room.setReducedMotion(true);
    room.update(litRoom());
    room.setHaunted(1, 0);
    expect(room.lampLevel).toBe(0);
  });
});

describe('BackdropPart.setHaunt', () => {
  it('fades the Haunt_Sky in, clamps k and shows nothing extra at 0', () => {
    const scene = new THREE.Scene();
    const part = createBackdropPart(scene);
    const sky = scene.getObjectByName('haunt-sky') as THREE.Mesh;
    expect(sky.visible).toBe(false);
    part.setHaunt(0.5);
    expect(sky.visible).toBe(true);
    expect((sky.material as THREE.MeshBasicMaterial).opacity).toBeCloseTo(0.5, 6);
    expect(part.haunt).toBe(0.5);
    part.setHaunt(4);
    expect(part.haunt).toBe(1);
    expect((sky.material as THREE.MeshBasicMaterial).opacity).toBe(1);
    part.setHaunt(Number.NaN);
    expect(part.haunt).toBe(0);
    expect(sky.visible).toBe(false);
    part.dispose();
  });

  it('tints the moon toward red with the haunt', () => {
    const scene = new THREE.Scene();
    const part = createBackdropPart(scene);
    const moon = scene.getObjectByName('moon') as THREE.Mesh;
    const mat = moon.material as THREE.MeshBasicMaterial;
    const calm = mat.color.clone();
    part.setHaunt(1);
    expect(mat.color.g).toBeLessThan(calm.g);
    expect(mat.color.r).toBeGreaterThan(mat.color.b);
    part.dispose();
  });
});

describe('Light_String, lantern and Sign dim with the haunt', () => {
  it('dims the lantern and brings it back', () => {
    const scene = new THREE.Scene();
    const part = createFacadePart(scene, { columns: 2, floors: 2, occupied: new Set() });
    part.setReducedMotion(true);
    const calm = part.lanternIntensity;
    part.setHaunt(1);
    expect(part.lanternIntensity).toBeLessThan(calm * 0.5);
    part.setHaunt(0);
    expect(part.lanternIntensity).toBeCloseTo(calm, 6);
    part.dispose();
  });

  it('dims the Sign but keeps it readable (at least 40%)', () => {
    const scene = new THREE.Scene();
    const part = createSignPart(scene, new THREE.Vector3());
    part.setReducedMotion(true);
    part.setHaunt(1);
    expect(part.brightness).toBeCloseTo(0.4, 6);
    expect(part.brightness).toBeGreaterThanOrEqual(0.4);
    part.setHaunt(0);
    expect(part.brightness).toBe(1);
    part.dispose();
  });

  it('dims the Light_String bulbs', () => {
    const scene = new THREE.Scene();
    const part = createRoofPart(scene, {
      chimneyTop: new THREE.Vector3(2, 8, -0.5),
      eaveLeft: new THREE.Vector3(-3, 6, 1.6),
      eaveRight: new THREE.Vector3(6, 6, 1.6),
      moon: new THREE.Vector3(-7.5, 6, -9.5),
      columns: 3,
    });
    const mesh = scene.getObjectByName('light-string') as THREE.InstancedMesh;
    const sum = (): number => {
      const c = new THREE.Color();
      let total = 0;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getColorAt(i, c);
        total += c.r + c.g + c.b;
      }
      return total;
    };
    const calm = sum();
    part.setHaunt(1);
    expect(part.bulbDim).toBeCloseTo(0.15, 6);
    expect(sum()).toBeLessThan(calm * 0.2);
    part.setHaunt(0);
    expect(sum()).toBeCloseTo(calm, 4);
    part.dispose();
  });
});
