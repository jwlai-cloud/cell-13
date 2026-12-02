import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  SLOT_HEIGHT,
  SLOT_INNER_HEIGHT,
  SLOT_PITCH_X,
  SLOT_PITCH_Y,
  SLOT_WIDTH,
  allSlots,
  cellToSlot,
  slotToCell,
  slotWorldCenter,
} from '../../../../src/ui/hotel/slots';
import { createAxesPart } from '../../../../src/ui/hotel/parts/axes';
import { roomWorldPosition } from '../../../../src/ui/hotel/parts/room';
import { createFakeDocument, type Painted } from './fakeCanvas';

describe('slots', () => {
  it('maps B2 to column 1, floor 1 and A1 to the ground floor corner', () => {
    expect(cellToSlot('B2')).toEqual({ col: 1, floor: 1 });
    expect(cellToSlot('A1')).toEqual({ col: 0, floor: 0 });
    expect(cellToSlot('F6')).toEqual({ col: 5, floor: 5 });
    expect(slotToCell({ col: 2, floor: 0 })).toBe('C1');
  });

  it('lists 9 Slots for a 3 by 3 Grid and 36 for the 6 by 6 sandbox, ground floor first', () => {
    const three = allSlots({ columns: 3, rows: 3 });
    expect(three).toHaveLength(9);
    expect(three.slice(0, 3).map((s) => s.cell)).toEqual(['A1', 'B1', 'C1']);
    expect(three[8]!.cell).toBe('C3');
    expect(allSlots({ columns: 6, rows: 6 })).toHaveLength(36);
  });

  it('uses a 6 by 5 Slot', () => {
    expect(SLOT_WIDTH).toBe(6);
    expect(SLOT_HEIGHT).toBe(5);
    expect(SLOT_PITCH_X / SLOT_PITCH_Y).toBeCloseTo(6 / 5);
    expect(SLOT_INNER_HEIGHT).toBeLessThan(SLOT_PITCH_Y);
  });

  it('places Slot centres on a regular lattice with floor 0 on the ground', () => {
    const a1 = slotWorldCenter({ col: 0, floor: 0 });
    const c3 = slotWorldCenter({ col: 2, floor: 2 });
    expect(a1.x).toBe(0);
    expect(a1.y).toBeGreaterThan(0);
    expect(c3.x - a1.x).toBeCloseTo(2 * SLOT_PITCH_X);
    expect(c3.y - a1.y).toBeCloseTo(2 * SLOT_PITCH_Y);
    expect(roomWorldPosition(2, 2).equals(c3)).toBe(true);
  });
});

describe('createAxesPart', () => {
  const painted: Painted[] = [];
  beforeEach(() => {
    painted.length = 0;
    vi.stubGlobal('document', createFakeDocument(painted));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('draws column letters and floor numbers with the self-hosted font, and removes them on dispose', () => {
    const scene = new THREE.Scene();
    const part = createAxesPart(scene, { columns: 3, rows: 3 }, SLOT_INNER_HEIGHT / 2);
    expect(part.labels).toEqual(['A', 'B', 'C', '1', '2', '3']);
    expect(painted.map((p) => p.text)).toEqual(['A', 'B', 'C', '1', '2', '3']);
    expect(painted.every((p) => p.font.includes('JetBrains Mono'))).toBe(true);
    const group = scene.getObjectByName('axes')!;
    // Letters sit below the ground; each number sits level with its floor.
    const meshes = group.children as THREE.Mesh[];
    expect(meshes.slice(0, 3).every((m) => m.position.y < 0)).toBe(true);
    expect(meshes[4]!.position.y - meshes[3]!.position.y).toBeCloseTo(SLOT_PITCH_Y);
    part.dispose();
    expect(scene.getObjectByName('axes')).toBeUndefined();
  });
});
