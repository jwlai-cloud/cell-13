import { describe, expect, it } from 'vitest';
import fc from 'fast-check';

describe('test harness', () => {
  it('runs Vitest', () => {
    expect(1 + 1).toBe(2);
  });

  it('runs fast-check', () => {
    fc.assert(fc.property(fc.integer(), (n) => n + 0 === n));
  });
});
