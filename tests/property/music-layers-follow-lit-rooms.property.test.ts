// Property 22: Music layers follow the lit rooms
// **Validates: Requirements 17.5, 17.6**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { valueToFrequency } from '../../src/audio/pitch';
import { BAR_COUNT, MAX_LAYERS, layerNotesForBar } from '../../src/audio/score';

const valuesArb = fc.array(fc.integer({ min: 1, max: 999 }), { maxLength: 12 });
const barArb = fc.integer({ min: 0, max: BAR_COUNT - 1 });

describe('Property 22: music layers follow the lit rooms', () => {
  it('layer count is min(length, MAX_LAYERS)', () => {
    fc.assert(
      fc.property(valuesArb, barArb, (values, bar) => {
        expect(layerNotesForBar(bar, values)).toHaveLength(Math.min(values.length, MAX_LAYERS));
      }),
      { numRuns: 200 },
    );
  });

  it('adding a lit value never reduces the layer count', () => {
    fc.assert(
      fc.property(valuesArb, fc.integer({ min: 1, max: 999 }), barArb, (values, extra, bar) => {
        const before = layerNotesForBar(bar, values).length;
        const after = layerNotesForBar(bar, [...values, extra]).length;
        expect(after).toBeGreaterThanOrEqual(before);
      }),
      { numRuns: 200 },
    );
  });

  it('each layer pitch is valueToFrequency of its value, one octave down for bass', () => {
    fc.assert(
      fc.property(valuesArb, barArb, (values, bar) => {
        const notes = layerNotesForBar(bar, values);
        notes.forEach((note, i) => {
          const base = valueToFrequency(values[i]!);
          expect(note.hz).toBeCloseTo(note.voice === 'bass' ? base / 2 : base, 9);
        });
      }),
      { numRuns: 200 },
    );
  });
});
