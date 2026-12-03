import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  blinkOpenness,
  bobOffset,
  BLINK_MAX_SECONDS,
  BLINK_MIN_SECONDS,
  BLINK_SECONDS,
  BOB_AMPLITUDE,
  createGuestPart,
  DROWSY_EYE_SCALE,
  GUEST_BODY_HEIGHT,
  GUEST_OPACITY,
  nextBlinkDelay,
  PUPIL_RANGE,
  pupilOffset,
  TRAIT_MIN_FRACTION,
  RING_RIDE_DROP,
  RING_RIDE_FORWARD,
} from '../../../../../src/ui/hotel/parts/guest';
import { loopRingCurve, RING_LAP_SECONDS } from '../../../../../src/ui/hotel/parts/loopRing';
import guestSource from '../../../../../src/ui/hotel/parts/guest.ts?raw';
import { PALETTE } from '../../../../../src/ui/hotel/palette';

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

  it('is an opaque mint sheet with an Outline, a soft cyan rim and a wavy hem', () => {
    const scene = new THREE.Scene();
    createGuestPart(scene, 'g');
    const sheet = scene.getObjectByName('guest-sheet') as THREE.Mesh;
    const mat = sheet.material as THREE.MeshToonMaterial;
    expect(GUEST_OPACITY).toBe(1);
    expect(mat.transparent).toBe(false);
    expect(mat.opacity).toBe(1);
    expect(mat.color.getHex()).toBe(PALETTE.ghost);
    expect(sheet.children.some((c) => c.name === 'outline')).toBe(true);
    const head = scene.getObjectByName('guest-head') as THREE.Mesh;
    expect(head.children.some((c) => c.name === 'outline')).toBe(true);
    // The hem is wavy: the lowest ring has more than one distinct height.
    const pos = sheet.geometry.attributes.position!;
    let minY = Infinity;
    for (let i = 0; i < pos.count; i++) minY = Math.min(minY, pos.getY(i));
    const ys = new Set<string>();
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < minY + 0.12) ys.add(pos.getY(i).toFixed(3));
    expect(ys.size).toBeGreaterThan(2);
    let cyanLights = 0;
    let rims = 0;
    scene.traverse((o) => {
      if (o instanceof THREE.PointLight && o.color.getHex() === PALETTE.ghostGlow) cyanLights++;
      if (o instanceof THREE.Mesh) {
        const m = o.material as THREE.MeshBasicMaterial;
        if (m.side === THREE.BackSide && m.blending === THREE.AdditiveBlending) rims++;
      }
    });
    // Not a light source: no point light, a faint cyan lift, and a soft cyan rim shell.
    expect(cyanLights).toBe(0);
    expect(mat.emissive.getHex()).toBe(PALETTE.ghostGlow);
    expect(mat.emissiveIntensity).toBeLessThanOrEqual(0.1);
    expect(rims).toBeGreaterThanOrEqual(2);
    // The head top sits at the declared body height.
    head.geometry.computeBoundingBox();
    expect(head.position.y + head.geometry.boundingBox!.max.y).toBeCloseTo(GUEST_BODY_HEIGHT, 2);
  });

  it('has two big eyes with pupils, a smile and two pink blush marks', () => {
    const scene = new THREE.Scene();
    createGuestPart(scene, 'g');
    const count = (name: string): number => {
      let n = 0;
      scene.traverse((o) => {
        if (o.name === name) n++;
      });
      return n;
    };
    expect(count('guest-eye')).toBe(2);
    expect(count('guest-pupil')).toBe(2);
    expect(count('guest-mouth')).toBe(1);
    expect(count('guest-blush')).toBe(2);
    const blush = scene.getObjectByName('guest-blush') as THREE.Mesh;
    expect((blush.material as THREE.MeshToonMaterial).color.getHex()).toBe(PALETTE.velvet);
  });

  it('draws every Trait at least 30% of the body height', () => {
    for (const trait of ['hat', 'suitcase', 'monocle'] as const) {
      const scene = new THREE.Scene();
      const part = createGuestPart(scene, 'g');
      part.update({ visible: true, trait, position: POS });
      scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(scene.getObjectByName(`trait:${trait}`)!);
      expect(box.max.y - box.min.y).toBeGreaterThanOrEqual(TRAIT_MIN_FRACTION * GUEST_BODY_HEIGHT);
      part.dispose();
    }
  });

  it('blinks every 2 to 5 seconds while awake', () => {
    expect(nextBlinkDelay(0)).toBe(BLINK_MIN_SECONDS);
    expect(nextBlinkDelay(1)).toBe(BLINK_MAX_SECONDS);
    expect(nextBlinkDelay(-3)).toBe(BLINK_MIN_SECONDS);
    expect(nextBlinkDelay(9)).toBe(BLINK_MAX_SECONDS);
    expect(blinkOpenness(0)).toBe(1);
    expect(blinkOpenness(BLINK_SECONDS / 2)).toBeLessThan(0.2);
    expect(blinkOpenness(BLINK_SECONDS + 0.01)).toBe(1);

    const scene = new THREE.Scene();
    let flip = 0;
    const part = createGuestPart(scene, 'g', { random: () => (flip++ % 2 === 0 ? 0 : 1) });
    part.update({ visible: true, trait: 'hat', position: POS, lit: true });
    const eyes = scene.getObjectByName('guest-eyes')!;
    const starts: number[] = [];
    let wasOpen = true;
    for (let t = 0; t < 40; t += 0.01) {
      part.tick(t);
      const open = eyes.scale.y > 0.95;
      if (wasOpen && !open) starts.push(t);
      wasOpen = open;
    }
    expect(starts.length).toBeGreaterThan(5);
    const gaps = starts.slice(1).map((v, i) => v - starts[i]!);
    for (const gap of gaps) {
      expect(gap).toBeGreaterThanOrEqual(BLINK_MIN_SECONDS - 0.1);
      expect(gap).toBeLessThanOrEqual(BLINK_MAX_SECONDS + 0.1);
    }
    expect(Math.min(...gaps)).toBeLessThan(2.5);
    expect(Math.max(...gaps)).toBeGreaterThan(4.5);
  });

  it('looks toward the selected Room', () => {
    expect(pupilOffset(0, 0)).toEqual({ x: 0, y: 0 });
    expect(pupilOffset(5, 0).x).toBeGreaterThan(0);
    expect(pupilOffset(-5, 0).x).toBeLessThan(0);
    expect(pupilOffset(0, 5).y).toBeGreaterThan(0);
    expect(pupilOffset(0, -5).y).toBeLessThan(0);
    expect(Math.hypot(pupilOffset(80, 60).x, pupilOffset(80, 60).y)).toBeLessThanOrEqual(PUPIL_RANGE + 1e-9);

    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g');
    const pupils: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (o.name === 'guest-pupil') pupils.push(o);
    });
    const meanX = (): number => pupils.reduce((sum, p) => sum + p.position.x, 0) / pupils.length;
    const meanY = (): number => pupils.reduce((sum, p) => sum + p.position.y, 0) / pupils.length;
    part.update({ visible: true, trait: 'hat', position: POS, lookAt: null });
    expect(meanX()).toBeCloseTo(0);
    part.update({ visible: true, trait: 'hat', position: POS, lookAt: new THREE.Vector3(POS.x + 4, POS.y, 0) });
    expect(meanX()).toBeGreaterThan(0.01);
    part.update({ visible: true, trait: 'hat', position: POS, lookAt: new THREE.Vector3(POS.x - 4, POS.y, 0) });
    expect(meanX()).toBeLessThan(-0.01);
    part.update({ visible: true, trait: 'hat', position: POS, lookAt: new THREE.Vector3(POS.x, POS.y + 4, 0) });
    expect(meanY()).toBeGreaterThan(0.01);
  });

  it('is drowsy with half-closed eyes in an unlit Room and awake once lit', () => {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g', { random: () => 0 });
    const eyes = scene.getObjectByName('guest-eyes')!;
    part.update({ visible: true, trait: 'hat', position: POS, lit: false });
    expect(scene.getObjectByName('guest:g')!.visible).toBe(true);
    expect(eyes.scale.y).toBeCloseTo(DROWSY_EYE_SCALE);
    for (let t = 0; t < 10; t += 0.05) {
      part.tick(t);
      expect(eyes.scale.y).toBeCloseTo(DROWSY_EYE_SCALE); // no blinking while drowsy
    }
    part.update({ visible: true, trait: 'hat', position: POS, lit: true });
    expect(eyes.scale.y).toBe(1);
    part.update({ visible: true, trait: 'hat', position: POS, lit: false });
    expect(eyes.scale.y).toBeCloseTo(DROWSY_EYE_SCALE);
  });

  it('keeps the eyes open and still under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g', { random: () => 0 });
    const eyes = scene.getObjectByName('guest-eyes')!;
    part.update({ visible: true, trait: 'hat', position: POS, lit: true });
    part.setReducedMotion(true);
    for (let t = 0; t < 10; t += 0.05) {
      part.tick(t);
      expect(eyes.scale.y).toBe(1);
    }
  });

  it('takes trait and place from its inputs only: random timing never changes them', () => {
    const run = (random: () => number): { names: string[]; x: number } => {
      const scene = new THREE.Scene();
      const part = createGuestPart(scene, 'g', { random });
      part.update({ visible: true, trait: 'suitcase', position: POS, lit: true });
      for (let t = 0; t < 20; t += 0.1) part.tick(t);
      return { names: traitNames(scene), x: scene.getObjectByName('guest:g')!.position.x };
    };
    expect(run(() => 0)).toEqual(run(() => 1));
    const uses = guestSource.split('\n').filter((l) => l.includes('Math.random'));
    // Only the default blink random source may mention Math.random (comments aside).
    expect(uses.filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*') && !l.trim().startsWith('/**'))).toEqual([
      '  const random = options.random ?? Math.random;',
    ]);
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

describe('cheer and shrug (Charm 13)', () => {
  const standing = () => {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g');
    part.update({ visible: true, trait: 'hat', position: POS, lit: true });
    return { part, body: scene.getObjectByName('guest:g')!.getObjectByName('body')! };
  };

  it('cheer jumps and spins, then settles upright', () => {
    const { part, body } = standing();
    part.cheer();
    part.tick(10);
    part.tick(10.3);
    expect(body.position.y).toBeGreaterThan(BOB_AMPLITUDE);
    expect(body.rotation.y).toBeGreaterThan(0);
    part.tick(11);
    expect(body.rotation.y).toBe(0);
    expect(Math.abs(body.position.y)).toBeLessThanOrEqual(BOB_AMPLITUDE + 1e-9);
  });

  it('shrug squashes and tilts side to side, then settles', () => {
    const { part, body } = standing();
    part.shrug();
    part.tick(5);
    part.tick(5.15);
    expect(body.scale.y).toBeLessThan(1);
    expect(body.rotation.z).not.toBe(0);
    part.tick(6);
    expect(body.scale.toArray()).toEqual([1, 1, 1]);
    expect(body.rotation.z).toBe(0);
  });

  it('shows no jump, spin, squash or tilt under reduced motion', () => {
    const { part, body } = standing();
    part.setReducedMotion(true);
    part.cheer();
    part.shrug();
    part.tick(3);
    part.tick(3.2);
    expect(body.position.y).toBe(0);
    expect(body.rotation.toArray().slice(0, 3)).toEqual([0, 0, 0]);
    expect(body.scale.toArray()).toEqual([1, 1, 1]);
  });
});


describe('Guest mood and loop (Haunting 3.3, 3.4, 3.7, 6.2)', () => {
  const ROOMS = [new THREE.Vector3(0, 1.1, 0), new THREE.Vector3(4, 1.1, 0), new THREE.Vector3(8, 1.1, 0)];

  function setup() {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'g', { random: () => 0.5 });
    part.update({ visible: true, trait: 'hat', position: ROOMS[0]!, lit: true });
    return { scene, part, group: scene.getObjectByName('guest:g')! };
  }

  it('shows wide eyes, a round mouth and a sweat drop only while frightened', () => {
    const { scene, part } = setup();
    const mouth = scene.getObjectByName('guest-mouth')!;
    const round = scene.getObjectByName('guest-round-mouth')!;
    const sweat = scene.getObjectByName('guest-sweat')!;
    const eyes = scene.getObjectByName('guest-eyes')!;
    expect(part.mood).toBe('calm');
    expect([mouth.visible, round.visible, sweat.visible]).toEqual([true, false, false]);
    part.setMood('frightened');
    expect(part.mood).toBe('frightened');
    expect([mouth.visible, round.visible, sweat.visible]).toEqual([false, true, true]);
    expect(eyes.scale.y).toBeGreaterThan(1);
    part.update({ visible: true, trait: 'hat', position: ROOMS[0]!, lit: false });
    expect(part.mood).toBe('frightened');
    part.setMood('drowsy');
    expect(eyes.scale.y).toBeCloseTo(DROWSY_EYE_SCALE);
    expect([mouth.visible, round.visible, sweat.visible]).toEqual([true, false, false]);
  });

  it('rides the Loop_Ring past every Room, one lap every 3 s, and stops back in its own Room', () => {
    const { part, group } = setup();
    const home = group.position.clone();
    const ring = loopRingCurve(ROOMS, 1.4);
    part.runLoop(ring, 0);
    expect(part.isRunningLoop).toBe(true);
    const visited: number[] = [];
    part.tick(0);
    for (let t = 0; t <= RING_LAP_SECONDS; t += 0.05) {
      part.tick(t);
      for (let i = 0; i < ROOMS.length; i++) {
        if (Math.abs(group.position.x - ROOMS[i]!.x) < 0.3 && !visited.includes(i)) visited.push(i);
      }
    }
    expect(visited.sort()).toEqual([0, 1, 2]);
    // In front of the ring, centred on it.
    expect(group.position.z).toBeCloseTo(1.4 + RING_RIDE_FORWARD);
    part.tick(0);
    const a = group.position.clone();
    part.tick(RING_LAP_SECONDS);
    expect(group.position.distanceTo(a)).toBeLessThan(0.05);
    part.stopLoop();
    expect(part.isRunningLoop).toBe(false);
    expect(group.position.x).toBeCloseTo(home.x);
  });

  it('starts at its phase so Guests spread round the ring', () => {
    const { part, group } = setup();
    const ring = loopRingCurve(ROOMS, 1.4);
    part.runLoop(ring, 0.5);
    part.tick(0);
    const p = ring.getPointAt(0.5);
    expect(group.position.x).toBeCloseTo(p.x);
    expect(group.position.y).toBeCloseTo(p.y - RING_RIDE_DROP);
  });

  it('rides a small ring round a single Loop_Room', () => {
    const { part, group } = setup();
    part.runLoop(loopRingCurve([ROOMS[0]!], 1.4), 0);
    part.tick(0);
    const xs: number[] = [];
    for (let t = 0; t < RING_LAP_SECONDS; t += 0.1) {
      part.tick(t);
      xs.push(group.position.x);
    }
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.5);
    expect(Math.max(...xs.map((x) => Math.abs(x - ROOMS[0]!.x)))).toBeLessThan(1);
  });

  it('keeps the Frightened_Face in place under reduced motion', () => {
    const { part, group } = setup();
    part.setReducedMotion(true);
    const home = group.position.clone();
    part.setMood('frightened');
    part.runLoop(loopRingCurve(ROOMS, 1.4), 0);
    part.tick(0);
    part.tick(1);
    expect(part.isRunningLoop).toBe(false);
    expect(group.position.x).toBeCloseTo(home.x);
    expect(part.mood).toBe('frightened');
    part.sigh();
    part.tick(2);
    expect(group.getObjectByName('body')!.scale.y).toBe(1);
  });

  it('sighs with a droop that returns to full size', () => {
    const { part, group } = setup();
    const body = group.getObjectByName('body')!;
    part.sigh();
    part.tick(0);
    part.tick(0.5);
    expect(body.scale.y).toBeLessThan(1);
    part.tick(1.2);
    expect(body.scale.y).toBe(1);
  });
});
