import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  createRoomPart,
  flickerFactor,
  lightIntensityForValue,
  roomWorldPosition,
  ROOM_SPACING_X,
  ROOM_SPACING_Y,
} from '../../../../../src/ui/hotel/parts/room';

// Fake browser API only: a canvas whose 2D context records the text it paints.
const painted: { text: string; font: string }[] = [];

function installFakeDocument(): void {
  const ctx = {
    font: '',
    fillStyle: '',
    textAlign: '',
    textBaseline: '',
    clearRect: () => undefined,
    fillText(text: string) {
      painted.push({ text, font: this.font });
    },
  };
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  vi.stubGlobal('document', {
    createElement: () => canvas,
    fonts: { load: () => Promise.resolve([]) },
  });
}

function lights(scene: THREE.Scene): THREE.PointLight[] {
  const out: THREE.PointLight[] = [];
  scene.traverse((o) => {
    if (o instanceof THREE.PointLight) out.push(o);
  });
  return out;
}

describe('lightIntensityForValue', () => {
  it('is 0 for value 0 and for negative values', () => {
    expect(lightIntensityForValue(0)).toBe(0);
    expect(lightIntensityForValue(-5)).toBe(0);
  });

  it('is at least 3 times larger at 999 than at 1', () => {
    expect(lightIntensityForValue(999)).toBeGreaterThanOrEqual(3 * lightIntensityForValue(1));
  });

  it('never decreases from 1 to 999', () => {
    let prev = lightIntensityForValue(1);
    for (let v = 2; v <= 999; v++) {
      const cur = lightIntensityForValue(v);
      expect(cur).toBeGreaterThanOrEqual(prev);
      prev = cur;
    }
  });
});

describe('roomWorldPosition', () => {
  it('places rooms from col and floor, deterministically', () => {
    const a = roomWorldPosition(2, 1);
    expect(a.x).toBeCloseTo(2 * ROOM_SPACING_X);
    expect(a.y).toBeGreaterThan(ROOM_SPACING_Y);
    expect(a.equals(roomWorldPosition(2, 1))).toBe(true);
    expect(roomWorldPosition(0, 0).y).toBeGreaterThan(0);
  });
});

describe('flickerFactor', () => {
  it('stays near 1 and is deterministic', () => {
    for (let t = 0; t < 30; t += 0.37) {
      const f = flickerFactor(t, 3);
      expect(f).toBeGreaterThan(0.85);
      expect(f).toBeLessThan(1.15);
      expect(f).toBe(flickerFactor(t, 3));
    }
  });
});

describe('createRoomPart', () => {
  beforeEach(() => {
    painted.length = 0;
    installFakeDocument();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const unlit = { roomId: 'r', lit: false, value: 0 };

  it('adds a group at the given position and paints the cell name with the self-hosted font', () => {
    const scene = new THREE.Scene();
    const pos = roomWorldPosition(1, 0);
    const part = createRoomPart(scene, 'r', pos, { cellName: 'B2' });
    const group = scene.getObjectByName('room:r');
    expect(group).toBeDefined();
    expect(group!.position.equals(pos)).toBe(true);
    expect(painted.some((p) => p.text === 'B2' && p.font.includes('JetBrains Mono'))).toBe(true);
    part.dispose();
  });

  it('uses no TextGeometry, only box, plane and sphere (eyes) geometry', () => {
    const scene = new THREE.Scene();
    createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    const types = new Set<string>();
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) types.add(o.geometry.type);
    });
    expect([...types].sort()).toEqual(['BoxGeometry', 'PlaneGeometry', 'SphereGeometry']);
  });

  it('is dark while unlit and lit with a monotonic light when lit', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    const [light] = lights(scene);
    expect(light!.intensity).toBe(0);
    part.update({ roomId: 'r', lit: true, value: 1 });
    const one = light!.intensity;
    expect(one).toBeGreaterThan(0);
    part.update({ roomId: 'r', lit: true, value: 999 });
    expect(light!.intensity).toBeGreaterThanOrEqual(3 * one);
    part.update(unlit);
    expect(light!.intensity).toBe(0);
  });

  it('casts no shadow from its light', () => {
    const scene = new THREE.Scene();
    createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    expect(lights(scene).every((l) => !l.castShadow)).toBe(true);
  });

  it('flickers while lit and holds steady under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    const [light] = lights(scene);
    part.update({ roomId: 'r', lit: true, value: 50 });
    const base = light!.intensity;
    const seen = new Set<number>();
    for (let t = 0; t < 2; t += 0.1) {
      part.tick(t);
      seen.add(light!.intensity);
    }
    expect(seen.size).toBeGreaterThan(1);
    part.setReducedMotion(true);
    expect(light!.intensity).toBe(base);
    part.tick(1.234);
    expect(light!.intensity).toBe(base);
  });

  it('does not flicker an unlit room', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    const [light] = lights(scene);
    part.update(unlit);
    part.tick(5);
    expect(light!.intensity).toBe(0);
  });

  it('removes everything from the scene on dispose', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    part.dispose();
    expect(scene.getObjectByName('room:r')).toBeUndefined();
  });
});
