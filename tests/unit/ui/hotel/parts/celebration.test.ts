import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  CELEBRATION_MAX_SECONDS,
  PULSE_PEAK,
  PULSE_SECONDS,
  STEADY_GLOW,
  createCelebrationPart,
  pulseScale,
} from '../../../../../src/ui/hotel/parts/celebration';
import { createParticlePool, MAX_PARTICLES } from '../../../../../src/ui/hotel/parts/particles';
import hotelSource from '../../../../../src/ui/hotel/Hotel.ts?raw';
import mainSource from '../../../../../src/main.ts?raw';

function setup() {
  const scene = new THREE.Scene();
  const pool = createParticlePool(scene);
  const part = createCelebrationPart(scene, pool, new THREE.Vector3(0, 5, 0));
  return { scene, pool, part };
}

function run(part: ReturnType<typeof setup>['part'], pool: ReturnType<typeof setup>['pool'], seconds: number) {
  let maxAlive = 0;
  for (let t = 0; t < seconds; t += 0.05) {
    part.tick(0.05);
    pool.tick(0.05);
    maxAlive = Math.max(maxAlive, pool.aliveCount);
  }
  return maxAlive;
}

describe('solve celebration', () => {
  it('never has more than 200 live particles', () => {
    const { pool, part } = setup();
    part.start(() => {});
    const maxAlive = run(part, pool, CELEBRATION_MAX_SECONDS);
    expect(part.confettiRequested).toBeGreaterThan(0);
    expect(maxAlive).toBeGreaterThan(0);
    expect(maxAlive).toBeLessThanOrEqual(MAX_PARTICLES);
    expect(MAX_PARTICLES).toBe(200);
  });

  it('is over within 4 seconds: no particles, no bats, lights back to rest', () => {
    const { pool, part } = setup();
    part.start(() => {});
    run(part, pool, CELEBRATION_MAX_SECONDS + 0.2);
    expect(pool.aliveCount).toBe(0);
    expect(part.visibleBats).toBe(0);
    expect(part.running).toBe(false);
    expect(part.lightScale).toBe(1);
  });

  it('shows bats during the celebration', () => {
    const { pool, part } = setup();
    part.start(() => {});
    run(part, pool, 1);
    expect(part.batCount).toBeGreaterThan(0);
    expect(part.visibleBats).toBe(part.batCount);
  });

  it('pulses the windows for at most 2 seconds and never above the peak', () => {
    expect(PULSE_SECONDS).toBeLessThanOrEqual(2);
    expect(pulseScale(0)).toBe(1);
    expect(pulseScale(PULSE_SECONDS)).toBe(1);
    let max = 1;
    for (let t = 0; t <= PULSE_SECONDS; t += 0.01) max = Math.max(max, pulseScale(t));
    expect(max).toBeGreaterThan(1.2);
    expect(max).toBeLessThanOrEqual(PULSE_PEAK);
  });

  it('calls back once, after the pulse and not before', () => {
    const { pool, part } = setup();
    let calls = 0;
    part.start(() => {
      calls++;
    });
    run(part, pool, PULSE_SECONDS - 0.3);
    expect(calls).toBe(0);
    run(part, pool, 0.6);
    expect(calls).toBe(1);
    run(part, pool, CELEBRATION_MAX_SECONDS);
    expect(calls).toBe(1);
  });

  it('under reduced motion: no burst, a steady glow and the card callback at once', () => {
    const { pool, part } = setup();
    part.setReducedMotion(true);
    pool.setReducedMotion(true);
    let calls = 0;
    part.start(() => {
      calls++;
    });
    expect(calls).toBe(1);
    run(part, pool, 1);
    expect(part.confettiRequested).toBe(0);
    expect(pool.aliveCount).toBe(0);
    expect(part.visibleBats).toBe(0);
    expect(part.lightScale).toBe(STEADY_GLOW);
    expect(part.lightScale).toBeGreaterThan(1);
  });

  it('reset returns to rest', () => {
    const { part, pool } = setup();
    part.start(() => {});
    run(part, pool, 0.5);
    part.reset();
    expect(part.lightScale).toBe(1);
    expect(part.visibleBats).toBe(0);
  });

  it('is wired: the Hotel celebrates, warm() is gone, and the card follows the celebration', () => {
    expect(hotelSource).toContain('celebrate(cb: () => void)');
    expect(hotelSource).not.toContain('warm()');
    expect(hotelSource).toContain('whenGuestsSettled');
    expect(mainSource).toContain('hotel.celebrate(() => game?.completeLevel())');
    expect(mainSource).not.toContain('hotel.warm()');
  });
});
