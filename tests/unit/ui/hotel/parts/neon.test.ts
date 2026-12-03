import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  createNeonOutline,
  NEON_SELECTED,
  NEON_VALUED,
  neonPath,
  selectedBrightness,
} from '../../../../../src/ui/hotel/parts/neon';

const ARCH = { width: 2.4, bottom: -0.95, top: 1.0, rise: 0.7 };

function meshes(scene: THREE.Object3D): { valued: THREE.Mesh; selected: THREE.Mesh } {
  return {
    valued: scene.getObjectByName('neon-valued') as THREE.Mesh,
    selected: scene.getObjectByName('neon-selected') as THREE.Mesh,
  };
}

describe('Neon_Outline (Mansion 9.1 to 9.7)', () => {
  it('follows the arch: up one side, over the top, down the other', () => {
    const path = neonPath(ARCH);
    const start = path.getPoint(0);
    const mid = path.getPoint(0.5);
    const end = path.getPoint(1);
    expect(start.x).toBeCloseTo(ARCH.width / 2);
    expect(start.y).toBeCloseTo(ARCH.bottom);
    expect(end.x).toBeCloseTo(-ARCH.width / 2);
    expect(end.y).toBeCloseTo(ARCH.bottom);
    expect(mid.y).toBeCloseTo(ARCH.top, 1);
  });

  it('shows nothing when off, the thin line when valued and the thick one when selected', () => {
    const scene = new THREE.Scene();
    const neon = createNeonOutline(scene, ARCH);
    const m = meshes(scene);
    expect([m.valued.visible, m.selected.visible]).toEqual([false, false]);
    expect(neon.brightness).toBe(0);
    neon.setMode('valued');
    expect([m.valued.visible, m.selected.visible]).toEqual([true, false]);
    expect(neon.radius).toBe(NEON_VALUED.radius);
    expect(neon.brightness).toBe(NEON_VALUED.brightness);
    neon.setMode('selected');
    expect([m.valued.visible, m.selected.visible]).toEqual([false, true]);
    expect(neon.radius).toBe(NEON_SELECTED.radius);
  });

  it('selected is thicker and brighter than valued (not by colour alone)', () => {
    expect(NEON_SELECTED.radius).toBeGreaterThan(NEON_VALUED.radius);
    expect(NEON_SELECTED.brightness).toBeGreaterThan(NEON_VALUED.brightness);
    const scene = new THREE.Scene();
    createNeonOutline(scene, ARCH);
    const m = meshes(scene);
    expect((m.selected.geometry as THREE.TubeGeometry).parameters.radius).toBeGreaterThan(
      (m.valued.geometry as THREE.TubeGeometry).parameters.radius,
    );
  });

  it('uses a light-source material that blooms', () => {
    const scene = new THREE.Scene();
    const neon = createNeonOutline(scene, ARCH);
    neon.setMode('valued');
    const mat = meshes(scene).valued.material as THREE.MeshBasicMaterial;
    expect(mat.toneMapped).toBe(false);
    expect(Math.max(mat.color.r, mat.color.g, mat.color.b)).toBeGreaterThan(1);
  });

  it('pulses slowly and softly while selected, at 0.8 Hz', () => {
    const values = Array.from({ length: 50 }, (_, i) => selectedBrightness(i * 0.05, false));
    expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(0.2);
    expect(Math.min(...values)).toBeGreaterThan(NEON_VALUED.brightness);
    expect(selectedBrightness(0.3, false)).toBeCloseTo(selectedBrightness(0.3 + 1 / NEON_SELECTED.pulseHz, false));
    const scene = new THREE.Scene();
    const neon = createNeonOutline(scene, ARCH);
    neon.setMode('selected');
    neon.tick(0);
    const a = neon.brightness;
    neon.tick(0.6);
    expect(neon.brightness).not.toBeCloseTo(a);
  });

  it('does not pulse under reduced motion', () => {
    expect(selectedBrightness(0.3, true)).toBe(NEON_SELECTED.brightness);
    const scene = new THREE.Scene();
    const neon = createNeonOutline(scene, ARCH);
    neon.setReducedMotion(true);
    neon.setMode('selected');
    for (const t of [0, 0.3, 0.6, 0.9]) {
      neon.tick(t);
      expect(neon.brightness).toBe(NEON_SELECTED.brightness);
    }
  });

  it('rebuilds wider for a wider arch and removes itself on dispose', () => {
    const scene = new THREE.Scene();
    const neon = createNeonOutline(scene, ARCH);
    neon.setMode('valued');
    neon.setArch({ ...ARCH, width: 7 });
    expect(neon.width).toBe(7);
    const box = new THREE.Box3().setFromObject(meshes(scene).valued);
    expect(box.max.x - box.min.x).toBeGreaterThan(6.9);
    expect(meshes(scene).valued.visible).toBe(true);
    neon.dispose();
    expect(scene.getObjectByName('neon-outline')).toBeUndefined();
  });
});
