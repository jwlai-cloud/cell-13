import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  createGuestPart,
  DRIFT_SECONDS,
  GUEST_OPACITY,
  TRAIL_FADE_SECONDS,
  trailOpacity,
  walkPose,
  WALK_SECONDS,
} from '../../../../../src/ui/hotel/parts/guest';
import { ROOM_WIDTH } from '../../../../../src/ui/hotel/parts/room';
import { PALETTE } from '../../../../../src/ui/hotel/palette';

const A = new THREE.Vector3(0, 1.1, 0);
const B = new THREE.Vector3(3.2, 1.1, 0);

function trailMeshes(scene: THREE.Scene): THREE.Mesh[] {
  const g = scene.getObjectByName('trail:g')!;
  return g.children as THREE.Mesh[];
}

describe('walkPose', () => {
  it('starts at the source, reaches the destination wall, then settles in the Room', () => {
    expect(walkPose(0, A, B).x).toBeCloseTo(A.x);
    const atWall = walkPose(WALK_SECONDS, A, B);
    expect(atWall.phase).toBe('drift');
    expect(atWall.x).toBeCloseTo(B.x - ROOM_WIDTH / 2);
    const end = walkPose(WALK_SECONDS + DRIFT_SECONDS + 0.001, A, B);
    expect(end.phase).toBe('done');
    expect(end.x).toBeCloseTo(B.x);
    expect(end.opacity).toBe(GUEST_OPACITY);
  });

  it('stays opaque inside the wall and is deterministic', () => {
    const mid = walkPose(WALK_SECONDS + DRIFT_SECONDS / 2, A, B);
    expect(mid.opacity).toBe(GUEST_OPACITY);
    expect(GUEST_OPACITY).toBe(1);
    expect(walkPose(0.7, A, B)).toEqual(walkPose(0.7, A, B));
  });
});

describe('trailOpacity', () => {
  it('is faint, fades and is gone within 1.5 s', () => {
    expect(trailOpacity(0)).toBeGreaterThan(0);
    expect(trailOpacity(0)).toBeLessThan(0.5);
    expect(trailOpacity(0.6)).toBeLessThan(trailOpacity(0));
    expect(TRAIL_FADE_SECONDS).toBeLessThanOrEqual(1.5);
    expect(trailOpacity(1.5)).toBe(0);
  });
});

describe('Guest walk', () => {
  it('walks to the new Room, leaves a Trail, and settles', () => {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g');
    const group = scene.getObjectByName('guest:g')!;
    part.update({ visible: true, trait: 'hat', position: A });
    expect(part.isWalking()).toBe(false);
    part.update({ visible: true, trait: 'hat', position: B });
    expect(part.isWalking()).toBe(true);
    let settled = 0;
    part.whenSettled(() => settled++);
    expect(settled).toBe(0);
    let sawTrail = false;
    for (let t = 0; t < 1.0; t += 0.05) {
      part.tick(t);
      if (trailMeshes(scene).some((m) => m.visible)) sawTrail = true;
    }
    expect(sawTrail).toBe(true);
    expect(group.position.x).toBeGreaterThan(A.x);
    expect(group.position.x).toBeLessThan(B.x);
    for (let t = 1.0; t < 2.0; t += 0.05) part.tick(t);
    expect(part.isWalking()).toBe(false);
    expect(settled).toBe(1);
    expect(group.position.x).toBeCloseTo(B.x);
    // Every Trail copy is gone within 1.5 s of the last spawn.
    part.tick(2.0 + 1.5);
    expect(trailMeshes(scene).some((m) => m.visible)).toBe(false);
  });

  it('runs whenSettled at once when no walk is in progress', () => {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g');
    part.update({ visible: true, trait: 'hat', position: A });
    let n = 0;
    part.whenSettled(() => n++);
    expect(n).toBe(1);
  });

  it('shows the end state at once with no walk and no Trail under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g');
    part.setReducedMotion(true);
    part.update({ visible: true, trait: 'hat', position: A });
    part.update({ visible: true, trait: 'hat', position: B });
    expect(part.isWalking()).toBe(false);
    expect(scene.getObjectByName('guest:g')!.position.x).toBeCloseTo(B.x);
    for (let t = 0; t < 1; t += 0.1) part.tick(t);
    expect(trailMeshes(scene).some((m) => m.visible)).toBe(false);
  });

  it('settles a walk in progress when reduced motion is switched on', () => {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g');
    part.update({ visible: true, trait: 'hat', position: A });
    part.update({ visible: true, trait: 'hat', position: B });
    let n = 0;
    part.whenSettled(() => n++);
    part.setReducedMotion(true);
    expect(part.isWalking()).toBe(false);
    expect(n).toBe(1);
  });

  it('colours the Trail ghost white (Mansion 2.6; was mint before Mansion task 3)', () => {
    const scene = new THREE.Scene();
    createGuestPart(scene, 'g');
    for (const m of trailMeshes(scene)) {
      expect(((m.material as THREE.MeshBasicMaterial).color).getHex()).toBe(PALETTE.ghost);
    }
  });

  it('removes the Trail group on dispose', () => {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g');
    part.dispose();
    expect(scene.getObjectByName('trail:g')).toBeUndefined();
  });
});
