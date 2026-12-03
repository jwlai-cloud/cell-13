import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createFacadePart, lanternFlicker } from '../../../../../src/ui/hotel/parts/facade';
import { createBackdropPart, MOON_SIZE, STAR_COUNT } from '../../../../../src/ui/hotel/parts/backdrop';
import { fitCameraDistance, FILL_HEIGHT, BUILDING_TILT, BASE_ANGLES, cameraPositionFor } from '../../../../../src/ui/hotel/camera';
import { CAMERA_FOV_DEG, PALETTE } from '../../../../../src/ui/hotel/palette';
import { RAIL_HEIGHT } from '../../../../../src/ui/hotel/parts/shell/layout';
import { createFakeDocument } from '../fakeCanvas';

beforeEach(() => {
  vi.stubGlobal('document', createFakeDocument());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createFacadePart', () => {
  it('closes every empty slot with a dark window and leaves occupied slots open', () => {
    const scene = new THREE.Scene();
    const part = createFacadePart(scene, { columns: 3, floors: 2, occupied: new Set(['1,1']) });
    expect(part.windowSpots).toHaveLength(3 * 2 - 1);
    part.dispose();
    const none = createFacadePart(scene, { columns: 2, floors: 2, occupied: new Set(['0,0', '1,0', '0,1', '1,1']) });
    expect(none.windowSpots).toHaveLength(0);
    none.dispose();
  });

  it('has a Mansard with five Dormers, two chimneys and a lit lantern with one light', () => {
    const scene = new THREE.Scene();
    const part = createFacadePart(scene, { columns: 2, floors: 2, occupied: new Set() });
    expect(scene.getObjectByName('mansard')).toBeDefined();
    let dormers = 0;
    scene.traverse((o) => {
      if (o.name === 'dormer-central' || /^dormer-\d+$/.test(o.name)) dormers++;
    });
    expect(dormers).toBe(5);
    expect(part.chimneyTops).toHaveLength(2);
    let lights = 0;
    scene.traverse((o) => {
      if (o instanceof THREE.PointLight) {
        lights++;
        expect(o.castShadow).toBe(false);
      }
    });
    expect(lights).toBe(1);
    expect(part.lanternIntensity).toBeGreaterThan(0);
    // The Sign sits on the Mansard front, inside the Mansion's box.
    expect(part.signPosition.y).toBeGreaterThan(part.layout.gridTop);
    expect(part.bounds.containsPoint(part.signPosition)).toBe(true);
    part.dispose();
  });

  it('flickers the lantern and holds it steady under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createFacadePart(scene, { columns: 2, floors: 2, occupied: new Set() });
    const seen = new Set<number>();
    for (let t = 0; t < 2; t += 0.1) {
      part.tick(t);
      seen.add(part.lanternIntensity);
    }
    expect(seen.size).toBeGreaterThan(1);
    part.setReducedMotion(true);
    const steady = part.lanternIntensity;
    part.tick(3.3);
    expect(part.lanternIntensity).toBe(steady);
    expect(lanternFlicker(1)).toBe(lanternFlicker(1));
  });

  it('uses no TextGeometry and removes everything on dispose', () => {
    const scene = new THREE.Scene();
    const part = createFacadePart(scene, { columns: 2, floors: 2, occupied: new Set() });
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) expect(o.geometry.type).not.toBe('TextGeometry');
    });
    part.dispose();
    expect(scene.getObjectByName('facade')).toBeUndefined();
  });
});

