import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  SLEEPY_OPENNESS,
  createEyesPart,
  sleepyEyeCells,
  type EyesSlot,
} from '../../../../../src/ui/hotel/parts/eyes';
import { EYES_BLINK_MAX_SECONDS, EYES_BLINK_MIN_SECONDS } from '../../../../../src/ui/hotel/haunt';
import { PALETTE } from '../../../../../src/ui/hotel/palette';

const SLOTS: EyesSlot[] = [
  { cell: 'A1', position: new THREE.Vector3(0, 0.5, -1) },
  { cell: 'B1', position: new THREE.Vector3(3, 0.5, -1) },
  { cell: 'C1', position: new THREE.Vector3(6, 0.5, -1) },
];

function colorOf(mesh: THREE.InstancedMesh, i: number): THREE.Color {
  const c = new THREE.Color();
  mesh.getColorAt(i, c);
  return c;
}

function scaleOf(mesh: THREE.InstancedMesh, i: number): THREE.Vector3 {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(i, m);
  return new THREE.Vector3().setFromMatrixScale(m);
}

describe('createEyesPart', () => {
  it('draws one pair of eyes per Slot with one instanced mesh, all off at first', () => {
    const scene = new THREE.Scene();
    const part = createEyesPart(scene, SLOTS);
    expect(part.slotCount).toBe(3);
    expect(part.mesh.isInstancedMesh).toBe(true);
    expect(part.mesh.count).toBe(6);
    for (const s of SLOTS) {
      expect(part.modeOf(s.cell)).toBe('off');
      expect(part.opennessOf(s.cell)).toBe(0);
    }
    part.dispose();
    expect(scene.getObjectByName('eyes')).toBeUndefined();
  });

  it('red mode is open and red; sleepy is half closed and cream; off is nothing', () => {
    const part = createEyesPart(new THREE.Scene(), SLOTS);
    part.setMode('A1', 'red');
    part.setMode('B1', 'sleepy');
    expect(part.opennessOf('A1')).toBe(1);
    expect(part.opennessOf('B1')).toBe(SLEEPY_OPENNESS);
    expect(part.opennessOf('C1')).toBe(0);
    const red = colorOf(part.mesh, 0);
    expect(red.getHex()).toBe(PALETTE.redEyes);
    const cream = colorOf(part.mesh, 2);
    expect(cream.r).toBeGreaterThan(cream.b);
    expect(cream.getHex()).not.toBe(PALETTE.redEyes);
    expect(scaleOf(part.mesh, 4).y).toBeLessThan(0.001);
    expect(scaleOf(part.mesh, 0).y).toBeGreaterThan(0.9);
    expect(scaleOf(part.mesh, 2).y).toBeCloseTo(SLEEPY_OPENNESS, 6);
  });

  it('setAllModes covers every Slot; unknown cells are ignored', () => {
    const part = createEyesPart(new THREE.Scene(), SLOTS);
    part.setAllModes('red');
    for (const s of SLOTS) expect(part.modeOf(s.cell)).toBe('red');
    part.setMode('Z9', 'red');
    expect(part.modeOf('Z9')).toBe('off');
    part.setAllModes('off');
    for (const s of SLOTS) expect(part.modeOf(s.cell)).toBe('off');
  });

  it('schedules the next blink 2 to 5 s away', () => {
    for (const r of [0, 0.5, 0.999]) {
      const part = createEyesPart(new THREE.Scene(), SLOTS, () => r);
      part.setMode('A1', 'red');
      expect(part.blinkIn('A1')).toBeGreaterThanOrEqual(EYES_BLINK_MIN_SECONDS);
      expect(part.blinkIn('A1')).toBeLessThanOrEqual(EYES_BLINK_MAX_SECONDS);
    }
  });

  it('blinks red eyes after the interval, then reopens and picks a new interval', () => {
    const part = createEyesPart(new THREE.Scene(), SLOTS, () => 0); // always 2 s
    part.setMode('A1', 'red');
    part.tick(1.9);
    expect(part.opennessOf('A1')).toBe(1);
    part.tick(0.2);
    expect(part.opennessOf('A1')).toBeLessThan(0.2);
    part.tick(0.2);
    expect(part.opennessOf('A1')).toBe(1);
    expect(part.blinkIn('A1')).toBe(2);
  });

  it('never blinks sleepy eyes', () => {
    const part = createEyesPart(new THREE.Scene(), SLOTS, () => 0);
    part.setMode('A1', 'sleepy');
    for (let i = 0; i < 100; i++) {
      part.tick(0.1);
      expect(part.opennessOf('A1')).toBe(SLEEPY_OPENNESS);
    }
  });

  it('under reduced motion the eyes stay open and steady', () => {
    const part = createEyesPart(new THREE.Scene(), SLOTS, () => 0);
    part.setMode('A1', 'red');
    part.setReducedMotion(true);
    for (let i = 0; i < 100; i++) {
      part.tick(0.1);
      expect(part.opennessOf('A1')).toBe(1);
    }
  });

  it('lookAt turns each Slot toward the point from its own place', () => {
    const part = createEyesPart(new THREE.Scene(), SLOTS);
    part.setAllModes('sleepy');
    const m = new THREE.Matrix4();
    const x = (i: number): number => {
      part.mesh.getMatrixAt(i, m);
      return new THREE.Vector3().setFromMatrixPosition(m).x;
    };
    const rest = [x(0), x(2), x(4)];
    part.lookAt(3, 0.5); // the middle Slot
    expect(x(0)).toBeGreaterThan(rest[0]!); // left Slot looks right
    expect(x(2)).toBeCloseTo(rest[1]!, 6); // the middle Slot looks at itself: no shift
    expect(x(4)).toBeLessThan(rest[2]!); // right Slot looks left
    expect(x(0) - rest[0]!).toBeLessThan(0.1);
  });

  it('turns the pupils a little toward a point', () => {
    const part = createEyesPart(new THREE.Scene(), SLOTS);
    part.setMode('A1', 'sleepy');
    const m = new THREE.Matrix4();
    part.mesh.getMatrixAt(0, m);
    const before = new THREE.Vector3().setFromMatrixPosition(m);
    part.lookToward(10, 0);
    part.mesh.getMatrixAt(0, m);
    const after = new THREE.Vector3().setFromMatrixPosition(m);
    expect(after.x - before.x).toBeGreaterThan(0);
    expect(after.x - before.x).toBeLessThan(0.1);
  });
});

describe('sleepyEyeCells (Haunting 13.4, 13.5)', () => {
  const slots = [
    { cell: 'A1', roomId: 'r1' },
    { cell: 'B1', roomId: 'r2' },
    { cell: 'C1', roomId: 'r3' },
    { cell: 'A2', roomId: null },
  ];
  it('gives Sleepy_Eyes to Empty_Slots and to unlit Rooms with no Guest only', () => {
    const cells = sleepyEyeCells(slots, new Set(['r2']), new Set(['r1']));
    // r1 is unlit but holds a Guest (drowsy Guest eyes), r2 is lit, r3 is unlit and empty, A2 is an Empty_Slot.
    expect([...cells].sort()).toEqual(['A2', 'C1']);
  });
  it('never puts a pair in a Room that has a Guest', () => {
    const cells = sleepyEyeCells(slots, new Set(), new Set(['r1', 'r2', 'r3']));
    expect([...cells]).toEqual(['A2']);
  });
  it('gives none to a lit Room', () => {
    const cells = sleepyEyeCells(slots, new Set(['r1', 'r2', 'r3']), new Set());
    expect([...cells]).toEqual(['A2']);
  });
});
