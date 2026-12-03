import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  createRoomPart,
  flickerFactor,
  glowIntensity,
  roomWorldPosition,
  variantForSlot,
  duskColor,
  litColor,
  plateText,
  WALLPAPERS,
  ROOM_DEPTH,
  ROOM_SPACING_X,
  ROOM_SPACING_Y,
  ROOM_WIDTH,
  WIDEN_SECONDS,
  roomWidthForSlots,
  archHole,
  ARCH_DEPTH,
  ARCH_RISE,
  PLATE_Y,
  ROOM_HEIGHT,
  ROOM_LIGHT_DISTANCE,
  ROOM_LIGHT_INTENSITY,
  CURTAIN_INSET,
} from '../../../../../src/ui/hotel/parts/room';
import { PALETTE, relativeLuminance } from '../../../../../src/ui/hotel/palette';
import { createFakeDocument, type Painted } from '../fakeCanvas';

// Fake browser API only: a canvas whose 2D context records the text it paints.
const painted: Painted[] = [];

function colorDistance(a: THREE.Color, b: THREE.Color): number {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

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

function toonMaterials(scene: THREE.Scene): THREE.MeshToonMaterial[] {
  // Only materials with a non-black emissive colour take part (the others keep the default intensity 1).
  const set = new Set<THREE.MeshToonMaterial>();
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.material instanceof THREE.MeshToonMaterial && m.material.emissive.getHex() !== 0) set.add(m.material);
  });
  return [...set];
}

