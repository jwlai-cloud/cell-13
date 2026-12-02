import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { evaluate } from '../../../../../src/evaluator/evaluate';
import { checkObjectives } from '../../../../../src/level/objectives';
import { loadLevelFromJson } from '../../../../../src/level/validate';
import { deriveSceneState } from '../../../../../src/scene/deriveSceneState';
import { createCorridorPart, GROW_SECONDS, growScale } from '../../../../../src/ui/hotel/parts/corridor';
import { roomWorldPosition } from '../../../../../src/ui/hotel/parts/room';
import level2Text from '../../../../../levels/level-2.json?raw';

const FROM = roomWorldPosition(0, 0);
const TO = roomWorldPosition(1, 0);

function scaleX(scene: THREE.Scene): number {
  return scene.getObjectByName('corridor')!.scale.x;
}

describe('growScale', () => {
  it('starts at 0, overshoots above 1 and settles at exactly 1', () => {
    expect(growScale(0)).toBeCloseTo(0, 6);
    expect(growScale(1)).toBeCloseTo(1, 6);
    let peak = 0;
    for (let i = 0; i <= 100; i++) peak = Math.max(peak, growScale(i / 100));
    expect(peak).toBeGreaterThan(1.05);
    expect(peak).toBeLessThan(1.2);
  });

  it('clamps progress outside 0 to 1', () => {
    expect(growScale(-3)).toBeCloseTo(0, 6);
    expect(growScale(9)).toBeCloseTo(1, 6);
  });
});

describe('createCorridorPart', () => {
  it('adds a corridor to the scene and removes it on dispose', () => {
    const scene = new THREE.Scene();
    const part = createCorridorPart(scene, FROM, TO);
    expect(scene.getObjectByName('corridor')).toBeDefined();
    part.dispose();
    expect(scene.getObjectByName('corridor')).toBeUndefined();
  });

  it('sits between the two Rooms', () => {
    const scene = new THREE.Scene();
    createCorridorPart(scene, FROM, TO);
    const g = scene.getObjectByName('corridor')!;
    expect(g.position.x).toBeCloseTo((FROM.x + TO.x) / 2, 6);
  });

  it('grows over 0.6 s from nearly zero to full length, with dust while growing', () => {
    const scene = new THREE.Scene();
    const part = createCorridorPart(scene, FROM, TO);
    part.grow(false);
    expect(scaleX(scene)).toBeLessThan(0.01);
    part.tick(10);
    part.tick(10 + GROW_SECONDS / 2);
    const mid = scaleX(scene);
    expect(mid).toBeGreaterThan(0.5);
    const g = scene.getObjectByName('corridor')!;
    expect(g.children.some((c) => c instanceof THREE.Group && c.visible)).toBe(true);
    part.tick(10 + GROW_SECONDS + 0.01);
    expect(scaleX(scene)).toBe(1);
    expect(g.children.some((c) => c instanceof THREE.Group && c.visible)).toBe(false);
  });

  it('cuts in instantly under reduced motion, with no dust', () => {
    const scene = new THREE.Scene();
    const part = createCorridorPart(scene, FROM, TO);
    part.grow(true);
    expect(scaleX(scene)).toBe(1);
    part.tick(5);
    expect(scaleX(scene)).toBe(1);
    const g = scene.getObjectByName('corridor')!;
    expect(g.children.some((c) => c instanceof THREE.Group && c.visible)).toBe(false);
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
