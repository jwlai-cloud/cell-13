// Property 10: Pitch mapping is monotonic and always on the scale
// **Validates: Requirements 15.8**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { PENTATONIC_SEMITONES, valueToFrequency } from '../../src/audio/pitch';

const valueArb = fc.integer({ min: 0, max: 999 });
const rootArb = fc.double({ min: 20, max: 2000, noNaN: true });

/** Semitone offset implied by a frequency, relative to the root. */
function impliedSemitones(freq: number, root: number): number {
  return 12 * Math.log2(freq / root);
}

describe('Property 10: pitch mapping is monotonic and on the scale', () => {
  it('frequency never decreases as value increases', () => {
    fc.assert(
      fc.property(valueArb, valueArb, rootArb, (a, b, root) => {
        const v1 = Math.min(a, b);
        const v2 = Math.max(a, b);
        expect(valueToFrequency(v1, root)).toBeLessThanOrEqual(valueToFrequency(v2, root));
      }),
      { numRuns: 200 },
    );
  });

  it('every frequency is on the scale: offset equals a degree plus 12 per octave', () => {
    fc.assert(
      fc.property(valueArb, rootArb, (value, root) => {
        const semitones = impliedSemitones(valueToFrequency(value, root), root);
        const rounded = Math.round(semitones);
        expect(Math.abs(semitones - rounded)).toBeLessThan(1e-9);
        expect(rounded).toBeGreaterThanOrEqual(0);
        const octave = Math.floor(rounded / 12);
        const degreeOffset = rounded - 12 * octave;
        expect(PENTATONIC_SEMITONES).toContain(degreeOffset);
      }),
      { numRuns: 200 },
    );
  });
});
