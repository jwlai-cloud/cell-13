// Corridor part (design Component 13b). A short passage between two Room slots. It grows over 0.6 s
// with a small overshoot and a dust puff, or appears at once under reduced motion. Its existence is
// decided by the Hotel root from SceneState.corridors[]; the part knows nothing about Cells or formulas.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import { ROOM_WIDTH } from './room';

export type CorridorPart = {
  /** Play the grow once (or cut in instantly under reduced motion). Call on creation. */
  grow(reducedMotion: boolean): void;
  /** Advance the grow and the dust. `timeSec` is wall-clock seconds. */
  tick(timeSec: number): void;
  /** Remove the passage. Called when the dependency edge disappears. */
  dispose(): void;
};

/** Grow duration in seconds and the dust puff lifetime. */
export const GROW_SECONDS = 0.6;
export const DUST_COUNT: number = 8;
export const OVERSHOOT = 1.70158;

/** Ease-out-back: reaches 1 at t = 1 after rising past it (about 1.1) near t = 0.6. Clamped input. */
export function growScale(progress: number): number {
  const t = Math.min(1, Math.max(0, progress));
  const c3 = OVERSHOOT + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + OVERSHOOT * Math.pow(t - 1, 2);
}

const CORRIDOR_HEIGHT = 1.0;
const CORRIDOR_DEPTH = 1.0;
/** How far the passage runs into each Room wall so there is no seam. */
const WALL_OVERLAP = 0.06;

export function createCorridorPart(
  scene: THREE.Object3D,
  fromPos: THREE.Vector3,
  toPos: THREE.Vector3,
): CorridorPart {
  const group = new THREE.Group();
  group.name = 'corridor';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const delta = toPos.clone().sub(fromPos);
  const centreDistance = Math.hypot(delta.x, delta.y);
  const length = Math.max(0.2, centreDistance - ROOM_WIDTH + 2 * WALL_OVERLAP);
  const mid = fromPos.clone().add(toPos).multiplyScalar(0.5);
  // Floor level of the lower Room, so the passage sits on the floor rather than floating.
  mid.y = Math.min(fromPos.y, toPos.y) - 0.5 + CORRIDOR_HEIGHT / 2 + 0.05;
  group.position.copy(mid);
  group.rotation.z = Math.atan2(delta.y, delta.x);

  // Open-topped tunnel: floor and two side walls, with a warm strip along the floor.
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x2c3c58, emissive: 0x1f2f4c, roughness: 0.95 });
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1c2a3e,
    emissive: new THREE.Color(PALETTE.trimGold),
    emissiveIntensity: 0.35,
    roughness: 0.8,
  });
  materials.push(wallMat, floorMat);
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material): void => {
    const g = new THREE.BoxGeometry(w, h, d);
    geometries.push(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const t = 0.08;
  addBox(length, t, CORRIDOR_DEPTH, 0, -CORRIDOR_HEIGHT / 2 + t / 2, 0, floorMat);
  addBox(length, CORRIDOR_HEIGHT, t, 0, 0, -CORRIDOR_DEPTH / 2 + t / 2, wallMat);
  addBox(length, CORRIDOR_HEIGHT, t, 0, 0, CORRIDOR_DEPTH / 2 - t / 2, wallMat);
  const railMat = new THREE.MeshStandardMaterial({ color: PALETTE.trimGold, roughness: 0.6, metalness: 0.3 });
  materials.push(railMat);
  addBox(length, 0.06, 0.06, 0, CORRIDOR_HEIGHT / 2 - 0.03, CORRIDOR_DEPTH / 2, railMat);

  // Dust puff: small translucent spheres that rise and fade while the passage grows.
  const dustGeo = new THREE.SphereGeometry(0.07, 8, 6);
  geometries.push(dustGeo);
  const dust: { mesh: THREE.Mesh; vx: number; vy: number; mat: THREE.MeshBasicMaterial }[] = [];
  const dustGroup = new THREE.Group();
  dustGroup.visible = false;
  group.add(dustGroup);
  for (let i = 0; i < DUST_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xb9c4d4, transparent: true, opacity: 0, depthWrite: false });
    materials.push(mat);
    const mesh = new THREE.Mesh(dustGeo, mat);
    // Deterministic spread (no randomness): even along the passage floor, alternating front and back.
    const u = DUST_COUNT === 1 ? 0 : i / (DUST_COUNT - 1) - 0.5;
    mesh.position.set(u * length, -CORRIDOR_HEIGHT / 2 + 0.1, i % 2 === 0 ? 0.3 : -0.3);
    dustGroup.add(mesh);
    dust.push({ mesh, vx: u * 0.4, vy: 0.5 + (i % 3) * 0.15, mat });
  }

  scene.add(group);

  // Start fully formed; grow() decides whether to animate.
  let state: 'idle' | 'pending' | 'growing' | 'done' = 'done';
  let startTime = 0;
  group.scale.set(1, 1, 1);

  const setDust = (progress: number): void => {
    if (progress >= 1) {
      dustGroup.visible = false;
      return;
    }
    dustGroup.visible = true;
    const fade = Math.sin(Math.PI * progress);
    dust.forEach((d, i) => {
      const u = DUST_COUNT === 1 ? 0 : i / (DUST_COUNT - 1) - 0.5;
      d.mesh.position.x = u * length + d.vx * progress;
      d.mesh.position.y = -CORRIDOR_HEIGHT / 2 + 0.1 + d.vy * progress * 0.5;
      d.mat.opacity = 0.55 * fade;
    });
  };

  return {
    grow(reducedMotion: boolean): void {
      if (reducedMotion) {
        state = 'done';
        group.scale.set(1, 1, 1);
        dustGroup.visible = false;
        return;
      }
      state = 'pending';
      group.scale.set(0.001, 1, 1);
    },
    tick(timeSec: number): void {
      if (state === 'pending') {
        startTime = timeSec;
        state = 'growing';
      }
      if (state !== 'growing') return;
      const progress = (timeSec - startTime) / GROW_SECONDS;
      if (progress >= 1) {
        state = 'done';
        group.scale.set(1, 1, 1);
        setDust(1);
        return;
      }
      group.scale.set(Math.max(0.001, growScale(progress)), 1, 1);
      setDust(progress);
    },
    dispose(): void {
      state = 'idle';
      scene.remove(group);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
