// Particle pool (Charm design, "Juice"). A fixed pool of 200 particles is allocated once, when the part is
// created. `emit` reuses dead slots and never allocates; if the pool is full the extra particles are dropped.
// Randomness is cosmetic only. Under reduced motion `emit` does nothing.
import * as THREE from 'three';
import { PALETTE } from '../palette';

export const MAX_PARTICLES = 200;
export const MAX_LIFETIME_SEC = 4;
export type ParticleKind = 'sparkle' | 'confetti';

export type ParticlePool = {
  emit(kind: ParticleKind, origin: { x: number; y: number; z: number }, count: number): void;
  /** Advance every live particle by `dt` seconds. */
  tick(dt: number): void;
  setReducedMotion(on: boolean): void;
  readonly size: number;
  readonly aliveCount: number;
  readonly points: THREE.Points;
  dispose(): void;
};

const SPARKLE_COLOURS = [PALETTE.trimGold, PALETTE.ghostCyan, PALETTE.candyPink, PALETTE.lime];
const CONFETTI_COLOURS = [PALETTE.candyPink, PALETTE.lime, PALETTE.litOrange, PALETTE.ghostCyan, PALETTE.trimGold];
const PARKED_Y = -1000;
const at = (a: Float32Array, i: number): number => a[i] ?? 0;
const GRAVITY = { sparkle: -0.6, confetti: -2.2 } as const;

export function createParticlePool(scene: THREE.Object3D): ParticlePool {
  const positions = new Float32Array(MAX_PARTICLES * 3);
  const colours = new Float32Array(MAX_PARTICLES * 3);
  const velocity = new Float32Array(MAX_PARTICLES * 3);
  const life = new Float32Array(MAX_PARTICLES); // seconds left; 0 means free
  const gravity = new Float32Array(MAX_PARTICLES);
  const tmp = new THREE.Color();
  let reduced = false;
  let alive = 0;

  for (let i = 0; i < MAX_PARTICLES; i++) positions[i * 3 + 1] = PARKED_Y;

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const colAttr = new THREE.BufferAttribute(colours, 3);
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('color', colAttr);
  const material = new THREE.PointsMaterial({ size: 9, sizeAttenuation: false, vertexColors: true });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  function park(i: number): void {
    life[i] = 0;
    positions[i * 3 + 1] = PARKED_Y;
  }

  return {
    emit(kind, origin, count) {
      if (reduced) return;
      const palette = kind === 'sparkle' ? SPARKLE_COLOURS : CONFETTI_COLOURS;
      let remaining = Math.max(0, Math.floor(count));
      for (let i = 0; i < MAX_PARTICLES && remaining > 0; i++) {
        if (at(life, i) > 0) continue;
        const angle = Math.random() * Math.PI * 2;
        const speed = (kind === 'sparkle' ? 0.5 : 1.2) + Math.random() * (kind === 'sparkle' ? 0.8 : 2);
        positions[i * 3] = origin.x;
        positions[i * 3 + 1] = origin.y;
        positions[i * 3 + 2] = origin.z;
        velocity[i * 3] = Math.cos(angle) * speed;
        velocity[i * 3 + 1] = Math.abs(Math.sin(angle)) * speed + (kind === 'confetti' ? 1.5 : 0.3);
        velocity[i * 3 + 2] = (Math.random() - 0.5) * speed * 0.5;
        gravity[i] = GRAVITY[kind];
        life[i] = Math.min(MAX_LIFETIME_SEC, (kind === 'sparkle' ? 0.8 : 2.2) + Math.random() * 0.8);
        tmp.setHex(palette[Math.floor(Math.random() * palette.length)] ?? 0xffffff);
        colours[i * 3] = tmp.r;
        colours[i * 3 + 1] = tmp.g;
        colours[i * 3 + 2] = tmp.b;
        alive++;
        remaining--;
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    },
    tick(dt) {
      if (alive === 0 || !(dt > 0)) return;
      const step = Math.min(dt, 0.1);
      for (let i = 0; i < MAX_PARTICLES; i++) {
        if (at(life, i) <= 0) continue;
        life[i] = at(life, i) - step;
        if (at(life, i) <= 0) {
          park(i);
          alive--;
          continue;
        }
        velocity[i * 3 + 1] = at(velocity, i * 3 + 1) + at(gravity, i) * step;
        positions[i * 3] = at(positions, i * 3) + at(velocity, i * 3) * step;
        positions[i * 3 + 1] = at(positions, i * 3 + 1) + at(velocity, i * 3 + 1) * step;
        positions[i * 3 + 2] = at(positions, i * 3 + 2) + at(velocity, i * 3 + 2) * step;
      }
      posAttr.needsUpdate = true;
    },
    setReducedMotion(on) {
      reduced = on;
      if (on) {
        for (let i = 0; i < MAX_PARTICLES; i++) park(i);
        alive = 0;
        posAttr.needsUpdate = true;
      }
    },
    get size() {
      return MAX_PARTICLES;
    },
    get aliveCount() {
      return alive;
    },
    points,
    dispose() {
      scene.remove(points);
      geometry.dispose();
      material.dispose();
    },
  };
}
