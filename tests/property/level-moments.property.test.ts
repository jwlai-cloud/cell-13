// Feature: rounds, Property 4: every Level moment stays in bounds and is over before two seconds
// **Validates: More rounds brief, "Level-complete moments" (each under two seconds)**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { BOW_LEAN, CALL_PEAK, MOMENT_SECONDS, batOrbit, bowPose, curtainCallPose } from '../../src/ui/hotel/moments';

const anyTime = fc.double({ min: -5, max: 10, noNaN: true });
const lateTime = fc.double({ min: MOMENT_SECONDS, max: 60, noNaN: true });

describe('Property 4: Level moments are bounded and end in time', () => {
  it('poses stay in range at any time', () => {
    fc.assert(
      fc.property(anyTime, fc.integer({ min: 0, max: 8 }), fc.integer({ min: 1, max: 9 }), (t, i, n) => {
        const bow = bowPose(t);
        expect(bow.drop).toBeGreaterThanOrEqual(0);
        expect(bow.drop).toBeLessThanOrEqual(1);
        expect(bow.lean).toBeGreaterThanOrEqual(0);
        expect(bow.lean).toBeLessThanOrEqual(BOW_LEAN + 1e-9);
        const call = curtainCallPose(t);
        expect(call.amount).toBeGreaterThanOrEqual(0);
        expect(call.amount).toBeLessThanOrEqual(CALL_PEAK + 1e-9);
        expect(call.hat).toBeGreaterThanOrEqual(0);
        expect(call.hat).toBeLessThanOrEqual(1 + 1e-9);
        const orbit = batOrbit(Math.min(i, n - 1), n, t);
        expect(orbit.height).toBeGreaterThanOrEqual(0);
        expect(orbit.height).toBeLessThanOrEqual(1);
        expect(Number.isFinite(orbit.angle)).toBe(true);
      }),
      { numRuns: 300 },
    );
  });

  it('from MOMENT_SECONDS on, nothing is moving: no lean, no shadow, no bats', () => {
    fc.assert(
      fc.property(lateTime, fc.integer({ min: 0, max: 8 }), (t, i) => {
        expect(MOMENT_SECONDS).toBeLessThan(2);
        expect(bowPose(t).lean).toBe(0);
        expect(curtainCallPose(t)).toEqual({ amount: 0, hat: 0 });
        expect(batOrbit(i, 9, t).visible).toBe(false);
      }),
      { numRuns: 200 },
    );
  });
});
