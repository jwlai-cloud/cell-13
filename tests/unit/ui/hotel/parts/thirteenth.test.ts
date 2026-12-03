import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  createThirteenthPart,
  PLATE_TEXT,
  SHUTTER_OPEN_ANGLE,
  THIRTEENTH_HEIGHT,
  THIRTEENTH_LIGHT,
  THIRTEENTH_SCALE,
  THIRTEENTH_WIDTH,
} from '../../../../../src/ui/hotel/parts/thirteenth';
import { UNFOLD_SECONDS } from '../../../../../src/ui/hotel/finale';
import { PALETTE } from '../../../../../src/ui/hotel/palette';
import { createFakeDocument, type Painted } from '../fakeCanvas';

// Fake browser API only: canvases whose 2D context records the text painted on them.
const painted: Painted[] = [];

beforeEach(() => {
  painted.length = 0;
  vi.stubGlobal('document', createFakeDocument(painted));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function make() {
  const parent = new THREE.Group();
  const base = new THREE.Vector3(4.5, 8, -0.2);
  const part = createThirteenthPart(parent, { base });
  return { parent, part, base };
}

describe('Thirteenth_Room', () => {
  it('starts hidden, with the light off', () => {
    const { part } = make();
    expect(part.amount).toBe(0);
    expect(part.visible).toBe(false);
    expect(part.light.intensity).toBe(0);
  });

  it('has gold walls and a warm light', () => {
    const { part } = make();
    expect(part.wallColor).toBe(PALETTE.gold);
    expect(part.light.color.getHex()).toBe(0xffd27a);
    part.open();
    expect(part.light.intensity).toBe(THIRTEENTH_LIGHT);
  });

  it('paints a brass plate with the text "13" on a canvas texture', () => {
    const { part, parent } = make();
    expect(PLATE_TEXT).toBe('13');
    expect(part.plateText).toBe('13');
    expect(painted.map((p) => p.text)).toContain('13');
    const plate = parent.getObjectByName('thirteenth-plate') as THREE.Mesh;
    const mat = plate.material as THREE.MeshBasicMaterial;
    expect(mat.map).toBeInstanceOf(THREE.CanvasTexture);
  });

  it('unfolds over 1.2 s: grows from hidden to fully open and never overshoots the light', () => {
    const { part, parent } = make();
    part.unfold(0);
    expect(part.visible).toBe(false);
    part.unfold(UNFOLD_SECONDS / 2);
    expect(part.visible).toBe(true);
    expect(part.amount).toBeGreaterThan(0.2);
    expect(part.amount).toBeLessThan(0.8);
    part.unfold(UNFOLD_SECONDS);
    expect(part.amount).toBe(1);
    const body = parent.getObjectByName('thirteenth-body')!;
    expect(body.scale.x).toBeCloseTo(THIRTEENTH_SCALE, 5);
    expect(body.scale.y).toBeCloseTo(THIRTEENTH_SCALE, 5);
    expect(part.light.intensity).toBe(THIRTEENTH_LIGHT);
    part.unfold(UNFOLD_SECONDS + 5);
    expect(part.amount).toBe(1);
  });

  it('open() shows the end state at once and close() hides it again', () => {
    const { part } = make();
    part.open();
    expect(part.amount).toBe(1);
    expect(part.visible).toBe(true);
    part.close();
    expect(part.amount).toBe(0);
    expect(part.visible).toBe(false);
    expect(part.light.intensity).toBe(0);
  });

  it('sits at its base, above the Sign, with its size reported', () => {
    const { part, base } = make();
    expect(part.object.position.equals(base)).toBe(true);
    expect(part.size).toEqual({ width: THIRTEENTH_WIDTH, height: THIRTEENTH_HEIGHT });
  });

  it('gives each Guest its own spot in front of the room, left to right, inside its width', () => {
    const { part, base } = make();
    const anchors = [0, 1, 2].map((i) => part.guestAnchor(i, 3));
    expect(anchors[0]!.x).toBeLessThan(anchors[1]!.x);
    expect(anchors[1]!.x).toBeLessThan(anchors[2]!.x);
    expect(anchors[1]!.x).toBeCloseTo(base.x, 5);
    for (const a of anchors) {
      expect(Math.abs(a.x - base.x)).toBeLessThan(THIRTEENTH_WIDTH / 2);
      expect(a.y).toBeGreaterThanOrEqual(base.y);
      expect(a.z).toBeGreaterThan(base.z);
    }
    expect(part.guestAnchor(0, 1).x).toBeCloseTo(base.x, 5);
    expect(part.guestAnchor(9, 3).x).toBe(anchors[2]!.x);
  });

  it('removes its group from the parent on dispose', () => {
    const { parent, part } = make();
    expect(parent.getObjectByName('thirteenth-room')).toBeDefined();
    part.dispose();
    expect(parent.getObjectByName('thirteenth-room')).toBeUndefined();
  });
});

describe('Thirteenth_Room behind the central Dormer shutters (Mansion 3.10)', () => {
  const shutters = (parent: THREE.Object3D): THREE.Object3D[] => {
    const out: THREE.Object3D[] = [];
    parent.traverse((o) => {
      if (o.name === 'thirteenth-shutter') out.push(o);
    });
    return out;
  };

  it('shows two closed wooden shutters while the room is hidden', () => {
    const { parent, part } = make();
    const leaves = shutters(parent);
    expect(leaves).toHaveLength(2);
    expect(part.shutterAngle).toBe(0);
    for (const l of leaves) expect(Math.abs(l.rotation.y)).toBe(0);
    // The shutters stay on the Dormer: the part's root is shown, only the room behind them is hidden.
    expect(part.object.visible).toBe(true);
    expect(part.visible).toBe(false);
  });

  it('swings the shutters open outward over the 1.2 s unfold and fades in the plate and light', () => {
    const { parent, part } = make();
    const plate = parent.getObjectByName('thirteenth-plate') as THREE.Mesh;
    const plateMat = plate.material as THREE.MeshBasicMaterial;
    part.unfold(UNFOLD_SECONDS / 2);
    expect(part.shutterAngle).toBeGreaterThan(0);
    expect(part.shutterAngle).toBeLessThan(SHUTTER_OPEN_ANGLE);
    expect(plateMat.opacity).toBeGreaterThan(0);
    expect(plateMat.opacity).toBeLessThan(1);
    part.unfold(UNFOLD_SECONDS);
    expect(part.shutterAngle).toBeCloseTo(SHUTTER_OPEN_ANGLE, 9);
    const [left, right] = shutters(parent);
    // Mirror swings: the left leaf turns one way, the right the other, both toward the viewer.
    expect(left!.rotation.y).toBeCloseTo(-SHUTTER_OPEN_ANGLE, 9);
    expect(right!.rotation.y).toBeCloseTo(SHUTTER_OPEN_ANGLE, 9);
    expect(plateMat.opacity).toBe(1);
    expect(part.light.intensity).toBe(THIRTEENTH_LIGHT);
  });

  it('opens at once with open() (reduced motion end state) and shuts again with close()', () => {
    const { part } = make();
    part.open();
    expect(part.shutterAngle).toBeCloseTo(SHUTTER_OPEN_ANGLE, 9);
    part.close();
    expect(part.shutterAngle).toBe(0);
  });

  it('takes the size of the Dormer opening it is given', () => {
    const parent = new THREE.Group();
    const part = createThirteenthPart(parent, { base: new THREE.Vector3(), width: 2, height: 1.1 });
    expect(part.size).toEqual({ width: 2, height: 1.1 });
    for (const i of [0, 1, 2]) expect(Math.abs(part.guestAnchor(i, 3).x)).toBeLessThan(1);
  });
});
