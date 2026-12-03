import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  arrowU,
  createLoopRingPart,
  loopRingCurve,
  RING_ARROWS,
  RING_FADE_SECONDS,
  RING_LAP_SECONDS,
  RING_SINGLE_RADIUS,
} from '../../../../../src/ui/hotel/parts/loopRing';
import { roomWorldPosition, PLATE_HEIGHT, PLATE_WIDTH, PLATE_Y, ARCH_DEPTH } from '../../../../../src/ui/hotel/parts/room';
import { LOOP_RING_Z } from '../../../../../src/ui/hotel/parts/loopRing';
import { ROOM_FRONT_Z } from '../../../../../src/ui/hotel/parts/shell/layout';

const LOOP = [roomWorldPosition(0, 1), roomWorldPosition(1, 1), roomWorldPosition(2, 1)];
const Z = 1.425;

describe('loopRingCurve (Mansion 11.1, 11.4)', () => {
  it('is closed and passes in front of each Loop_Room', () => {
    const c = loopRingCurve(LOOP, Z);
    expect(c.closed).toBe(true);
    expect(c.getPoint(0).distanceTo(c.getPoint(1))).toBeLessThan(1e-6);
    const pts = Array.from({ length: 200 }, (_, i) => c.getPoint(i / 200));
    for (const room of LOOP) {
      // Some point of the ring is right in front of the Room (same x, within the room height).
      expect(pts.some((p) => Math.abs(p.x - room.x) < 0.2 && Math.abs(p.y - room.y) < 1)).toBe(true);
    }
    for (const p of pts) expect(p.z).toBe(Z);
  });

  it('passes the Loop_Rooms in cycle order', () => {
    const order = (rooms: THREE.Vector3[]): number[] => {
      const c = loopRingCurve(rooms, Z);
      const seen: number[] = [];
      for (let i = 0; i <= 400; i++) {
        const p = c.getPointAt(i / 400);
        rooms.forEach((r, k) => {
          if (Math.abs(p.x - r.x) < 0.1 && p.y > r.y - 0.01 && !seen.includes(k)) seen.push(k);
        });
      }
      return seen;
    };
    expect(order(LOOP)).toEqual([0, 1, 2]);
    expect(order([LOOP[2]!, LOOP[1]!, LOOP[0]!])).toEqual([0, 1, 2]);
  });

  it('is a small ring in front of a single Loop_Room', () => {
    const room = LOOP[1]!;
    const c = loopRingCurve([room], Z);
    for (let i = 0; i < 50; i++) {
      const p = c.getPoint(i / 50);
      expect(Math.hypot(p.x - room.x, p.y - room.y)).toBeCloseTo(RING_SINGLE_RADIUS, 1);
    }
  });
});

describe('createLoopRingPart (Mansion 11.2, 11.5, 11.6, 11.8)', () => {
  it('shows hot-pink arrows that chase round at one lap every 3 s', () => {
    const scene = new THREE.Scene();
    const ring = createLoopRingPart(scene, Z);
    expect(ring.visible).toBe(false);
    ring.show(LOOP);
    expect(ring.visible).toBe(true);
    expect(ring.curve).not.toBeNull();
    const arrows: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (o.name === 'loop-arrow') arrows.push(o);
    });
    expect(arrows).toHaveLength(RING_ARROWS);
    const before = ring.arrowPositions()[0]!;
    ring.tick(0.1);
    const after = ring.arrowPositions()[0]!;
    expect(after - before).toBeCloseTo(0.1 / RING_LAP_SECONDS);
    expect(arrowU(RING_LAP_SECONDS, 3)).toBeCloseTo(arrowU(0, 3));
  });

  it('keeps a steady opacity while shown (no flashing)', () => {
    const scene = new THREE.Scene();
    const ring = createLoopRingPart(scene, Z);
    ring.show(LOOP);
    for (let i = 0; i < 40; i++) {
      ring.tick(0.05);
      expect(ring.opacity).toBe(1);
    }
  });

  it('fades out over 0.5 s on hide', () => {
    const scene = new THREE.Scene();
    const ring = createLoopRingPart(scene, Z);
    ring.show(LOOP);
    ring.hide();
    for (let i = 0; i < 5; i++) ring.tick(RING_FADE_SECONDS / 10);
    expect(ring.opacity).toBeGreaterThan(0.3);
    expect(ring.opacity).toBeLessThan(0.7);
    expect(ring.visible).toBe(true);
    for (let i = 0; i < 6; i++) ring.tick(RING_FADE_SECONDS / 10);
    expect(ring.opacity).toBe(0);
    expect(ring.visible).toBe(false);
  });

  it('holds the arrows still and shows and hides at once under reduced motion', () => {
    const scene = new THREE.Scene();
    const ring = createLoopRingPart(scene, Z);
    ring.setReducedMotion(true);
    ring.show(LOOP);
    const before = ring.arrowPositions();
    ring.tick(1);
    expect(ring.arrowPositions()).toEqual(before);
    ring.hide();
    expect(ring.visible).toBe(false);
  });

  it('sits behind the door plates and in front of the arch, so it covers no plate', () => {
    const plateFront = ROOM_FRONT_Z + ARCH_DEPTH + 0.06 + 0.025;
    expect(LOOP_RING_Z).toBeLessThan(plateFront);
    expect(LOOP_RING_Z).toBeGreaterThan(ROOM_FRONT_Z + ARCH_DEPTH);
    expect(PLATE_WIDTH).toBeGreaterThan(0);
    expect(PLATE_HEIGHT).toBeGreaterThan(0);
    expect(PLATE_Y).toBeLessThan(0);
  });

  it('removes itself on dispose', () => {
    const scene = new THREE.Scene();
    const ring = createLoopRingPart(scene, Z);
    ring.show(LOOP);
    ring.dispose();
    expect(scene.getObjectByName('loop-ring')).toBeUndefined();
  });
});
