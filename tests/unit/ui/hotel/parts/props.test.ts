import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PROP_KINDS, createProp } from '../../../../../src/ui/hotel/parts/props';

describe('createProp (Charm 10.3)', () => {
  it('knows all seven kinds', () => {
    expect([...PROP_KINDS].sort()).toEqual(
      ['armchair', 'bathtub', 'bed', 'bookshelf', 'candleTable', 'lamp', 'piano'].sort(),
    );
  });

  for (const kind of PROP_KINDS) {
    describe(kind, () => {
      it('is built from primitive shapes with toon materials and at least one outline', () => {
        const prop = createProp(kind);
        expect(prop.object.name).toBe(`prop:${kind}`);
        let meshes = 0;
        let outlines = 0;
        prop.object.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          meshes++;
          if (m.name === 'outline') {
            outlines++;
            expect((m.material as THREE.Material).side).toBe(THREE.BackSide);
          } else {
            expect(m.material).toBeInstanceOf(THREE.MeshToonMaterial);
          }
          expect(m.geometry.type).not.toBe('TextGeometry');
        });
        expect(meshes).toBeGreaterThan(3);
        expect(outlines).toBeGreaterThan(0);
        prop.dispose();
      });

      it('stands on the floor with a chunky, bounded size', () => {
        const prop = createProp(kind);
        const box = new THREE.Box3().setFromObject(prop.object);
        expect(box.min.y).toBeGreaterThanOrEqual(-0.1);
        expect(box.max.y).toBeLessThanOrEqual(1.5);
        expect(box.max.x - box.min.x).toBeLessThanOrEqual(1.2);
        prop.dispose();
      });

      it('shows dusky tones unlit and full colour lit', () => {
        const prop = createProp(kind);
        const colours = (): string[] => {
          const out: string[] = [];
          prop.object.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh && m.name !== 'outline') out.push((m.material as THREE.MeshToonMaterial).color.getHexString());
          });
          return out;
        };
        const dusky = colours();
        prop.setLit(1);
        expect(colours()).not.toEqual(dusky);
        prop.setLit(0);
        expect(colours()).toEqual(dusky);
        prop.dispose();
      });
    });
  }

  it('gives the lamp and the candle table glow materials, off by default', () => {
    for (const kind of ['lamp', 'candleTable'] as const) {
      const prop = createProp(kind);
      expect(prop.glow.length).toBeGreaterThan(0);
      expect(prop.glow.every((m) => m.emissiveIntensity === 0)).toBe(true);
      prop.dispose();
    }
  });
});
