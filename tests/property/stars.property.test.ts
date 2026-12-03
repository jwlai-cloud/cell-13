// Feature: mansion, Property 34: Stars follow the three rules
// **Validates: Requirements 18.1, 18.3, 18.5, 18.6, 18.8**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { bestStars, starsFor, totalStars, type StarResult } from '../../src/guide/stars';

const attemptArb = fc.record({
  startedAt: fc.integer({ min: 0, max: 10_000_000 }),
  duration: fc.integer({ min: 0, max: 300_000 }),
  hintShown: fc.boolean(),
});

describe('Property 34: stars', () => {
  it('starsFor gives 1 + no hint + under 60 s', () => {
    fc.assert(
      fc.property(attemptArb, ({ startedAt, duration, hintShown }) => {
        const r = starsFor({ startedAt, solvedAt: startedAt + duration, hintShown });
        expect(r.stars).toBe(1 + (hintShown ? 0 : 1) + (duration < 60_000 ? 1 : 0));
        expect(r.noHint).toBe(!hintShown);
        expect(r.fast).toBe(duration < 60_000);
      }),
      { numRuns: 200 },
    );
  });

  it('bestStars never lowers the count and totalStars never passes 3 per Level', () => {
    const levelCount = 5;
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.integer({ min: -1, max: levelCount - 1 }), attemptArb), { maxLength: 40 }), (runs) => {
        const best = new Map<number, StarResult>();
        for (const [index, a] of runs) {
          const next = starsFor({ startedAt: a.startedAt, solvedAt: a.startedAt + a.duration, hintShown: a.hintShown });
          const prev = best.get(index);
          const kept = bestStars(prev, next);
          if (prev) expect(kept.stars).toBeGreaterThanOrEqual(prev.stars);
          expect(kept.stars).toBeGreaterThanOrEqual(next.stars);
          best.set(index, kept);
          const total = totalStars(best, levelCount);
          expect(total.max).toBe(3 * levelCount);
          expect(total.stars).toBeLessThanOrEqual(total.max);
        }
      }),
      { numRuns: 200 },
    );
  });
});
