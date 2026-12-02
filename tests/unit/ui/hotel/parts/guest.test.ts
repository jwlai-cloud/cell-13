import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import {
  bobOffset,
  BOB_AMPLITUDE,
  createGuestPart,
  GUEST_OPACITY,
} from '../../../../../src/ui/hotel/parts/guest';
import {
  BLINK_CLOSED,
  createRoomPart,
  eyeOpenness,
  roomWorldPosition,
} from '../../../../../src/ui/hotel/parts/room';
import { createFakeDocument } from '../fakeCanvas';

const POS = new THREE.Vector3(3, 1.1, 0);

function traitNames(scene: THREE.Scene): string[] {
  const out: string[] = [];
  scene.traverse((o) => {
    if (o.name.startsWith('trait:')) out.push(o.name);
  });
  return out;
}

describe('createGuestPart', () => {
  it('is hidden until updated visible, then placed at the Room position', () => {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g');
    const group = scene.getObjectByName('guest:g')!;
    expect(group.visible).toBe(false);
    part.update({ visible: true, trait: 'hat', position: POS });
    expect(group.visible).toBe(true);
    expect(group.position.x).toBe(POS.x);
    part.update({ visible: false, trait: 'hat', position: POS });
    expect(group.visible).toBe(false);
  });

  it('shows exactly one trait, matching the trait given', () => {
    for (const trait of ['hat', 'suitcase', 'monocle'] as const) {
      const scene = new THREE.Scene();
      const part = createGuestPart(scene, 'g');
      part.update({ visible: true, trait, position: POS });
      expect(traitNames(scene)).toEqual([`trait:${trait}`]);
      part.dispose();
    }
  });

  it('swaps the trait without leaving the old one behind', () => {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g');
    part.update({ visible: true, trait: 'hat', position: POS });
    part.update({ visible: true, trait: 'suitcase', position: POS });
    expect(traitNames(scene)).toEqual(['trait:suitcase']);
  });

  it('has two eye dots, a see-through sheet, and a cyan light', () => {
    const scene = new THREE.Scene();
    createGuestPart(scene, 'g');
    let eyes = 0;
    let transparent = false;
    let cyanLights = 0;
    scene.traverse((o) => {
      if (o.name === 'guest-eye') eyes++;
      if (o instanceof THREE.PointLight && o.color.getHex() === 0x5ff0ff) cyanLights++;
      if (o instanceof THREE.Mesh) {
        const m = o.material as THREE.MeshStandardMaterial;
        if (m.transparent && m.opacity === GUEST_OPACITY) transparent = true;
      }
    });
    expect(eyes).toBe(2);
    expect(transparent).toBe(true);
    expect(GUEST_OPACITY).toBeLessThan(1);
    expect(cyanLights).toBe(1);
  });

  it('is a sheet ghost: rounded head, wavy hem, two dark eyes, a mouth and a cyan rim glow', () => {
    const scene = new THREE.Scene();
    createGuestPart(scene, 'g');
    const sheet = scene.getObjectByName('guest-sheet') as THREE.Mesh;
    const pos = sheet.geometry.attributes.position!;
    // The hem is wavy: the lowest ring has more than one distinct height.
    const ys = new Set<string>();
    let minY = Infinity;
    for (let i = 0; i < pos.count; i++) minY = Math.min(minY, pos.getY(i));
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < minY + 0.12) ys.add(pos.getY(i).toFixed(3));
    expect(ys.size).toBeGreaterThan(2);
    const types = new Set<string>();
    let mouths = 0;
    let rims = 0;
    scene.traverse((o) => {
      if (o.name === 'guest-mouth') mouths++;
      if (o instanceof THREE.Mesh) {
        types.add(o.geometry.type);
        const m = o.material as THREE.MeshBasicMaterial;
        if (m.side === THREE.BackSide && m.blending === THREE.AdditiveBlending) rims++;
      }
    });
    expect(types.has('SphereGeometry')).toBe(true);
    expect(mouths).toBe(1);
    expect(rims).toBeGreaterThanOrEqual(2);
  });

  it('adds no text or brand mark: only plain primitive geometry', () => {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g');
    for (const trait of ['hat', 'suitcase', 'monocle'] as const) {
      part.update({ visible: true, trait, position: POS });
    }
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        expect(o.geometry.type).not.toBe('TextGeometry');
        expect((o.material as THREE.Material & { map?: unknown }).map ?? null).toBeNull();
      }
    });
  });

  it('bobs over time and holds still under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g');
    const body = scene.getObjectByName('body')!;
    const seen = new Set<number>();
    for (let t = 0; t < 3; t += 0.2) {
      part.tick(t);
      seen.add(body.position.y);
    }
    expect(seen.size).toBeGreaterThan(1);
    part.setReducedMotion(true);
    part.tick(1.7);
    expect(body.position.y).toBe(0);
  });

  it('removes everything from the scene on dispose', () => {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g');
    part.dispose();
    expect(scene.getObjectByName('guest:g')).toBeUndefined();
  });
});

describe('bobOffset', () => {
  it('is bounded by the amplitude and deterministic', () => {
    for (let t = 0; t < 20; t += 0.13) {
      expect(Math.abs(bobOffset(t, 2))).toBeLessThanOrEqual(BOB_AMPLITUDE + 1e-12);
      expect(bobOffset(t, 2)).toBe(bobOffset(t, 2));
    }
  });
});

describe('Room Eyes', () => {
  beforeEach(() => {
    vi.stubGlobal('document', createFakeDocument());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('are visible from the start while unlit, hidden when lit, and back when dark again', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'B2' });
    const eyes = scene.getObjectByName('eyes:r')!;
    expect(eyes.visible).toBe(true);
    expect(eyes.children).toHaveLength(2);
    part.update({ roomId: 'r', lit: false, value: 0 });
    expect(eyes.visible).toBe(true);
    part.update({ roomId: 'r', lit: true, value: 5 });
    expect(eyes.visible).toBe(false);
    part.update({ roomId: 'r', lit: false, value: 0 });
    expect(eyes.visible).toBe(true);
  });

  it('blink on a cycle and stay open under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'B2' });
    const eyes = scene.getObjectByName('eyes:r')!;
    const scales = new Set<number>();
    for (let t = 0; t < 8; t += 0.05) {
      part.tick(t);
      scales.add(eyes.scale.y);
    }
    expect(scales.size).toBeGreaterThan(1);
    part.setReducedMotion(true);
    expect(eyes.scale.y).toBe(1);
    part.tick(0.01);
    expect(eyes.scale.y).toBe(1);
  });

  it('eyeOpenness is shut only briefly each cycle', () => {
    expect(eyeOpenness(0, 0)).toBeLessThan(1);
    expect(eyeOpenness(BLINK_CLOSED + 0.01, 0)).toBe(1);
    let shut = 0;
    const steps = 3400;
    for (let i = 0; i < steps; i++) if (eyeOpenness(i / 1000, 0) < 1) shut++;
    expect(shut / steps).toBeLessThan(0.1);
  });
});
