import { describe, expect, it } from 'vitest';
import { PENTATONIC_SEMITONES, ROOT_FREQUENCY, valueToFrequency } from '../../../src/audio/pitch';

function isOnScale(freq: number, root: number): boolean {
  const semitones = 12 * Math.log2(freq / root);
  const rounded = Math.round(semitones);
  if (Math.abs(semitones - rounded) > 1e-9) return false;
  const inOctave = ((rounded % 12) + 12) % 12;
  return PENTATONIC_SEMITONES.includes(inOctave);
}

describe('valueToFrequency', () => {
  it('maps value 0 to the root', () => {
    expect(valueToFrequency(0)).toBe(ROOT_FREQUENCY);
    expect(valueToFrequency(0, 220)).toBe(220);
  });

  it('maps value 50 higher than value 0', () => {
    expect(valueToFrequency(50)).toBeGreaterThan(valueToFrequency(0));
  });

  it('maps 999 to the highest step', () => {
    const top = valueToFrequency(999);
    for (let v = 0; v < 999; v++) {
      expect(valueToFrequency(v)).toBeLessThanOrEqual(top);
    }
    // step 19: degree 4 (10 semitones), octave 3
    expect(top).toBeCloseTo(ROOT_FREQUENCY * Math.pow(2, (10 + 36) / 12), 6);
  });

  it('puts every value from 0 to 999 on the scale', () => {
    for (let v = 0; v <= 999; v++) {
      expect(isOnScale(valueToFrequency(v), ROOT_FREQUENCY)).toBe(true);
    }
  });

  it('never decreases as the value rises', () => {
    let previous = valueToFrequency(0);
    for (let v = 1; v <= 999; v++) {
      const current = valueToFrequency(v);
      expect(current).toBeGreaterThanOrEqual(previous);
      previous = current;
    }
  });

  it('returns identical results on repeat calls', () => {
    for (const v of [0, 1, 49, 50, 500, 998, 999]) {
      expect(valueToFrequency(v)).toBe(valueToFrequency(v));
    }
  });
});