describe('createBackdropPart', () => {
  it('adds a sky, a cream moon and twinkling stars, and removes them on dispose', () => {
    const scene = new THREE.Scene();
    const part = createBackdropPart(scene);
    const group = scene.getObjectByName('backdrop')!;
    const stars = group.getObjectByName('stars') as THREE.Points;
    expect(stars).toBeDefined();
    expect(stars.geometry.getAttribute('position').count).toBe(STAR_COUNT);
    expect(stars.geometry.getAttribute('phase').count).toBe(STAR_COUNT);
    const moon = group.getObjectByName('moon') as THREE.Mesh;
    expect(moon).toBeDefined();
    // A cream disc with a soft halo, held under full white so bloom does not blow it out.
    expect((moon.geometry as THREE.PlaneGeometry).parameters.width).toBe(MOON_SIZE);
    const moonMat = moon.material as THREE.MeshBasicMaterial;
    expect(moonMat.color.r).toBeLessThan(1);
    expect(moonMat.toneMapped).toBe(true);
    // The Hotel can move it (to the upper right, clear of the roof).
    part.setMoonPosition(new THREE.Vector3(9, 8, -9.5));
    expect(part.moonPosition.toArray()).toEqual([9, 8, -9.5]);
    let translucent = 0;
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      // The Haunt_Sky plane is faded in only while haunted; the cloud bands (Mansion task 3) are soft
      // translucent strips. Nothing else in the backdrop is translucent (no fog bands).
      if (m.isMesh && m.name !== 'haunt-sky' && !m.name.startsWith('cloud-') && (m.material as THREE.Material).opacity < 1) translucent++;
    });
    expect(translucent).toBe(0);
    part.dispose();
    expect(scene.getObjectByName('backdrop')).toBeUndefined();
  });

  it('twinkles the stars and holds them still under reduced motion', () => {
    const scene = new THREE.Scene();
    const part = createBackdropPart(scene);
    const stars = scene.getObjectByName('stars') as THREE.Points;
    const time = (): number => (stars.material as THREE.ShaderMaterial).uniforms['uTime']!.value as number;
    part.tick(0);
    expect(time()).toBe(0);
    part.tick(10);
    expect(time()).toBe(10);
    part.setReducedMotion(true);
    const frozen = time();
    part.tick(25);
    expect(time()).toBe(frozen);
    part.dispose();
  });
});


describe('fitCameraDistance with a single angle', () => {
  it('frames a box to the fill height at the given angles', () => {
    const box = new THREE.Box3(new THREE.Vector3(-1.9, -0.2, -0.4), new THREE.Vector3(5.1, 7.6, 1.5));
    const aspect = 896 / 720;
    const d = fitCameraDistance(box, aspect, BASE_ANGLES);
    const target = box.getCenter(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, aspect, 0.1, 400);
    cam.position.copy(cameraPositionFor(target, BASE_ANGLES, d));
    cam.lookAt(target);
    cam.updateMatrixWorld(true);
    let minY = Infinity;
    let maxY = -Infinity;
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z]) {
          const p = new THREE.Vector3(x, y, z).project(cam);
          minY = Math.min(minY, p.y);
          maxY = Math.max(maxY, p.y);
        }
    expect(Math.max(maxY, -minY)).toBeCloseTo(FILL_HEIGHT, 2);
  });

  it('leans the building a few degrees', () => {
    const deg = (BUILDING_TILT * 180) / Math.PI;
    expect(deg).toBeGreaterThanOrEqual(1.5);
    expect(deg).toBeLessThanOrEqual(5);
  });
});

