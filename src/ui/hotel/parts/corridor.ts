// Ribbon part (Charm design, Component "Ribbon"; the Spec 1 Corridor reworked). A ribbon of cyan light
// runs on a gentle arc between two Room edges. It draws itself over 0.6 s (tube drawRange), carries
// chevrons that point at the target Room and ends in a tip sparkle. Under reduced motion it appears
// finished. Its existence is decided by the Hotel root from SceneState.corridors[] (one per dependency
// edge); the part knows nothing about Cells or formulas. The Guest glides along `curve`.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import { easeOutCubic } from '../tween';
import { ROOM_HEIGHT, ROOM_WIDTH } from './room';

export type CorridorPart = {
  /** The path the Ribbon follows, in the same space as the Room positions. Guests glide along it. */
  readonly curve: THREE.CatmullRomCurve3;
  /** Play the draw once (or show it finished under reduced motion). Call on creation. */
  grow(reducedMotion: boolean): void;
  /** Share of the Ribbon that is drawn, 0 to 1. */
  progress(): number;
  /** Advance the draw, the chevrons and the tip sparkle. `timeSec` is wall-clock seconds. */
  tick(timeSec: number): void;
  /** Remove the Ribbon. Called when the dependency edge disappears. */
  remove(): void;
  /** Same as remove(). */
  dispose(): void;
};

/** Draw duration in seconds. */
export const GROW_SECONDS = 0.6;
/** Number of chevron sprites on a Ribbon. */
export const CHEVRON_COUNT = 3;
/** Height of the Ribbon above the Room floor line, and the peak of its gentle arc. */
export const RIBBON_LIFT = 0.3;
export const RIBBON_ARC = 0.25;
/** The Ribbon runs in front of the Room, where the Guests stand (matches the Guest's forward offset). */
export const RIBBON_Z = 0.55;
const RIBBON_RADIUS = 0.07;
const TUBE_SEGMENTS = 32;
const FLOOR_OFFSET = ROOM_HEIGHT / 2 - 0.05;

/** Kept for callers of the old Corridor: ease-out-back, 0 at 0 and 1 at 1. */
export function growScale(progress: number): number {
  const t = Math.min(1, Math.max(0, progress));
  const c3 = 2.70158;
  return 1 + c3 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
}

/** Ribbon path between the facing edges of two Rooms, with a gentle arc. Pure. */
export function ribbonCurve(fromPos: THREE.Vector3, toPos: THREE.Vector3): THREE.CatmullRomCurve3 {
  const dx = toPos.x - fromPos.x;
  const dy = toPos.y - fromPos.y;
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const floorY = (p: THREE.Vector3): number => p.y - FLOOR_OFFSET + RIBBON_LIFT;
  let a: THREE.Vector3;
  let b: THREE.Vector3;
  if (horizontal) {
    const s = dx >= 0 ? 1 : -1;
    a = new THREE.Vector3(fromPos.x + (s * ROOM_WIDTH) / 2, floorY(fromPos), fromPos.z + RIBBON_Z);
    b = new THREE.Vector3(toPos.x - (s * ROOM_WIDTH) / 2, floorY(toPos), toPos.z + RIBBON_Z);
  } else {
    const s = dy >= 0 ? 1 : -1;
    a = new THREE.Vector3(fromPos.x, floorY(fromPos) + (s * ROOM_HEIGHT) / 2, fromPos.z + RIBBON_Z);
    b = new THREE.Vector3(toPos.x, floorY(toPos) - (s * ROOM_HEIGHT) / 2, toPos.z + RIBBON_Z);
  }
  const mid = a.clone().add(b).multiplyScalar(0.5);
  mid.y += RIBBON_ARC;
  return new THREE.CatmullRomCurve3([a, mid, b]);
}

/** Number of tube indices to draw at a progress (a whole number of triangles). Pure. */
export function drawCount(totalIndices: number, progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return Math.floor((totalIndices * p) / 3) * 3;
}

