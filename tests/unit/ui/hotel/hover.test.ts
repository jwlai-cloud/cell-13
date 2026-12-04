import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createSlotPointer, DRAG_CLICK_PX, pickSlot, slotAddressFromHits } from '../../../../src/ui/hotel/hover';
import { createRoomPart } from '../../../../src/ui/hotel/parts/room';
import hotelSource from '../../../../src/ui/hotel/Hotel.ts?raw';
import { createFakeDocument } from './fakeCanvas';

beforeEach(() => {
  vi.stubGlobal('document', createFakeDocument());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

// A real camera looking at one Slot front plane, no WebGL needed.
function setup(): { camera: THREE.PerspectiveCamera; scene: THREE.Scene; hits: THREE.Object3D[] } {
  const scene = new THREE.Scene();
  const a = createRoomPart(scene, 'a', new THREE.Vector3(-2, 0, 0), { cellName: 'A1' });
  const b = createRoomPart(scene, 'empty-B1', new THREE.Vector3(2, 0, 0), { cellName: 'B1', empty: true });
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 100);
  camera.position.set(0, 0, 14);
  camera.lookAt(0, 0, 0);
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  return { camera, scene, hits: [a.hit, b.hit] };
}

describe('pickSlot', () => {
  it('returns the Cell address of the Slot under the pointer, for a Room and an Empty_Slot', () => {
    const { camera, hits } = setup();
    // World x = -2 and +2 at the front plane project left and right of centre.
    const left = new THREE.Vector3(-2, 0, 1.3).project(camera);
    const right = new THREE.Vector3(2, 0, 1.3).project(camera);
    expect(pickSlot({ x: left.x, y: left.y }, camera, hits)).toBe('A1');
    expect(pickSlot({ x: right.x, y: right.y }, camera, hits)).toBe('B1');
  });

  it('returns null when nothing is under the pointer', () => {
    const { camera, hits } = setup();
    expect(pickSlot({ x: 0, y: 0.95 }, camera, hits)).toBeNull();
    expect(pickSlot({ x: 0, y: 0 }, camera, [])).toBeNull();
  });

  it('payload is a Cell address, never Cell text', () => {
    const { camera, hits } = setup();
    const left = new THREE.Vector3(-2, 0, 1.3).project(camera);
    const got = pickSlot({ x: left.x, y: left.y }, camera, hits);
    expect(got).toMatch(/^[A-Z][0-9]+$/);
    expect(hotelSource).not.toContain('getCellText');
  });
});

describe('slotAddressFromHits', () => {
  it('ignores objects without a valid Cell address', () => {
    const plain = new THREE.Object3D();
    const odd = new THREE.Object3D();
    odd.userData['cell'] = '=A1 + 5';
    const real = new THREE.Object3D();
    real.userData['cell'] = 'C3';
    expect(slotAddressFromHits([{ object: plain }, { object: odd }])).toBeNull();
    expect(slotAddressFromHits([{ object: plain }, { object: odd }, { object: real }])).toBe('C3');
  });
});

describe('createSlotPointer with only a hover callback', () => {
  function fakeElement() {
    const listeners = new Map<string, (e: unknown) => void>();
    return {
      el: {
        addEventListener: (type: string, fn: (e: unknown) => void) => listeners.set(type, fn),
        removeEventListener: (type: string) => listeners.delete(type),
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 1600, height: 900 }),
      } as unknown as HTMLElement,
      fire: (type: string, e: unknown = {}) => listeners.get(type)?.(e),
      count: () => listeners.size,
    };
  }

  it('calls back once per change, on the next flush, and null when the pointer leaves', () => {
    const { camera, hits } = setup();
    const { el, fire } = fakeElement();
    const calls: Array<string | null> = [];
    const hover = createSlotPointer(el, () => camera, () => hits, { hover: (a) => calls.push(a) });
    const left = new THREE.Vector3(-2, 0, 1.3).project(camera);
    const move = { clientX: ((left.x + 1) / 2) * 1600, clientY: ((1 - left.y) / 2) * 900 };
    fire('pointermove', move);
    expect(calls).toEqual([]); // answered on the animation frame, not on the event
    hover.flush();
    expect(calls).toEqual(['A1']);
    fire('pointermove', move);
    hover.flush();
    expect(calls).toEqual(['A1']); // same Slot, no repeat
    fire('pointerleave');
    hover.flush();
    expect(calls).toEqual(['A1', null]);
  });

  it('removes its listeners on dispose', () => {
    const { camera, hits } = setup();
    const { el, count } = fakeElement();
    const hover = createSlotPointer(el, () => camera, () => hits, { hover: () => undefined });
    // The pointer helper (Mansion task 7) listens for move, leave, down, up and mousedown.
    expect(count()).toBe(5);
    hover.dispose();
    expect(count()).toBe(0);
  });
});

