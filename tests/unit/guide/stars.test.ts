import { describe, expect, it } from 'vitest';
import { bestStars, FAST_SECONDS, starsFor, totalStars, type StarResult } from '../../../src/guide/stars';

describe('stars', () => {
  it('gives 3, 2 and 1 stars', () => {
    expect(starsFor({ startedAt: 0, solvedAt: 10_000, hintShown: false }).stars).toBe(3);
    expect(starsFor({ startedAt: 0, solvedAt: 10_000, hintShown: true }).stars).toBe(2);
    expect(starsFor({ startedAt: 0, solvedAt: 90_000, hintShown: false }).stars).toBe(2);
    expect(starsFor({ startedAt: 0, solvedAt: 90_000, hintShown: true }).stars).toBe(1);
  });
  it('59.9 s is fast and 60 s is not', () => {
    expect(starsFor({ startedAt: 1000, solvedAt: 1000 + 59_900, hintShown: false }).fast).toBe(true);
    expect(starsFor({ startedAt: 1000, solvedAt: 1000 + FAST_SECONDS * 1000, hintShown: false }).fast).toBe(false);
  });
  it('reports the reasons and the seconds', () => {
    expect(starsFor({ startedAt: 0, solvedAt: 72_400, hintShown: true })).toEqual({
      stars: 1,
      solved: true,
      noHint: false,
      fast: false,
      seconds: 72,
    });
  });
  it('bestStars keeps more stars, and on a tie the faster solve', () => {
    const a: StarResult = { stars: 2, solved: true, noHint: true, fast: false, seconds: 80 };
    const b: StarResult = { stars: 3, solved: true, noHint: true, fast: true, seconds: 30 };
    const c: StarResult = { stars: 2, solved: true, noHint: false, fast: true, seconds: 20 };
    expect(bestStars(undefined, a)).toBe(a);
    expect(bestStars(a, b)).toBe(b);
    expect(bestStars(b, a)).toBe(b);
    expect(bestStars(a, c)).toBe(c);
    expect(bestStars(c, a)).toBe(c);
  });
  it('totalStars adds the best per Level out of three each', () => {
    const r = (stars: 1 | 2 | 3): StarResult => ({ stars, solved: true, noHint: true, fast: true, seconds: 1 });
    expect(totalStars(new Map(), 5)).toEqual({ stars: 0, max: 15 });
    expect(totalStars(new Map([[0, r(3)], [1, r(2)], [4, r(1)]]), 5)).toEqual({ stars: 6, max: 15 });
    // The Sandbox (index -1) never counts.
    expect(totalStars(new Map([[-1, r(3)]]), 5)).toEqual({ stars: 0, max: 15 });
  });
});