/** A small chevron (">") as RGBA pixels, drawn in code. Points toward +x. */
function chevronTexture(): THREE.DataTexture {
  const n = 16;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    const spread = n / 2 - Math.abs(y - n / 2 + 0.5); // widest at the middle row
    for (let x = 0; x < n; x++) {
      const tip = 3 + spread * 0.9;
      if (x >= tip - 2.2 && x <= tip) {
        const i = (y * n + x) * 4;
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
        data[i + 3] = 255;
      }
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createCorridorPart(
  scene: THREE.Object3D,
  fromPos: THREE.Vector3,
  toPos: THREE.Vector3,
): CorridorPart {
  const group = new THREE.Group();
  group.name = 'corridor';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const curve = ribbonCurve(fromPos, toPos);

  const tubeGeo = new THREE.TubeGeometry(curve, TUBE_SEGMENTS, RIBBON_RADIUS, 8, false);
  geometries.push(tubeGeo);
  const totalIndices = tubeGeo.index ? tubeGeo.index.count : 0;
  const tubeMat = new THREE.MeshStandardMaterial({
    color: PALETTE.ghostCyan,
    emissive: new THREE.Color(PALETTE.ghostCyan),
    emissiveIntensity: 1.1,
    roughness: 0.4,
  });
  materials.push(tubeMat);
  const tube = new THREE.Mesh(tubeGeo, tubeMat);
  tube.name = 'ribbon';
  group.add(tube);

  // Chevrons that point along the Ribbon toward the target Room.
  const chevTex = chevronTexture();
  textures.push(chevTex);
  const chevrons: { sprite: THREE.Sprite; offset: number }[] = [];
  for (let i = 0; i < CHEVRON_COUNT; i++) {
    const mat = new THREE.SpriteMaterial({ map: chevTex, color: 0xffffff, transparent: true, depthWrite: false });
    materials.push(mat);
    const sprite = new THREE.Sprite(mat);
    sprite.name = 'chevron';
    sprite.scale.set(0.3, 0.3, 1);
    group.add(sprite);
    chevrons.push({ sprite, offset: (i + 0.5) / CHEVRON_COUNT });
  }

  // Tip sparkle at the target end.
  const tipMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false });
  materials.push(tipMat);
  const tipGeo = new THREE.OctahedronGeometry(0.16, 0);
  geometries.push(tipGeo);
  const tip = new THREE.Mesh(tipGeo, tipMat);
  tip.name = 'ribbon-tip';
  tip.position.copy(curve.getPoint(1));
  group.add(tip);

  scene.add(group);

  let reduced = false;
  let state: 'pending' | 'growing' | 'done' = 'done';
  let startTime = 0;
  let drawn = 1;

  const setProgress = (p: number): void => {
    drawn = Math.min(1, Math.max(0, p));
    tubeGeo.setDrawRange(0, drawCount(totalIndices, drawn));
    tip.visible = drawn >= 1;
  };
  const placeChevrons = (timeSec: number): void => {
    const tangentShift = reduced ? 0 : (timeSec * 0.25) % 1;
    for (const c of chevrons) {
      const u = (c.offset + tangentShift) % 1;
      const visible = u <= drawn && drawn > 0;
      c.sprite.visible = visible;
      if (!visible) continue;
      const p = curve.getPoint(u);
      c.sprite.position.copy(p);
      const t = curve.getTangent(u);
      (c.sprite.material as THREE.SpriteMaterial).rotation = Math.atan2(t.y, t.x);
    }
  };
  setProgress(1);
  placeChevrons(0);

  return {
    curve,
    grow(reducedMotion: boolean): void {
      reduced = reducedMotion;
      if (reducedMotion) {
        state = 'done';
        setProgress(1);
        placeChevrons(0);
        return;
      }
      state = 'pending';
      setProgress(0);
      placeChevrons(0);
    },
    progress(): number {
      return drawn;
    },
    tick(timeSec: number): void {
      if (state === 'pending') {
        startTime = timeSec;
        state = 'growing';
      }
      if (state === 'growing') {
        const k = (timeSec - startTime) / GROW_SECONDS;
        if (k >= 1) {
          state = 'done';
          setProgress(1);
        } else {
          setProgress(easeOutCubic(k));
        }
      }
      placeChevrons(timeSec);
      if (!reduced && tip.visible) {
        const s = 1 + 0.25 * Math.sin(timeSec * 6);
        tip.scale.setScalar(s);
        tip.rotation.y = timeSec * 2;
      }
    },
    remove(): void {
      scene.remove(group);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
    dispose(): void {
      this.remove();
    },
  };
}