describe('glowIntensity', () => {
  it('is 0 for value 0 and for negative values', () => {
    expect(glowIntensity(0)).toBe(0);
    expect(glowIntensity(-5)).toBe(0);
  });

  it('is at least 1.5 times larger at 999 than at 1', () => {
    expect(glowIntensity(999)).toBeGreaterThanOrEqual(1.5 * glowIntensity(1));
  });

  it('never decreases from 1 to 999', () => {
    let prev = glowIntensity(1);
    for (let v = 2; v <= 999; v++) {
      const cur = glowIntensity(v);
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

  const unlit = { roomId: 'r', lit: false, value: 0, seats: 0 };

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

  it('uses no TextGeometry, only primitive shapes (and the extruded Arch_Opening frame and its Neon_Outline tube)', () => {
    const allowed = new Set([
      'BoxGeometry',
      'RoundedBoxGeometry',
      'CylinderGeometry',
      'PlaneGeometry',
      'SphereGeometry',
      'ConeGeometry',
      'ExtrudeGeometry',
      'TubeGeometry',
    ]);
    for (let index = 0; index < 8; index++) {
      const scene = new THREE.Scene();
      createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1', variant: variantForSlot(index) });
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) expect(allowed.has(o.geometry.type), o.geometry.type).toBe(true);
      });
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

  it('furnishes an Empty_Slot unlit, with its Cell address and no Room eyes (Charm 7.4)', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'empty-C3', roomWorldPosition(2, 2), { cellName: 'C3', empty: true });
    const group = scene.getObjectByName('room:empty-C3')!;
    expect(painted.some((p) => p.text === 'C3')).toBe(true);
    expect(group.getObjectByName('eyes:empty-C3')).toBeUndefined();
    let meshes = 0;
    group.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes++;
    });
    expect(meshes).toBeGreaterThan(20); // furnished: walls, floor and props
    for (const l of lights(scene)) expect(l.intensity).toBe(0); // unlit
    part.tick(1);
    expect(group.getObjectByName('eyes:empty-C3')).toBeUndefined();
    part.dispose();
  });

  it('shows different props in different variants', () => {
    const counts = new Set<number>();
    for (let index = 0; index < 8; index++) {
      const scene = new THREE.Scene();
      createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1', variant: variantForSlot(index) });
      let n = 0;
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) n++;
      });
      counts.add(n);
    }
    expect(counts.size).toBeGreaterThan(1);
  });

  it('shows the Wallpaper dusky while unlit and warm while lit', () => {
    const scene = new THREE.Scene();
    const variant = variantForSlot(0);
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1', variant });
    const walls = toonMaterials(scene).filter((m) => m.emissive.getHex() === variant.wallpaper);
    expect(walls.length).toBeGreaterThan(0);
    expect(walls[0]!.color.getHex()).toBe(duskColor(variant.wallpaper).getHex());
    expect(walls.every((m) => m.emissiveIntensity === 0)).toBe(true);
    part.update({ roomId: 'r', lit: true, value: 50, seats: 0 });
    expect(walls.every((m) => m.emissiveIntensity > 0)).toBe(true);
    expect(walls[0]!.color.getHex()).toBe(litColor(variant.wallpaper).getHex());
    part.update(unlit);
    expect(walls.every((m) => m.emissiveIntensity === 0)).toBe(true);
    expect(walls[0]!.color.getHex()).toBe(duskColor(variant.wallpaper).getHex());
  });

  it('pulls unlit colours toward unlit teal and lit colours toward amber (Mansion 2.4, 2.5)', () => {
    const dusk = new THREE.Color(PALETTE.unlitTeal);
    const orange = new THREE.Color(PALETTE.amber);
    for (const color of WALLPAPERS) {
      const own = new THREE.Color(color);
      const d = duskColor(color);
      const l = litColor(color);
      // Closer to the dusk than the original colour is, and the lit colour is redder than the dusky one.
      expect(colorDistance(d, dusk)).toBeLessThan(colorDistance(own, dusk) + 1e-9);
      expect(colorDistance(l, orange)).toBeLessThan(colorDistance(own, orange) + 1e-9);
      expect(l.r).toBeGreaterThan(d.r);
    }
  });

  it('shows the Cell value on the door plate while lit (Level 3: the numbers that flow)', () => {
    expect(plateText('A1', 4, true)).toBe('A1\u00b74');
    expect(plateText('B2', 20, true)).toBe('B2\u00b720');
    expect(plateText('B2', 0, false)).toBe('B2');
    expect(plateText('B2', 5, false)).toBe('B2');
    painted.length = 0;
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    part.update({ roomId: 'r', lit: true, value: 4, seats: 0 });
    expect(painted.some((p) => p.text === 'A1\u00b74')).toBe(true);
    painted.length = 0;
    const empty = createRoomPart(scene, 'e', roomWorldPosition(1, 0), { cellName: 'B1', empty: true });
    empty.update({ roomId: 'e', lit: true, value: 9, seats: 0 });
    expect(painted.some((p) => p.text.includes('\u00b7'))).toBe(false);
  });

  it('keeps every unlit colour above the luminance floor (Charm 10.5)', () => {
    for (const color of [...WALLPAPERS, PALETTE.gold]) {
      expect(relativeLuminance(duskColor(color).getHex())).toBeGreaterThanOrEqual(0.03);
    }
  });

  it('fades a warm glow in with the light and out when dark', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    part.setReducedMotion(true); // value changes show at once (the 0.4 s easing is tested below)
    const glows: THREE.MeshBasicMaterial[] = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.material instanceof THREE.MeshBasicMaterial && m.material.blending === THREE.AdditiveBlending) glows.push(m.material);
    });
    expect(glows.length).toBeGreaterThan(0);
    expect(glows.every((g) => g.opacity === 0)).toBe(true);
    part.update({ roomId: 'r', lit: true, value: 1, seats: 0 });
    const low = glows[0]!.opacity;
    expect(low).toBeGreaterThan(0);
    part.update({ roomId: 'r', lit: true, value: 999, seats: 0 });
    expect(glows[0]!.opacity).toBeGreaterThan(low);
    part.update(unlit);
    expect(glows.every((g) => g.opacity === 0)).toBe(true);
  });

  it('glows the lamp and candles only while lit, and more at 999 than at 1 (Charm 10.4, 10.6)', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1', variant: variantForSlot(0) });
    part.setReducedMotion(true); // value changes show at once (the 0.4 s easing is tested below)
    const glowing = (): THREE.MeshToonMaterial[] =>
      toonMaterials(scene).filter((m) => m.emissive.getHex() === PALETTE.amber || m.emissive.getHex() === PALETTE.amberDeep);
    expect(glowing().length).toBeGreaterThan(0);
    expect(glowing().every((m) => m.emissiveIntensity === 0)).toBe(true);
    part.update({ roomId: 'r', lit: true, value: 1, seats: 0 });
    const low = Math.max(...glowing().map((m) => m.emissiveIntensity));
    expect(low).toBeGreaterThan(0);
    part.update({ roomId: 'r', lit: true, value: 999, seats: 0 });
    expect(Math.max(...glowing().map((m) => m.emissiveIntensity))).toBeGreaterThan(low);
    part.update(unlit);
    expect(glowing().every((m) => m.emissiveIntensity === 0)).toBe(true);
  });

  it('has no point light unless the Hotel asks for one, and casts no shadow', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    expect(lights(scene)).toHaveLength(0);
    expect(part.light).toBeNull();
    scene.traverse((o) => expect(o.castShadow).toBe(false));
  });

  it('owns one amber point light that follows the lamp and goes out with the haunt (Mansion 4.1, 4.2)', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1', pointLight: true });
    part.setReducedMotion(true);
    expect(lights(scene)).toHaveLength(1);
    const light = part.light!;
    expect(light.color.getHex()).toBe(PALETTE.amber);
    expect(light.distance).toBe(ROOM_LIGHT_DISTANCE);
    expect(light.decay).toBe(2);
    expect(light.castShadow).toBe(false);
    expect(light.intensity).toBe(0);
    part.update({ roomId: 'r', lit: true, value: 1, seats: 0 });
    const low = light.intensity;
    expect(low).toBeGreaterThan(0);
    part.update({ roomId: 'r', lit: true, value: 999, seats: 0 });
    expect(light.intensity).toBeGreaterThan(low);
    expect(light.intensity).toBeLessThanOrEqual(ROOM_LIGHT_INTENSITY);
    part.setHaunted(1, 1);
    expect(light.intensity).toBe(0);
    part.setHaunted(0, 0);
    expect(light.intensity).toBeGreaterThan(0);
    part.update(unlit);
    expect(light.intensity).toBe(0);
    // Only the intensity ever changed: still exactly one light, the same object.
    expect(lights(scene)).toEqual([light]);
  });

  it('paints wine damask wallpaper and red velvet curtains while lit, teal-blue while unlit (Mansion 2.4, 2.5)', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1', variant: variantForSlot(0) });
    part.setReducedMotion(true);
    expect(WALLPAPERS).toContain(PALETTE.wineLit);
    for (const w of WALLPAPERS) expect([PALETTE.wine, PALETTE.wineLit]).toContain(w);
    const wall = toonMaterials(scene).find((m) => m.emissive.getHex() === variantForSlot(0).wallpaper)!;
    expect(wall.map).not.toBeNull();
    const curtains: THREE.Mesh[] = [];
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh && o.name === 'curtain') curtains.push(o);
    });
    expect(curtains).toHaveLength(2);
    const cloth = curtains[0]!.material as THREE.MeshToonMaterial;
    const teal = new THREE.Color(PALETTE.unlitTeal);
    const velvet = new THREE.Color(PALETTE.velvet);
    expect(cloth.color.getHex()).toBe(duskColor(PALETTE.velvet).getHex());
    expect(colorDistance(wall.color, teal)).toBeLessThan(colorDistance(wall.color, new THREE.Color(PALETTE.wineLit)));
    part.update({ roomId: 'r', lit: true, value: 5, seats: 0 });
    expect(cloth.color.getHex()).toBe(litColor(PALETTE.velvet).getHex());
    expect(colorDistance(cloth.color, velvet)).toBeLessThan(colorDistance(cloth.color, teal));
    expect(wall.color.r).toBeGreaterThan(wall.color.b);
    // Unlit is clearly dimmer than lit but stays above the luminance floor.
    const litLum = relativeLuminance(wall.color.getHex());
    part.update(unlit);
    const unlitLum = relativeLuminance(wall.color.getHex());
    expect(unlitLum).toBeGreaterThanOrEqual(0.03);
    expect(wall.color.b).toBeGreaterThan(wall.color.r);
    expect(litLum).not.toBe(unlitLum);
  });

  it('keeps the curtains at the arch sides when the Room widens', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(1, 0), { cellName: 'B1' });
    part.setReducedMotion(true);
    part.setWidthSlots(3);
    const xs: number[] = [];
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh && o.name === 'curtain') xs.push(Math.abs(o.position.x));
    });
    expect(xs).toHaveLength(2);
    for (const x of xs) expect(x).toBeCloseTo(roomWidthForSlots(3) / 2 - CURTAIN_INSET, 6);
  });

  it('flickers while lit and holds steady under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    part.update({ roomId: 'r', lit: true, value: 50, seats: 0 });
    const total = (): number => toonMaterials(scene).reduce((sum, m) => sum + m.emissiveIntensity, 0);
    const base = total();
    const seen = new Set<number>();
    for (let t = 0; t < 2; t += 0.1) {
      part.tick(t);
      seen.add(total());
    }
    expect(seen.size).toBeGreaterThan(1);
    part.setReducedMotion(true);
    expect(total()).toBeCloseTo(base, 9);
    part.tick(1.234);
    expect(total()).toBeCloseTo(base, 9);
  });

  it('does not flicker an unlit room', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    part.update(unlit);
    part.tick(5);
    expect(toonMaterials(scene).every((m) => m.emissiveIntensity === 0)).toBe(true);
  });

  it('gives each slot a Wallpaper from the Palette and 1 to 3 fallback Props from its Room_Set, deterministically (Charm 10.1, 10.2, 10.8; Mansion 7.7)', () => {
    for (let index = 0; index < 36; index++) {
      const v = variantForSlot(index);
      expect(WALLPAPERS).toContain(v.wallpaper);
      expect(v.props.length).toBeGreaterThanOrEqual(1);
      expect(v.props.length).toBeLessThanOrEqual(3);
      expect(variantForSlot(index)).toEqual(v);
    }
    expect(new Set(Array.from({ length: 36 }, (_, i) => variantForSlot(i).wallpaper)).size).toBeGreaterThan(1);
    expect(new Set(Array.from({ length: 36 }, (_, i) => variantForSlot(i).props.join())).size).toBeGreaterThan(1);
  });

  it('puts one prop group per Prop in the room', () => {
    for (let index = 0; index < 8; index++) {
      const scene = new THREE.Scene();
      const v = variantForSlot(index);
      createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1', variant: v });
      const groups: string[] = [];
      scene.traverse((o) => {
        if (o.name.startsWith('prop:')) groups.push(o.name);
      });
      expect(groups).toEqual(v.props.map((k) => `prop:${k}`));
    }
  });

  it('removes everything from the scene on dispose', () => {
    const scene = new THREE.Scene();
    const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
    part.dispose();
    expect(scene.getObjectByName('room:r')).toBeUndefined();
  });

  describe('value and invalid-input answers (Charm 13)', () => {
    const lit = (value: number) => ({ roomId: 'r', lit: true, value, seats: 0 });
    const glowTotal = (scene: THREE.Scene): number => toonMaterials(scene).reduce((sum, m) => sum + m.emissiveIntensity, 0);

    it('bounces on the next tick and settles back to scale 1 within 0.5 s, keeping volume', () => {
      const scene = new THREE.Scene();
      const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
      const group = scene.getObjectByName('room:r')!;
      part.bounce();
      part.tick(10);
      part.tick(10.1);
      expect(group.scale.y).not.toBe(1);
      expect(group.scale.x * group.scale.y * group.scale.z).toBeCloseTo(1, 9);
      part.tick(10.6);
      expect(group.scale.toArray()).toEqual([1, 1, 1]);
    });

    it('pops the lamp glow from small to full size within 0.5 s', () => {
      const scene = new THREE.Scene();
      const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
      const spill = scene.getObjectByName('spill')!;
      part.popLamp();
      part.tick(1);
      expect(spill.scale.x).toBeLessThan(1);
      part.tick(1.7);
      expect(spill.scale.x).toBe(1);
    });

    it('eases the glow to a new value over 0.4 s while the Room stays lit', () => {
      const scene = new THREE.Scene();
      const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
      part.update(lit(1));
      const before = glowTotal(scene);
      part.update(lit(999)); // no jump yet
      expect(glowTotal(scene)).toBeCloseTo(before, 9);
      part.tick(5);
      part.tick(5.2);
      const mid = glowTotal(scene);
      expect(mid).toBeGreaterThan(before);
      part.tick(5.5);
      part.setReducedMotion(true);
      const done = glowTotal(scene);
      expect(done).toBeGreaterThan(mid);
      const fresh = new THREE.Scene();
      const direct = createRoomPart(fresh, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
      direct.update(lit(999));
      direct.setReducedMotion(true);
      expect(done).toBeCloseTo(glowTotal(fresh), 9);
    });

    it('shows the end state at once under reduced motion: no bounce, no pop, no easing', () => {
      const scene = new THREE.Scene();
      const part = createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
      const group = scene.getObjectByName('room:r')!;
      part.setReducedMotion(true);
      part.update(lit(1));
      part.bounce();
      part.popLamp();
      part.tick(1);
      part.tick(1.1);
      expect(group.scale.toArray()).toEqual([1, 1, 1]);
      expect(scene.getObjectByName('spill')!.scale.x).toBe(1);
      const before = glowTotal(scene);
      part.update(lit(999));
      expect(glowTotal(scene)).toBeGreaterThan(before);
    });
  });

  describe('Arch_Opening (Mansion 3.8)', () => {
    const archMeshes = (scene: THREE.Scene): THREE.Mesh[] => {
      const arch = scene.getObjectByName('arch-opening')!;
      return arch.children.filter((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh[];
    };

    it('frames the open front with a dark wood arch and a brass inner edge', () => {
      const scene = new THREE.Scene();
      createRoomPart(scene, 'r', roomWorldPosition(1, 1), { cellName: 'B2' });
      const arch = scene.getObjectByName('arch-opening')!;
      expect(arch.position.z).toBeCloseTo(ROOM_DEPTH / 2, 9);
      const [frame, ring] = archMeshes(scene);
      expect(frame!.name).toBe('arch-frame');
      expect(ring!.name).toBe('arch-brass');
      expect(frame!.geometry.type).toBe('ExtrudeGeometry');
      expect((frame!.material as THREE.MeshToonMaterial).color.getHex()).toBe(PALETTE.woodDark);
      expect((ring!.material as THREE.MeshToonMaterial).color.getHex()).toBe(PALETTE.brass);
      frame!.geometry.computeBoundingBox();
      const bb = frame!.geometry.boundingBox!;
      expect(bb.max.z - bb.min.z).toBeCloseTo(ARCH_DEPTH, 6);
      // The frame covers the Slot front, a little wider than the Room.
      expect(bb.max.x - bb.min.x).toBeGreaterThan(ROOM_WIDTH);
    });

    it('has a rounded arch top, not a square opening', () => {
      const hole = archHole(ROOM_WIDTH);
      expect(hole.rise).toBe(ARCH_RISE);
      expect(hole.rise).toBeGreaterThan(0.3);
      expect(hole.width).toBeLessThan(ROOM_WIDTH);
      expect(hole.top).toBeLessThanOrEqual(ROOM_HEIGHT / 2);
      // The hole is a shape with a hole: the frame has vertices on the elliptical top, between the corners.
      const scene = new THREE.Scene();
      createRoomPart(scene, 'r', roomWorldPosition(0, 0), { cellName: 'A1' });
      const frame = archMeshes(scene)[0]!;
      const pos = frame.geometry.getAttribute('position');
      let onCurve = 0;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        if (Math.abs(x) < hole.width / 2 - 0.1 && y > hole.top - hole.rise + 0.05 && y < hole.top + 0.001) onCurve++;
      }
      expect(onCurve).toBeGreaterThan(4);
    });

    it('rebuilds the arch (not stretches it) as the Room widens, and back', () => {
      const scene = new THREE.Scene();
      const part = createRoomPart(scene, 'r', roomWorldPosition(1, 1), { cellName: 'B2' });
      expect(part.archWidth).toBeCloseTo(archHole(ROOM_WIDTH).width, 9);
      part.setReducedMotion(true);
      part.setWidthSlots(3);
      expect(part.archWidth).toBeCloseTo(archHole(roomWidthForSlots(3)).width, 9);
      expect(scene.getObjectByName('arch-opening')!.scale.x).toBe(1);
      part.setWidthSlots(1);
      expect(part.archWidth).toBeCloseTo(archHole(ROOM_WIDTH).width, 9);
      expect(archMeshes(scene)).toHaveLength(2);
    });

    it('gives an Empty_Slot an arch too', () => {
      const scene = new THREE.Scene();
      createRoomPart(scene, 'e', roomWorldPosition(0, 1), { cellName: 'A2', empty: true });
      expect(scene.getObjectByName('arch-opening')).toBeDefined();
    });

    it('lifts the door plate clear of the floor, in front of the arch frame', () => {
      expect(PLATE_Y - (-ROOM_HEIGHT / 2)).toBeGreaterThanOrEqual(0.5);
      expect(PLATE_Y).toBeLessThan(0);
    });
  });

  describe('widening for a SUM (Charm 20.8)', () => {
    const sideWalls = (scene: THREE.Scene): number[] => {
      const group = scene.getObjectByName('room:r')!;
      return group.children
        .filter((c) => (c as THREE.Mesh).isMesh && Math.abs(c.position.x) > 1)
        .map((c) => c.position.x);
    };

    it('is one Slot wide at first and widens to the span at t = 1', () => {
      const scene = new THREE.Scene();
      const part = createRoomPart(scene, 'r', roomWorldPosition(1, 1), { cellName: 'B2' });
      expect(part.widthNow).toBe(1);
      part.setWidthSlots(3);
      expect(part.targetSlots).toBe(3);
      part.tick(10); // t = 0: the animation starts, nothing has moved
      expect(part.widthNow).toBeCloseTo(1, 6);
      part.tick(10 + 0.35);
      expect(part.widthNow).toBeGreaterThan(1);
      expect(part.widthNow).toBeLessThan(3);
      part.tick(10 + WIDEN_SECONDS);
      expect(part.widthNow).toBeCloseTo(3, 6);
      expect(roomWidthForSlots(3)).toBeCloseTo(ROOM_WIDTH + 2 * ROOM_SPACING_X, 9);
      const walls = sideWalls(scene);
      // The side walls move out with the Room (inset by half their thickness). The Spec 2 gold front strips
      // are gone; the Arch_Opening frame (Mansion task 2) replaces them and is rebuilt for the new width.
      expect(Math.max(...walls)).toBeCloseTo(roomWidthForSlots(3) / 2 - 0.05, 6);
      expect(part.archWidth).toBeCloseTo(archHole(roomWidthForSlots(3)).width, 6);
    });

    it('narrows back to one Slot', () => {
      const scene = new THREE.Scene();
      const part = createRoomPart(scene, 'r', roomWorldPosition(1, 1), { cellName: 'B2' });
      part.setWidthSlots(3);
      part.tick(1);
      part.tick(1 + WIDEN_SECONDS);
      part.setWidthSlots(1);
      part.tick(5);
      part.tick(5 + WIDEN_SECONDS);
      expect(part.widthNow).toBeCloseTo(1, 6);
    });

    it('shows the widened Room at once under reduced motion', () => {
      const scene = new THREE.Scene();
      const part = createRoomPart(scene, 'r', roomWorldPosition(1, 1), { cellName: 'B2' });
      part.setReducedMotion(true);
      part.setWidthSlots(3);
      expect(part.widthNow).toBe(3);
    });

    it('puts every seat inside the widened Room, left to right, spaced one Slot apart', () => {
      const scene = new THREE.Scene();
      const pos = roomWorldPosition(1, 1);
      const part = createRoomPart(scene, 'r', pos, { cellName: 'B2' });
      expect(part.seatPosition(0).equals(pos)).toBe(true);
      part.setWidthSlots(3);
      const seats = [0, 1, 2].map((i) => part.seatPosition(i));
      const half = roomWidthForSlots(3) / 2;
      for (const seat of seats) expect(Math.abs(seat.x - pos.x)).toBeLessThan(half);
      expect(seats[0]!.x).toBeLessThan(seats[1]!.x);
      expect(seats[1]!.x).toBeLessThan(seats[2]!.x);
      expect(seats[1]!.x).toBeCloseTo(pos.x, 9);
      expect(seats[2]!.x - seats[1]!.x).toBeCloseTo(ROOM_SPACING_X, 9);
    });

    it('can hide and show a covered Empty_Slot', () => {
      const scene = new THREE.Scene();
      const part = createRoomPart(scene, 'e', roomWorldPosition(0, 1), { cellName: 'A2', empty: true });
      expect(part.hidden).toBe(false);
      part.setHidden(true);
      expect(part.hidden).toBe(true);
      expect(scene.getObjectByName('room:e')!.visible).toBe(false);
    });
  });
});
