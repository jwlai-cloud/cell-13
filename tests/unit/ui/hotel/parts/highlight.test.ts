import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createRoomPart } from '../../../../../src/ui/hotel/parts/room';
import hotelSource from '../../../../../src/ui/hotel/Hotel.ts?raw';
import roomSource from '../../../../../src/ui/hotel/parts/room.ts?raw';
import { createFakeDocument } from '../fakeCanvas';

beforeEach(() => {
  vi.stubGlobal('document', createFakeDocument());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const ROOM_STATE = { roomId: 'r', lit: true, value: 5, seats: 0 } as never;

describe('Slot selection is the selected Neon_Outline (Mansion 9.2, 9.3; replaces Charm 16.1 frame)', () => {
  it('has no yellow frame any more', () => {
    const scene = new THREE.Scene();
    createRoomPart(scene, 'r', new THREE.Vector3(0, 0, 0), { cellName: 'B2' });
    expect(scene.getObjectByName('slot-highlight')).toBeUndefined();
    expect(roomSource).not.toContain('0xfff06a');
  });

  it('is off at first, selected when highlighted, and back to off', () => {
    const scene = new THREE.Scene();
    const room = createRoomPart(scene, 'r', new THREE.Vector3(0, 0, 0), { cellName: 'B2' });
    expect(room.highlighted).toBe(false);
    expect(room.neonMode).toBe('off');
    room.setHighlight(true);
    expect(room.highlighted).toBe(true);
    expect(room.neonMode).toBe('selected');
    room.setHighlight(false);
    expect(room.neonMode).toBe('off');
  });

  it('is valued while the Cell holds a value above 0, and selected wins over valued', () => {
    const scene = new THREE.Scene();
    const room = createRoomPart(scene, 'r', new THREE.Vector3(0, 0, 0), { cellName: 'B2' });
    room.update(ROOM_STATE);
    expect(room.neonMode).toBe('valued');
    room.setHighlight(true);
    expect(room.neonMode).toBe('selected');
    room.setHighlight(false);
    room.update({ ...(ROOM_STATE as object), lit: false, value: 0 } as never);
    expect(room.neonMode).toBe('off');
  });

  it('highlights an Empty_Slot too, but an Empty_Slot is never valued', () => {
    const scene = new THREE.Scene();
    const empty = createRoomPart(scene, 'empty-C3', new THREE.Vector3(0, 0, 0), { cellName: 'C3', empty: true });
    empty.setValued(true);
    expect(empty.neonMode).toBe('off');
    empty.setHighlight(true);
    expect(empty.neonMode).toBe('selected');
  });

  it('turns a Loop_Room outline off while haunted unless it is selected (9.5)', () => {
    const scene = new THREE.Scene();
    const room = createRoomPart(scene, 'r', new THREE.Vector3(0, 0, 0), { cellName: 'B2' });
    room.update(ROOM_STATE);
    room.setNeonSuppressed(true);
    expect(room.neonMode).toBe('off');
    room.setHighlight(true);
    expect(room.neonMode).toBe('selected');
    room.setHighlight(false);
    room.setNeonSuppressed(false);
    expect(room.neonMode).toBe('valued');
  });

  it('widens with the Room (9.7)', () => {
    const scene = new THREE.Scene();
    const room = createRoomPart(scene, 'r', new THREE.Vector3(0, 0, 0), { cellName: 'B2' });
    room.setReducedMotion(true);
    const narrow = room.neon.width;
    room.setWidthSlots(3);
    expect(room.neon.width).toBeGreaterThan(narrow * 2);
    expect(room.neon.width).toBeGreaterThan(room.archWidth);
  });

  it('carries the Cell address on its hover plane', () => {
    const scene = new THREE.Scene();
    const room = createRoomPart(scene, 'r', new THREE.Vector3(0, 0, 0), { cellName: 'B2' });
    expect(room.hit.userData['cell']).toBe('B2');
  });

  it('the Hotel moves the selection from the old selected Cell to the new one, for every Slot', () => {
    expect(hotelSource).toContain('slotParts.get(highlightedCell)?.setHighlight(false)');
    expect(hotelSource).toContain('slotParts.get(state.selectedCell)?.setHighlight(true)');
    expect(hotelSource).toContain('slotParts.set(slot.cell, part)');
  });
});
