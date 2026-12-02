import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createSignPart, signBrightness, SIGN_PULSE_SECONDS, SIGN_TEXT } from '../../../../../src/ui/hotel/parts/sign';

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

describe('signBrightness', () => {
  it('is a soft 4 second pulse between 0.75 and 1 with no sudden jumps', () => {
    let min = 1;
    let max = 0;
    let prev = signBrightness(0);
    for (let i = 1; i <= 800; i++) {
      const b = signBrightness(i / 100);
      expect(b).toBeGreaterThanOrEqual(0.75);
      expect(b).toBeLessThanOrEqual(1);
      expect(Math.abs(b - prev)).toBeLessThan(0.02); // never a flicker
      prev = b;
      min = Math.min(min, b);
      max = Math.max(max, b);
    }
    expect(max - min).toBeGreaterThan(0.2);
    expect(signBrightness(0)).toBeCloseTo(signBrightness(SIGN_PULSE_SECONDS), 6);
    expect(signBrightness(1)).toBeCloseTo(1, 6); // peak a quarter of the way through the 4 s cycle
  });
});

describe('createSignPart', () => {
  beforeEach(() => {
    painted.length = 0;
    installFakeDocument();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('paints "CELL 13" in the heading font and adds a sign to the scene', () => {
    const scene = new THREE.Scene();
    createSignPart(scene, new THREE.Vector3(0, 5, 0));
    expect(scene.getObjectByName('sign')).toBeDefined();
    expect(SIGN_TEXT).toBe('CELL 13');
    expect(painted[0]?.text).toBe('CELL 13');
    expect(painted[0]?.font).toContain('IM Fell English');
  });

  it('has a gold trim of four frame bars around the panel', () => {
    const scene = new THREE.Scene();
    createSignPart(scene, new THREE.Vector3());
    const gold = new THREE.Color(0xf2c14e);
    let bars = 0;
    scene.getObjectByName('sign')!.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && (m.material as THREE.MeshToonMaterial).color?.equals(gold)) bars += 1;
    });
    expect(bars).toBe(4);
  });

  it('pulses softly from load and never dips below 0.75', () => {
    const part = createSignPart(new THREE.Scene(), new THREE.Vector3());
    const seen = new Set<number>();
    for (let t = 0; t < 5; t += 0.05) {
      part.tick(t);
      seen.add(Math.round(part.brightness * 100));
      expect(part.brightness).toBeGreaterThanOrEqual(0.75);
    }
    expect(seen.size).toBeGreaterThan(10);
  });

  it('holds steady at full brightness under reduced motion', () => {
    const part = createSignPart(new THREE.Scene(), new THREE.Vector3());
    part.setReducedMotion(true);
    for (let t = 0; t < 5; t += 0.05) {
      part.tick(t);
      expect(part.brightness).toBe(1);
    }
  });

  it('removes the sign on dispose', () => {
    const scene = new THREE.Scene();
    const part = createSignPart(scene, new THREE.Vector3());
    part.dispose();
    expect(scene.getObjectByName('sign')).toBeUndefined();
  });
});
