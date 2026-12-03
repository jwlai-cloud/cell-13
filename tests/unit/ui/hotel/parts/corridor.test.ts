import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { evaluate } from '../../../../../src/evaluator/evaluate';
import { checkObjectives } from '../../../../../src/level/objectives';
import { loadLevelFromJson } from '../../../../../src/level/validate';
import { deriveSceneState } from '../../../../../src/scene/deriveSceneState';
import {
  createCorridorPart,
  drawCount,
  GROW_SECONDS,
  lightPathCurve,
  PATH_CLEARANCE,
  PATH_RADIUS,
  PLAIN_FRAME,
  TRAIL_SECONDS,
  TRAIL_SPRITES,
  trailU,
  type PathFrame,
} from '../../../../../src/ui/hotel/parts/corridor';
import { createGuestPart, GLIDE_MAX_SECONDS } from '../../../../../src/ui/hotel/parts/guest';
import { roomWorldPosition } from '../../../../../src/ui/hotel/parts/room';
import { RAIL_HEIGHT, ROOM_FRONT_Z } from '../../../../../src/ui/hotel/parts/shell/layout';
import level2Text from '../../../../../levels/level-2.json?raw';

const FROM = roomWorldPosition(0, 0);
const TO = roomWorldPosition(1, 0);
// A bulging bay front like the Mansion's: furthest out at x = 2.
const BAY: PathFrame = {
  railY: PLAIN_FRAME.railY,
  bayFront: (_floor, x) => 1.35 + Math.max(0, 0.9 - 0.1 * (x - 2) * (x - 2)),
};

function core(scene: THREE.Scene): THREE.Mesh {
  return scene.getObjectByName('light-path') as THREE.Mesh;
}
function range(scene: THREE.Scene): { start: number; count: number } {
  return core(scene).geometry.drawRange;
}
function trail(scene: THREE.Scene): THREE.Sprite[] {
  const out: THREE.Sprite[] = [];
  scene.traverse((o) => {
    if (o.name === 'path-trail') out.push(o as THREE.Sprite);
  });
  return out;
}
function samples(curve: THREE.Curve<THREE.Vector3>, n = 200): THREE.Vector3[] {
  return Array.from({ length: n + 1 }, (_, i) => curve.getPoint(i / n));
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

describe('lightPathCurve (Mansion 10.3)', () => {
  it('one floor: leaves the source arch bottom, runs just above the Balcony_Rail and ends at the target', () => {
    const c = lightPathCurve(FROM, TO, BAY);
    const start = c.getPoint(0);
    const end = c.getPoint(1);
    expect(start.x).toBeCloseTo(FROM.x);
    expect(end.x).toBeCloseTo(TO.x);
    // Leaves through the bottom of the arch (below the Room centre).
    expect(start.y).toBeLessThan(FROM.y - 0.5);
    const mid = c.getPoint(0.5);
    expect(mid.y).toBeGreaterThan(RAIL_HEIGHT - 0.05);
    expect(mid.y).toBeLessThan(RAIL_HEIGHT + 0.25);
    // Follows the bay front: in front of it everywhere along the middle stretch.
    expect(mid.z).toBeGreaterThan(BAY.bayFront(0, mid.x));
  });

  it('two floors: bends out in front of the Bay_Tiers and comes in at the target rail', () => {
    const up = roomWorldPosition(1, 1);
    const c = lightPathCurve(FROM, up, BAY);
    const pts = samples(c);
    const maxZ = Math.max(...pts.map((p) => p.z));
    expect(maxZ).toBeGreaterThan(Math.max(BAY.bayFront(0, FROM.x), BAY.bayFront(1, up.x)) + 0.8);
    expect(c.getPoint(1).x).toBeCloseTo(up.x);
    expect(c.getPoint(1).y).toBeGreaterThan(c.getPoint(0).y);
  });

  it('stays at least PATH_CLEARANCE in front of every room front, for every pair of Slots', () => {
    const slots: THREE.Vector3[] = [];
    for (let floor = 0; floor < 3; floor++) for (let col = 0; col < 3; col++) slots.push(roomWorldPosition(col, floor));
    for (const a of slots) {
      for (const b of slots) {
        if (a === b) continue;
        for (const p of samples(lightPathCurve(a, b, BAY), 120)) {
          expect(p.z).toBeGreaterThanOrEqual(ROOM_FRONT_Z + PATH_CLEARANCE - 1e-6);
        }
      }
    }
  });
});

describe('createCorridorPart (Light_Path)', () => {
  it('adds a Light_Path to the scene and removes it on remove and dispose', () => {
    const scene = new THREE.Scene();
    const a = createCorridorPart(scene, FROM, TO);
    expect(scene.getObjectByName('corridor')).toBeDefined();
    expect(scene.getObjectByName('light-path-soft')).toBeDefined();
    a.remove();
    expect(scene.getObjectByName('corridor')).toBeUndefined();
    const b = createCorridorPart(scene, FROM, TO);
    b.dispose();
    expect(scene.getObjectByName('corridor')).toBeUndefined();
  });

  it('has a thick core that blooms (toneMapped false, colour above 1)', () => {
    const scene = new THREE.Scene();
    createCorridorPart(scene, FROM, TO);
    const mesh = core(scene);
    const geo = mesh.geometry as THREE.TubeGeometry;
    expect(geo.parameters.radius).toBe(PATH_RADIUS);
    const mat = mesh.material as THREE.MeshBasicMaterial;
    expect(mat.toneMapped).toBe(false);
    expect(Math.max(mat.color.r, mat.color.g, mat.color.b)).toBeGreaterThan(1);
  });

  it('draws over 0.6 s from the source end: draw range is 0 at t = 0, partial at 0.5 and full at 1', () => {
    const scene = new THREE.Scene();
    const part = createCorridorPart(scene, FROM, TO);
    const total = core(scene).geometry.index!.count;
    part.grow(false);
    expect(range(scene).count).toBe(0);
    part.tick(10);
    expect(range(scene).count).toBe(0);
    part.tick(10 + GROW_SECONDS * 0.5);
    const half = range(scene);
    expect(half.start).toBe(0); // from the source end
    expect(half.count).toBeGreaterThan(0);
    expect(half.count).toBeLessThan(total);
    part.tick(10 + GROW_SECONDS);
    expect(range(scene).count).toBe(total);
    expect(part.progress()).toBe(1);
  });

  it('runs a trail of light from source to target once drawn (direction not by colour alone)', () => {
    const scene = new THREE.Scene();
    const part = createCorridorPart(scene, FROM, TO);
    expect(trail(scene)).toHaveLength(TRAIL_SPRITES);
    part.grow(false);
    part.tick(1);
    part.tick(1 + GROW_SECONDS + 0.1);
    expect(trail(scene).every((s) => s.visible)).toBe(true);
    // The lead sprite moves toward the target over time.
    const t0 = 0.2;
    expect(trailU(t0 + 0.1, 0)).toBeGreaterThan(trailU(t0, 0));
    expect(trailU(t0 + TRAIL_SECONDS, 0)).toBeCloseTo(trailU(t0, 0));
    part.tick(4.2);
    const a = trail(scene)[0]!.position.x;
    part.tick(4.3);
    const b = trail(scene)[0]!.position.x;
    expect(b).toBeGreaterThan(a);
  });

  it('shows the finished Light_Path at once and no trail under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createCorridorPart(scene, FROM, TO);
    part.grow(true);
    const total = core(scene).geometry.index!.count;
    expect(range(scene).count).toBe(total);
    part.tick(5);
    expect(range(scene).count).toBe(total);
    expect(trail(scene).some((s) => s.visible)).toBe(false);
  });

  it('a preview draws only a faint dashed tube with no trail', () => {
    const scene = new THREE.Scene();
    const part = createCorridorPart(scene, FROM, TO, PLAIN_FRAME, { preview: true });
    expect(part.preview).toBe(true);
    expect(trail(scene)).toHaveLength(0);
    expect(scene.getObjectByName('light-path-soft')).toBeUndefined();
    const mat = core(scene).material as THREE.MeshBasicMaterial;
    expect(mat.alphaMap).not.toBeNull();
    expect(mat.opacity).toBeLessThan(1);
  });
});