describe('the Mansion root (Mansion 3.1 to 3.7, 3.11)', () => {
  const build = (columns = 3, floors = 3, finale = false) => {
    const scene = new THREE.Scene();
    const occupied = new Set<string>();
    for (let c = 0; c < columns; c++) for (let f = 0; f < floors; f++) occupied.add(`${c},${f}`);
    const part = createFacadePart(scene, { columns, floors, occupied, finale });
    return { scene, part };
  };

  it('keeps every FacadePart field and adds the Mansion anchors', () => {
    const { part } = build();
    expect(part.bounds).toBeInstanceOf(THREE.Box3);
    expect(part.signPosition).toBeInstanceOf(THREE.Vector3);
    expect(part.chimneyTops.length).toBeGreaterThanOrEqual(2);
    expect(part.eave.left.x).toBeLessThan(part.eave.right.x);
    expect(part.windowSpots).toHaveLength(0);
    expect(typeof part.setHaunt).toBe('function');
    expect(typeof part.tick).toBe('function');
    expect(part.frameBox).toBeInstanceOf(THREE.Box3);
    expect(part.railY(0)).toBeCloseTo(RAIL_HEIGHT, 9);
    expect(part.railY(2)).toBeCloseTo(2 * 2.5 + RAIL_HEIGHT, 9);
    expect(part.bayFront(0, part.layout.centreX)).toBeGreaterThan(part.bayFront(0, part.layout.gridLeft));
    expect(part.dormer.width).toBeGreaterThan(1.5);
    expect(part.lanternSpots.some((s) => s.kind === 'hanging')).toBe(true);
    expect(part.lanternSpots.some((s) => s.kind === 'standing')).toBe(true);
    expect(part.stairSteps).toHaveLength(part.layout.staircase.steps);
    part.dispose();
  });

  it('frames the room grid and the central Dormer, inside the whole Mansion box', () => {
    const { part } = build();
    const f = part.frameBox;
    expect(f.min.x).toBeLessThanOrEqual(part.layout.gridLeft);
    expect(f.max.x).toBeGreaterThanOrEqual(part.layout.gridRight);
    expect(f.containsPoint(part.dormer.centre.clone().setZ(0))).toBe(true);
    expect(part.bounds.containsBox(f)).toBe(true);
    // The Staircase, the Side_Tower and the turret finials reach beyond the frame (they may be cropped).
    expect(part.bounds.max.x).toBeGreaterThan(f.max.x);
    expect(part.bounds.min.x).toBeLessThan(f.min.x);
    part.dispose();
  });

  it('builds every Shell part in code, with no model file, and casts no shadows', () => {
    const { scene, part } = build();
    for (const name of ['plinth', 'bay-tiers', 'roof-slab', 'mansard', 'towers', 'side-tower', 'staircase', 'chimneys']) {
      expect(scene.getObjectByName(name), name).toBeDefined();
    }
    const geometryTypes = new Set<string>();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      expect(m.castShadow).toBe(false);
      geometryTypes.add(m.geometry.type);
    });
    for (const t of ['ExtrudeGeometry', 'CylinderGeometry', 'TubeGeometry', 'LatheGeometry', 'ConeGeometry', 'BoxGeometry']) {
      expect(geometryTypes.has(t), t).toBe(true);
    }
    part.dispose();
  });

  it('gives every floor a leaning Bay_Tier with a brass Balcony_Rail', () => {
    const { scene, part } = build();
    const tiers = scene.getObjectByName('bay-tiers')!.children.filter((c) => c.name.startsWith('bay-tier-'));
    expect(tiers).toHaveLength(3);
    tiers.forEach((t, i) => {
      expect((t.rotation.z * 180) / Math.PI).toBeCloseTo(part.layout.tiers[i]!.leanDeg, 6);
      const rail = t.getObjectByName('balcony-rail') as THREE.Mesh;
      expect(rail).toBeDefined();
      expect((rail.material as THREE.MeshToonMaterial).color.getHex()).toBe(PALETTE.brass);
      const balusters = t.getObjectByName('balusters') as THREE.InstancedMesh;
      expect(balusters.count).toBeGreaterThan(10);
    });
    part.dispose();
  });

  it('roofs the Mansard with fish-scale slate and gives three Turrets brass finials', () => {
    const { scene, part } = build();
    const roof = scene.getObjectByName('mansard-roof') as THREE.Mesh;
    expect((roof.material as THREE.MeshToonMaterial).map).toBeInstanceOf(THREE.CanvasTexture);
    let cones = 0;
    let lathes = 0;
    scene.traverse((o) => {
      if (o.name === 'turret-cone') cones++;
      if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.type === 'LatheGeometry') lathes++;
    });
    expect(cones).toBe(3);
    expect(lathes).toBe(3);
    part.dispose();
  });

  it('shows amber arched windows in the Dormers and the Side_Tower', () => {
    const { scene, part } = build();
    let dormerWindows = 0;
    let towerWindows = 0;
    scene.traverse((o) => {
      if (o.name === 'dormer-window') dormerWindows++;
      if (o.name === 'tower-window') towerWindows++;
    });
    expect(dormerWindows).toBe(4); // the central Dormer holds shutters (or the Thirteenth_Room)
    expect(towerWindows).toBe(2); // over two floors
    part.dispose();
  });

  it('closes the central Dormer with shutters unless the Level has a Finale', () => {
    const countShutters = (finale: boolean): number => {
      const { scene, part } = build(3, 3, finale);
      let n = 0;
      scene.traverse((o) => {
        if (o.name === 'dormer-shutter') n++;
      });
      part.dispose();
      return n;
    };
    expect(countShutters(false)).toBe(2);
    expect(countShutters(true)).toBe(0);
  });

  it('sweeps the Staircase from the ground up to floor 2 on the right', () => {
    const { part } = build();
    const steps = part.stairSteps;
    expect(steps[0]!.y).toBeLessThan(0);
    expect(steps[steps.length - 1]!.y).toBeCloseTo(2.5, 6);
    for (const s of steps) expect(s.x).toBeGreaterThan(part.layout.gridRight - 0.5);
    part.dispose();
  });

  it('scales to the 6 by 6 Sandbox', () => {
    const { part } = build(6, 6);
    expect(part.frameBox.max.x).toBeGreaterThanOrEqual(part.layout.gridRight);
    expect(part.frameBox.max.y).toBeGreaterThan(6 * 2.5);
    part.dispose();
  });
});
