import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  createRoomPart,
  flickerFactor,
  lightIntensityForValue,
  roomWorldPosition,
  variantForSlot,
  ROOM_DEPTH,
  ROOM_VARIANTS,
  ROOM_SPACING_X,
  ROOM_SPACING_Y,
} from '../../../../../src/ui/hotel/parts/room';
import { createFakeDocument, type Painted } from '../fakeCanvas';

// Fake browser API only: a canvas whose 2D context records the text it paints.
const painted: Painted[] = [];

function installFakeDocument(): void {
  vi.stubGlobal('document', createFakeDocument(painted));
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

  it('uses no TextGeometry, only box, cylinder, plane and sphere geometry', () => {
    for (let variant = 0; variant < ROOM_VARIANTS; variant++) {
      const scene = new THREE.Scene();
      createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1', variant });
      const types = new Set<string>();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) types.add(o.geometry.type);
      });
      expect([...types].sort()).toEqual(['BoxGeometry', 'CylinderGeometry', 'PlaneGeometry', 'SphereGeometry']);
    }
  });

  it('puts the Cell name on a brass plate on the front edge, not on the floor', () => {
    const scene = new THREE.Scene();
    createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'B2' });
    const group = scene.getObjectByName('room:r')!;
    // The only mesh with a basic textured material and a vertical plane is the plate label.
    const labels: THREE.Mesh[] = [];
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry.type === 'PlaneGeometry' && m.material instanceof THREE.MeshBasicMaterial && m.material.map && !m.material.transparent) labels.push(m);
    });
    expect(labels).toHaveLength(1);
    const label = labels[0]!;
    expect(label.rotation.x).toBe(0); // upright, facing the camera
    expect(label.position.z).toBeGreaterThan(ROOM_DEPTH / 2); // on the front edge
    expect(label.position.y).toBeLessThan(0); // near the bottom
  });

  it('furnishes an Empty_Slot unlit, with its Cell address and no ghost eyes (Charm 7.4)', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'empty-C3', roomWorldPosition(2, 2), { cellName: 'C3', empty: true });
    const group = scene.getObjectByName('room:empty-C3')!;
    expect(painted.some((p) => p.text === 'C3')).toBe(true);
    expect(group.getObjectByName('eyes:empty-C3')!.visible).toBe(false);
    let meshes = 0;
    group.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes++;
    });
    expect(meshes).toBeGreaterThan(20); // furnished: walls, floor and props
    for (const l of lights(scene)) expect(l.intensity).toBe(0); // unlit
    part.tick(1);
    expect(group.getObjectByName('eyes:empty-C3')!.visible).toBe(false);
    part.dispose();
  });

  it('shows different props in different variants', () => {
    const counts = new Set<number>();
    for (let variant = 0; variant < ROOM_VARIANTS; variant++) {
      const scene = new THREE.Scene();
      createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1', variant });
      let n = 0;
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) n++;
      });
      counts.add(n);
    }
    expect(counts.size).toBeGreaterThan(1);
    expect(variantForSlot(1, 1)).toBe(variantForSlot(1, 1));
  });

  it('keeps the wallpaper dim while unlit and brighter while lit', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    const mats: THREE.MeshStandardMaterial[] = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.material instanceof THREE.MeshStandardMaterial && m.material.emissiveMap) mats.push(m.material);
    });
    expect(mats.length).toBeGreaterThan(0);
    const dark = mats.map((m) => m.color.getHex());
    expect(mats.every((m) => m.emissiveIntensity === 0)).toBe(true);
    part.update({ roomId: 'r', lit: true, value: 50 });
    expect(mats.every((m) => m.emissiveIntensity > 0)).toBe(true);
    expect(mats.map((m) => m.color.getHex())).not.toEqual(dark);
    part.update(unlit);
    expect(mats.every((m) => m.emissiveIntensity === 0)).toBe(true);
  });

  it('fades a warm glow in with the light and out when dark', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    const glows: THREE.MeshBasicMaterial[] = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.material instanceof THREE.MeshBasicMaterial && m.material.blending === THREE.AdditiveBlending) glows.push(m.material);
    });
    expect(glows.length).toBeGreaterThan(0);
    expect(glows.every((g) => g.opacity === 0)).toBe(true);
    part.update({ roomId: 'r', lit: true, value: 1 });
    const low = glows[0]!.opacity;
    expect(low).toBeGreaterThan(0);
    part.update({ roomId: 'r', lit: true, value: 999 });
    expect(glows[0]!.opacity).toBeGreaterThan(low);
    part.update(unlit);
    expect(glows.every((g) => g.opacity === 0)).toBe(true);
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
