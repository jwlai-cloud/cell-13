import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  BIG_BATS,
  BIG_CONFETTI_PER_WAVE,
  BIG_CONFETTI_WAVES,
  CELEBRATION_BATS,
  CONFETTI_PER_WAVE,
  CONFETTI_WAVES,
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
    // The celebration then the card run through runSolvedFlow (behaviour tests in levelFlow.test.ts).
    expect(mainSource).toContain('runSolvedFlow({');
    expect(mainSource).toContain('completeLevel: () => game?.completeLevel(),');
    expect(mainSource).not.toContain('hotel.warm()');
  });
});

describe('big celebration (Finale)', () => {
  it('asks for more confetti and more bats than the normal one', () => {
    expect(BIG_CONFETTI_WAVES * BIG_CONFETTI_PER_WAVE).toBeGreaterThan(CONFETTI_WAVES * CONFETTI_PER_WAVE);
    expect(BIG_BATS).toBeGreaterThan(CELEBRATION_BATS);
    const normal = setup();
    normal.part.start(() => {});
    run(normal.part, normal.pool, 2);
    const big = setup();
    big.part.start(() => {}, { big: true });
    run(big.part, big.pool, 2);
    expect(big.part.confettiRequested).toBeGreaterThan(normal.part.confettiRequested);
    expect(big.part.batCount).toBe(BIG_BATS);
    expect(big.part.visibleBats).toBe(BIG_BATS);
    expect(normal.part.batCount).toBe(CELEBRATION_BATS);
  });

  it('stays within the 200-particle pool and is over within 4 seconds', () => {
    const { pool, part } = setup();
    part.start(() => {}, { big: true });
    const maxAlive = run(part, pool, CELEBRATION_MAX_SECONDS + 0.2);
    expect(maxAlive).toBeGreaterThan(0);
    expect(maxAlive).toBeLessThanOrEqual(MAX_PARTICLES);
    expect(pool.aliveCount).toBe(0);
    expect(part.visibleBats).toBe(0);
    expect(part.running).toBe(false);
    expect(part.lightScale).toBe(1);
  });

  it('a normal start after a big one is normal again', () => {
    const { pool, part } = setup();
    part.start(() => {}, { big: true });
    run(part, pool, CELEBRATION_MAX_SECONDS + 0.2);
    part.start(() => {});
    expect(part.batCount).toBe(CELEBRATION_BATS);
  });

  it('under reduced motion: no burst, a steady glow and the callback at once', () => {
    const { pool, part } = setup();
    part.setReducedMotion(true);
    pool.setReducedMotion(true);
    let calls = 0;
    part.start(() => calls++, { big: true });
    expect(calls).toBe(1);
    run(part, pool, 1);
    expect(part.confettiRequested).toBe(0);
    expect(pool.aliveCount).toBe(0);
    expect(part.lightScale).toBe(STEADY_GLOW);
  });
});
