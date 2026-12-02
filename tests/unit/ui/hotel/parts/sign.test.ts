import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createSignPart, signBrightness, SIGN_TEXT } from '../../../../../src/ui/hotel/parts/sign';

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
  it('stays within 0.1 to 1 and dips visibly within 5 seconds', () => {
    let min = 1;
    let max = 0;
    for (let i = 0; i <= 500; i++) {
      const b = signBrightness(i / 100);
      expect(b).toBeGreaterThanOrEqual(0.1);
      expect(b).toBeLessThanOrEqual(1);
      min = Math.min(min, b);
      max = Math.max(max, b);
    }
    expect(max - min).toBeGreaterThan(0.4);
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

  it('flickers from load', () => {
    const part = createSignPart(new THREE.Scene(), new THREE.Vector3());
    const seen = new Set<number>();
    for (let t = 0; t < 5; t += 0.05) {
      part.tick(t);
      seen.add(Math.round(part.brightness * 100));
    }
    expect(seen.size).toBeGreaterThan(10);
    expect(Math.min(...seen)).toBeLessThan(60);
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
