// Property 24: Squash and stretch preserves volume
// **Validates: Requirements 13.7, 21.1**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { squashStretch } from '../../src/ui/hotel/tween';

describe('Property 24: squash and stretch preserves volume', () => {
  it('sx * sy is 1 for any speed', () => {
    fc.assert(
      fc.property(fc.double({ min: -0.9, max: 2, noNaN: true }), (speed) => {
        const { sx, sy } = squashStretch(speed);
        expect(sx * sy).toBeCloseTo(1, 9);
        expect(sx).toBeGreaterThan(0);
        expect(sy).toBeGreaterThan(0);
      }),
      { numRuns: 200 },
    );
  });

  it('stays finite and volume-preserving for any number, including out of range', () => {
    fc.assert(
      fc.property(fc.double({ noNaN: false }), (speed) => {
        const { sx, sy } = squashStretch(speed);
        expect(Number.isFinite(sx) && Number.isFinite(sy)).toBe(true);
        expect(sx * sy).toBeCloseTo(1, 9);
      }),
      { numRuns: 200 },
    );
  });
});
