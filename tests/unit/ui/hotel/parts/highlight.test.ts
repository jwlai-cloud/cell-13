import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createRoomPart } from '../../../../../src/ui/hotel/parts/room';
import hotelSource from '../../../../../src/ui/hotel/Hotel.ts?raw';
import { createFakeDocument } from '../fakeCanvas';

beforeEach(() => {
  vi.stubGlobal('document', createFakeDocument());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function frame(scene: THREE.Scene): THREE.Object3D {
  return scene.getObjectByName('slot-highlight')!;
}

describe('Slot highlight (Charm 16.1, 16.2, 16.5)', () => {
  it('is hidden at first and shows a four-bar outline frame when set', () => {
    const scene = new THREE.Scene();
    const room = createRoomPart(scene, 'r', new THREE.Vector3(0, 0, 0), { cellName: 'B2' });
    expect(room.highlighted).toBe(false);
    expect(frame(scene).visible).toBe(false);
    room.setHighlight(true);
    expect(room.highlighted).toBe(true);
    expect(frame(scene).visible).toBe(true);
    expect(frame(scene).children).toHaveLength(4); // a frame shape, not a colour change alone
    room.setHighlight(false);
    expect(frame(scene).visible).toBe(false);
  });

  it('highlights an Empty_Slot too', () => {
    const scene = new THREE.Scene();
    const empty = createRoomPart(scene, 'empty-C3', new THREE.Vector3(0, 0, 0), { cellName: 'C3', empty: true });
    empty.setHighlight(true);
    expect(empty.highlighted).toBe(true);
    expect(frame(scene).visible).toBe(true);
  });

  it('carries the Cell address on its hover plane', () => {
    const scene = new THREE.Scene();
    const room = createRoomPart(scene, 'r', new THREE.Vector3(0, 0, 0), { cellName: 'B2' });
    expect(room.hit.userData['cell']).toBe('B2');
  });

  it('the Hotel moves the frame from the old selected Cell to the new one, for every Slot', () => {
    expect(hotelSource).toContain('slotParts.get(highlightedCell)?.setHighlight(false)');
    expect(hotelSource).toContain('slotParts.get(state.selectedCell)?.setHighlight(true)');
    expect(hotelSource).toContain('slotParts.set(slot.cell, part)');
  });
});
