import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createGuestPart, FLY_MAX_SECONDS } from '../../../../../src/ui/hotel/parts/guest';

const ROOM = new THREE.Vector3(3, 1.1, 0);
const TARGET = new THREE.Vector3(5, 9, 1);

function make() {
  const scene = new THREE.Scene();
  const part = createGuestPart(scene, 'g');
  const group = scene.getObjectByName('guest:g')!;
  part.update({ visible: true, trait: 'hat', position: ROOM });
  return { scene, part, group };
}

/** Tick in 1/60 s steps from `from` for `seconds`, returning the end time. */
function run(part: ReturnType<typeof make>['part'], from: number, seconds: number, each?: () => void): number {
  let t = from;
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    t += 1 / 60;
    part.tick(t);
    each?.();
  }
  return t;
}

describe('Guest flyTo (Finale)', () => {
  it('flies in a rising arc to the target, within the time asked, and holds there', () => {
    const { part, group } = make();
    const start = group.position.clone();
    part.flyTo(TARGET, 1.5);
    expect(part.flight).toBe('flying');
    let aboveLine = -Infinity;
    const t = run(part, 0, 1.5, () => {
      // How far the Guest is above the straight line from start to target at its current height share.
      const share = (group.position.x - start.x) / (TARGET.x - start.x);
      const line = start.y + (TARGET.y - start.y) * share;
      aboveLine = Math.max(aboveLine, group.position.y - line);
    });
    // The arc lifts clearly above the straight line between start and target.
    expect(aboveLine).toBeGreaterThan(0.5);
    run(part, t, 0.1);
    expect(part.flight).toBe('landed');
    expect(group.position.distanceTo(TARGET)).toBeLessThan(1e-6);
    // A later update (the Hotel re-renders) does not pull the Guest back to its Room.
    part.update({ visible: true, trait: 'hat', position: ROOM });
    expect(group.position.distanceTo(TARGET)).toBeLessThan(1e-6);
  });

  it('never takes longer than FLY_MAX_SECONDS, even if asked for more', () => {
    expect(FLY_MAX_SECONDS).toBe(2);
    const { part, group } = make();
    part.flyTo(TARGET, 30);
    run(part, 0, FLY_MAX_SECONDS + 0.1);
    expect(part.flight).toBe('landed');
    expect(group.position.distanceTo(TARGET)).toBeLessThan(1e-6);
  });

  it('squashes and stretches on the way: the body scale changes in flight and rests on landing', () => {
    const { part, scene } = make();
    const body = scene.getObjectByName('body')!;
    part.flyTo(TARGET, 1);
    let moved = false;
    const t = run(part, 0, 0.9, () => {
      if (Math.abs(body.scale.y - 1) > 0.05) moved = true;
    });
    expect(moved).toBe(true);
    run(part, t, 1);
    expect(body.scale.x).toBeCloseTo(1, 5);
    expect(body.scale.y).toBeCloseTo(1, 5);
  });

  it('places the Guest at once with 0 seconds and under reduced motion', () => {
    const a = make();
    a.part.flyTo(TARGET, 0);
    expect(a.part.flight).toBe('landed');
    expect(a.group.position.distanceTo(TARGET)).toBe(0);
    const b = make();
    b.part.setReducedMotion(true);
    b.part.flyTo(TARGET, 1.5);
    expect(b.part.flight).toBe('landed');
    expect(b.group.position.distanceTo(TARGET)).toBe(0);
  });

  it('switching reduced motion on mid-flight lands the Guest at the target', () => {
    const { part, group } = make();
    part.flyTo(TARGET, 1.5);
    run(part, 0, 0.4);
    part.setReducedMotion(true);
    expect(part.flight).toBe('landed');
    expect(group.position.distanceTo(TARGET)).toBe(0);
  });

  it('stopFly puts the Guest back in its Room', () => {
    const { part, group } = make();
    const home = group.position.clone();
    part.flyTo(TARGET, 0);
    part.stopFly();
    expect(part.flight).toBe('none');
    expect(group.position.distanceTo(home)).toBeLessThan(1e-6);
  });
});
