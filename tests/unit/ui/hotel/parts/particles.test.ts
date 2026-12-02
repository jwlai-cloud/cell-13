import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createParticlePool, MAX_LIFETIME_SEC, MAX_PARTICLES } from '../../../../../src/ui/hotel/parts/particles';

const ORIGIN = { x: 0, y: 1, z: 0 };

describe('particle pool', () => {
  it('allocates a fixed pool of 200 at load and keeps the same buffers', () => {
    const scene = new THREE.Scene();
    const pool = createParticlePool(scene);
    const attr = pool.points.geometry.getAttribute('position');
    const array = attr.array;
    expect(pool.size).toBe(200);
    expect(MAX_PARTICLES).toBe(200);
    expect(attr.count).toBe(200);
    pool.emit('confetti', ORIGIN, 150);
    pool.emit('sparkle', ORIGIN, 150);
    pool.tick(0.1);
    expect(pool.points.geometry.getAttribute('position').array).toBe(array);
    expect(pool.points.geometry.getAttribute('position').count).toBe(200);
    pool.dispose();
  });

  it('never holds more than 200 live particles', () => {
    const pool = createParticlePool(new THREE.Scene());
    pool.emit('confetti', ORIGIN, 500);
    expect(pool.aliveCount).toBe(200);
    pool.emit('sparkle', ORIGIN, 10);
    expect(pool.aliveCount).toBe(200);
    pool.dispose();
  });

  it('every particle is gone within 4 seconds and the slots are reusable', () => {
    const pool = createParticlePool(new THREE.Scene());
    pool.emit('confetti', ORIGIN, 200);
    pool.emit('sparkle', ORIGIN, 50);
    for (let t = 0; t < MAX_LIFETIME_SEC + 0.1; t += 0.05) pool.tick(0.05);
    expect(pool.aliveCount).toBe(0);
    pool.emit('sparkle', ORIGIN, 30);
    expect(pool.aliveCount).toBe(30);
    pool.dispose();
  });

  it('moves live particles', () => {
    const pool = createParticlePool(new THREE.Scene());
    pool.emit('confetti', ORIGIN, 1);
    const pos = pool.points.geometry.getAttribute('position').array;
    const before = [pos[0], pos[1], pos[2]];
    pool.tick(0.05);
    expect([pos[0], pos[1], pos[2]]).not.toEqual(before);
    pool.dispose();
  });

  it('emit is a no-op under reduced motion and clears live particles', () => {
    const pool = createParticlePool(new THREE.Scene());
    pool.emit('sparkle', ORIGIN, 20);
    pool.setReducedMotion(true);
    expect(pool.aliveCount).toBe(0);
    pool.emit('confetti', ORIGIN, 50);
    expect(pool.aliveCount).toBe(0);
    pool.setReducedMotion(false);
    pool.emit('confetti', ORIGIN, 5);
    expect(pool.aliveCount).toBe(5);
    pool.dispose();
  });

  it('ignores zero, negative and fractional-below-one counts', () => {
    const pool = createParticlePool(new THREE.Scene());
    pool.emit('sparkle', ORIGIN, 0);
    pool.emit('sparkle', ORIGIN, -3);
    pool.emit('sparkle', ORIGIN, 0.4);
    expect(pool.aliveCount).toBe(0);
    pool.dispose();
  });
});
