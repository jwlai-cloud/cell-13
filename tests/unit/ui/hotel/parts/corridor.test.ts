import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { evaluate } from '../../../../../src/evaluator/evaluate';
import { checkObjectives } from '../../../../../src/level/objectives';
import { loadLevelFromJson } from '../../../../../src/level/validate';
import { deriveSceneState } from '../../../../../src/scene/deriveSceneState';
import { CHEVRON_COUNT, createCorridorPart, drawCount, GROW_SECONDS } from '../../../../../src/ui/hotel/parts/corridor';
import { createGuestPart, GLIDE_MAX_SECONDS } from '../../../../../src/ui/hotel/parts/guest';
import { roomWorldPosition } from '../../../../../src/ui/hotel/parts/room';
import level2Text from '../../../../../levels/level-2.json?raw';

const FROM = roomWorldPosition(0, 0);
const TO = roomWorldPosition(1, 0);

function ribbon(scene: THREE.Scene): THREE.Mesh {
  return scene.getObjectByName('ribbon') as THREE.Mesh;
}
function range(scene: THREE.Scene): { start: number; count: number } {
  return ribbon(scene).geometry.drawRange;
}
function chevrons(scene: THREE.Scene): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (o.name === 'chevron') out.push(o);
  });
  return out;
}

describe('drawCount', () => {
  it('is 0 at 0, whole triangles in between and the full count at 1', () => {
    expect(drawCount(300, 0)).toBe(0);
    expect(drawCount(300, 0.5)).toBe(150);
    expect(drawCount(301, 0.5) % 3).toBe(0);
    expect(drawCount(300, 1)).toBe(300);
    expect(drawCount(300, 7)).toBe(300);
  });
});

describe('createCorridorPart (Ribbon)', () => {
  it('adds a Ribbon to the scene and removes it on remove and dispose', () => {
    const scene = new THREE.Scene();
    const a = createCorridorPart(scene, FROM, TO);
    expect(scene.getObjectByName('corridor')).toBeDefined();
    a.remove();
    expect(scene.getObjectByName('corridor')).toBeUndefined();
    const b = createCorridorPart(scene, FROM, TO);
    b.dispose();
    expect(scene.getObjectByName('corridor')).toBeUndefined();
  });

  it('runs between the Room edges on a gentle arc', () => {
    const scene = new THREE.Scene();
    const part = createCorridorPart(scene, FROM, TO);
    const start = part.curve.getPoint(0);
    const end = part.curve.getPoint(1);
    expect(start.x).toBeGreaterThan(FROM.x);
    expect(end.x).toBeLessThan(TO.x);
    expect(part.curve.getPoint(0.5).y).toBeGreaterThan(start.y);
  });

  it('draws over 0.6 s: draw range is 0 at t = 0, partial at 0.5 and full at 1', () => {
    const scene = new THREE.Scene();
    const part = createCorridorPart(scene, FROM, TO);
    const total = ribbon(scene).geometry.index!.count;
    part.grow(false);
    expect(range(scene).count).toBe(0);
    part.tick(10);
    expect(range(scene).count).toBe(0);
    part.tick(10 + GROW_SECONDS * 0.5);
    const half = range(scene).count;
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(total);
    part.tick(10 + GROW_SECONDS);
    expect(range(scene).count).toBe(total);
    expect(part.progress()).toBe(1);
  });

  it('has chevrons that point at the target and a tip sparkle once drawn', () => {
    const scene = new THREE.Scene();
    const part = createCorridorPart(scene, FROM, TO);
    expect(chevrons(scene)).toHaveLength(CHEVRON_COUNT);
    part.grow(false);
    part.tick(1);
    part.tick(1 + GROW_SECONDS + 0.1);
    const chev = chevrons(scene)[0] as THREE.Sprite;
    expect(chev.visible).toBe(true);
    // Rotation 0 means pointing at +x, which is toward the target Room here.
    expect(Math.cos(chev.material.rotation)).toBeGreaterThan(0.5);
    expect(scene.getObjectByName('ribbon-tip')!.visible).toBe(true);
  });

  it('shows the finished Ribbon at once under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createCorridorPart(scene, FROM, TO);
    part.grow(true);
    const total = ribbon(scene).geometry.index!.count;
    expect(range(scene).count).toBe(total);
    part.tick(5);
    expect(range(scene).count).toBe(total);
    expect(scene.getObjectByName('ribbon-tip')!.visible).toBe(true);
  });
});

describe('Guest glide along the Ribbon', () => {
  const lobby = FROM;
  const annex = TO;
  const setup = () => {
    const scene = new THREE.Scene();
    const ribbonPart = createCorridorPart(scene, lobby, annex);
    const guest = createGuestPart(scene, 'g');
    guest.update({ visible: true, trait: 'hat', position: lobby });
    return { scene, ribbonPart, guest, group: scene.getObjectByName('guest:g')! };
  };

  it('glides in at most 1.5 s, then settles in the target Room', () => {
    const { ribbonPart, guest, group } = setup();
    guest.moveAlong(ribbonPart.curve, 99);
    guest.update({ visible: true, trait: 'hat', position: annex });
    expect(guest.isWalking()).toBe(true);
    let settled = false;
    guest.whenSettled(() => {
      settled = true;
    });
    guest.tick(0);
    guest.tick(0.75);
    expect(guest.isWalking()).toBe(true);
    expect(group.position.x).toBeGreaterThan(lobby.x);
    expect(group.position.x).toBeLessThan(annex.x);
    guest.tick(GLIDE_MAX_SECONDS + 0.05);
    expect(guest.isWalking()).toBe(false);
    expect(settled).toBe(true);
    expect(group.position.x).toBeCloseTo(annex.x, 5);
    guest.tick(GLIDE_MAX_SECONDS + 1);
    expect(group.position.x).toBeCloseTo(annex.x, 5);
  });

  it('under reduced motion shows the Guest in place with no glide', () => {
    const { ribbonPart, guest, group } = setup();
    guest.setReducedMotion(true);
    guest.moveAlong(ribbonPart.curve, 1);
    guest.update({ visible: true, trait: 'hat', position: annex });
    expect(guest.isWalking()).toBe(false);
    expect(group.position.x).toBeCloseTo(annex.x, 5);
  });
});

describe('Level 2 start', () => {
  const loaded = loadLevelFromJson(level2Text);
  if (!loaded.ok) throw new Error(loaded.fieldPath);
  const level = loaded.level;
  const derive = (cells: Record<string, string>) => {
    const result = evaluate(new Map(Object.entries(cells)), level.grid);
    return deriveSceneState(level, result, checkObjectives(level, result), 0, false, 'B2');
  };

  it('starts with a lit Source_Room, an unlit Target_Room and no Corridor', () => {
    const scene = derive(level.initialCells);
    expect(scene.rooms.find((r) => r.roomId === 'lobby')!.lit).toBe(true);
    expect(scene.rooms.find((r) => r.roomId === 'annex')!.lit).toBe(false);
    expect(scene.corridors).toEqual([]);
    expect(scene.levelComplete).toBe(false);
  });

  it('does not complete when a plain number is committed to the Target cell', () => {
    const scene = derive({ ...level.initialCells, B1: '7' });
    expect(scene.rooms.find((r) => r.roomId === 'annex')!.lit).toBe(true);
    expect(scene.corridors).toEqual([]);
    expect(scene.levelComplete).toBe(false);
  });
});
