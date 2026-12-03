import { describe, expect, it } from 'vitest';
import { autoHint, hintFor, hintPulse } from '../../../src/guide/hints';

const notes = { hint: 'A nudge.' };

describe('hintFor: the Hint_Ladder per mode', () => {
  it('steps and nudge show notes.hint on every press', () => {
    for (const mode of ['steps', 'nudge'] as const) {
      for (const presses of [1, 2, 5]) expect(hintFor(mode, presses, notes, 'Try =A1')).toBe('A nudge.');
    }
  });
  it('goal shows notes.hint first, then the answer', () => {
    expect(hintFor('goal', 1, notes, 'Try =SUM(B1:B2)')).toBe('A nudge.');
    expect(hintFor('goal', 2, notes, 'Try =SUM(B1:B2)')).toBe('Try =SUM(B1:B2)');
    expect(hintFor('goal', 4, notes, 'Try =SUM(B1:B2)')).toBe('Try =SUM(B1:B2)');
    expect(hintFor('goal', 3, notes)).toBe('A nudge.');
  });
});

describe('hintPulse and autoHint', () => {
  it('pulses after two Wrong_Tries or on the idle timer, never while a hint is open', () => {
    expect(hintPulse(0, false, false)).toBe(false);
    expect(hintPulse(1, false, false)).toBe(false);
    expect(hintPulse(2, false, false)).toBe(true);
    expect(hintPulse(0, false, true)).toBe(true);
    expect(hintPulse(3, true, true)).toBe(false);
  });
  it('opens the hint once, at three Wrong_Tries', () => {
    expect(autoHint(2, false)).toBe(false);
    expect(autoHint(3, false)).toBe(true);
    expect(autoHint(3, true)).toBe(false);
    expect(autoHint(4, true)).toBe(false);
  });
});