describe('Guest rides the Light_Path (Mansion 10.4)', () => {
  const lobby = FROM;
  const annex = TO;
  const setup = () => {
    const scene = new THREE.Scene();
    const pathPart = createCorridorPart(scene, lobby, annex);
    const guest = createGuestPart(scene, 'g');
    guest.update({ visible: true, trait: 'hat', position: lobby });
    return { scene, pathPart, guest, group: scene.getObjectByName('guest:g')! };
  };

  it('rides seated and leaning in at most 1.5 s, then settles in the target Room', () => {
    const { pathPart, guest, group } = setup();
    guest.moveAlong(pathPart.curve, 99);
    guest.update({ visible: true, trait: 'hat', position: annex });
    expect(guest.isWalking()).toBe(true);
    let settled = false;
    guest.whenSettled(() => {
      settled = true;
    });
    guest.tick(0);
    guest.tick(0.75);
    expect(guest.riding).toBe(true);
    const body = group.getObjectByName('body')!;
    expect(body.rotation.z).not.toBe(0);
    expect(body.scale.y).toBeLessThan(1.2);
    // On the path in front of the rooms, not inside them.
    expect(group.position.z).toBeGreaterThan(ROOM_FRONT_Z);
    expect(group.position.x).toBeGreaterThan(lobby.x);
    expect(group.position.x).toBeLessThan(annex.x);
    guest.tick(GLIDE_MAX_SECONDS + 0.05);
    expect(guest.isWalking()).toBe(false);
    expect(guest.riding).toBe(false);
    expect(settled).toBe(true);
    expect(group.position.x).toBeCloseTo(annex.x, 5);
    expect(body.rotation.z).toBe(0);
  });

  it('under reduced motion shows the Guest in place with no ride', () => {
    const { pathPart, guest, group } = setup();
    guest.setReducedMotion(true);
    guest.moveAlong(pathPart.curve, 1);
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