describe('createSlotPointer (Mansion design M)', () => {
  function fakeElement() {
    const listeners = new Map<string, (e: unknown) => void>();
    return {
      el: {
        addEventListener: (type: string, fn: (e: unknown) => void) => listeners.set(type, fn),
        removeEventListener: (type: string) => listeners.delete(type),
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 1600, height: 900 }),
      } as unknown as HTMLElement,
      fire: (type: string, e: unknown = {}) => listeners.get(type)?.(e),
    };
  }
  const at = (camera: THREE.Camera, x: number, dx = 0) => {
    const p = new THREE.Vector3(x, 0, 1.3).project(camera);
    return { clientX: ((p.x + 1) / 2) * 1600 + dx, clientY: ((1 - p.y) / 2) * 900 };
  };

  it('a press and release on the same Slot is a click', () => {
    const { camera, hits } = setup();
    const { el, fire } = fakeElement();
    const clicks: string[] = [];
    const drags: string[] = [];
    createSlotPointer(el, () => camera, () => hits, { click: (c) => clicks.push(c), drag: (a, b) => drags.push(`${a}>${b}`) });
    fire('pointerdown', at(camera, -2));
    fire('pointerup', at(camera, -2, 2));
    expect(clicks).toEqual(['A1']);
    expect(drags).toEqual([]);
  });

  it('a press on one Slot and release on another is a drag', () => {
    const { camera, hits } = setup();
    const { el, fire } = fakeElement();
    const clicks: string[] = [];
    const drags: string[] = [];
    createSlotPointer(el, () => camera, () => hits, { click: (c) => clicks.push(c), drag: (a, b) => drags.push(`${a}>${b}`) });
    fire('pointerdown', at(camera, -2));
    fire('pointerup', at(camera, 2));
    expect(drags).toEqual(['A1>B1']);
    expect(clicks).toEqual([]);
  });

  it(`a move under ${DRAG_CLICK_PX} px is a click; release off every Slot is a click on the press Slot`, () => {
    const { camera, hits } = setup();
    const { el, fire } = fakeElement();
    const clicks: string[] = [];
    createSlotPointer(el, () => camera, () => hits, { click: (c) => clicks.push(c), drag: () => undefined });
    fire('pointerdown', at(camera, -2));
    fire('pointerup', at(camera, -2, DRAG_CLICK_PX - 1));
    fire('pointerdown', at(camera, -2));
    fire('pointerup', { clientX: 800, clientY: 10 });
    expect(clicks).toEqual(['A1', 'A1']);
  });

  it('a press off every Slot does nothing, and mousedown is prevented so focus stays in the Formula_Bar', () => {
    const { camera, hits } = setup();
    const { el, fire } = fakeElement();
    const clicks: string[] = [];
    createSlotPointer(el, () => camera, () => hits, { click: (c) => clicks.push(c) });
    fire('pointerdown', { clientX: 800, clientY: 10 });
    fire('pointerup', at(camera, -2));
    expect(clicks).toEqual([]);
    const prevent = vi.fn();
    fire('mousedown', { preventDefault: prevent });
    expect(prevent).toHaveBeenCalled();
  });

  it('the Hotel offers onSlotClick, onSlotDrag and slotScreenRect', () => {
    expect(hotelSource).toContain('onSlotClick(cb: (cell: string) => void): void {');
    expect(hotelSource).toContain('onSlotDrag(cb: (from: string, to: string) => void): void {');
    expect(hotelSource).toContain('slotScreenRect(cell: string)');
  });
});
