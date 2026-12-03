import { describe, expect, it } from 'vitest';
import {
  FINALE_SECONDS,
  FINALE_STEPS,
  FIGURE_SINK_AT,
  FLY_AT,
  FLY_SECONDS,
  HAT_TIP_AT,
  UNFOLD_SECONDS,
  finaleStepsDue,
  unfoldProgress,
  type FinaleStep,
} from '../../../../src/ui/hotel/finale';
import { FIGURE_SECONDS } from '../../../../src/ui/hotel/haunt';
import { TIP_SECONDS } from '../../../../src/ui/hotel/parts/shadow';

/** Walk a run of 60 fps frames and collect every step in the order it comes due. */
function run(seconds: number): FinaleStep[] {
  const out: FinaleStep[] = [];
  let last = -1;
  let elapsed = 0;
  for (let i = 0; i <= Math.round(seconds * 60); i++) {
    out.push(...finaleStepsDue(last, elapsed));
    last = elapsed;
    elapsed += 1 / 60;
  }
  return out;
}

describe('Finale timeline (Haunting 10.1 to 10.4)', () => {
  it('runs every step exactly once, in order: unfold, burst, rise, fly, tip hat, sink, done', () => {
    expect(run(FINALE_SECONDS + 1)).toEqual(['unfold', 'burst', 'rise', 'fly', 'tipHat', 'sink', 'done']);
  });

  it('never repeats a step on a later frame or after the end', () => {
    expect(finaleStepsDue(FINALE_SECONDS, FINALE_SECONDS + 5)).toEqual([]);
    expect(finaleStepsDue(0.3, 0.3)).toEqual([]);
  });

  it('includes the steps at time 0 on the first frame', () => {
    expect(finaleStepsDue(-1, 0)).toEqual(['unfold', 'burst', 'rise']);
  });

  it('unfolds the room over 1.2 s', () => {
    expect(UNFOLD_SECONDS).toBe(1.2);
    expect(unfoldProgress(-1)).toBe(0);
    expect(unfoldProgress(0)).toBe(0);
    expect(unfoldProgress(UNFOLD_SECONDS / 2)).toBeCloseTo(0.5, 5);
    expect(unfoldProgress(UNFOLD_SECONDS)).toBe(1);
    expect(unfoldProgress(99)).toBe(1);
    expect(unfoldProgress(NaN)).toBe(0);
  });

  it('flies the Guests for at most 2 s and ends the flights before the Finale ends', () => {
    expect(FLY_SECONDS).toBeLessThanOrEqual(2);
    expect(FLY_AT + FLY_SECONDS).toBeLessThanOrEqual(FINALE_SECONDS);
  });

  it('tips the hat once the figure is fully up, and sinks him after the tip, within the Finale', () => {
    expect(HAT_TIP_AT).toBeGreaterThanOrEqual(FIGURE_SECONDS);
    expect(FIGURE_SINK_AT).toBeGreaterThanOrEqual(HAT_TIP_AT + TIP_SECONDS);
    expect(FIGURE_SINK_AT + FIGURE_SECONDS).toBeLessThanOrEqual(FINALE_SECONDS + 0.2);
  });

  it('lists the steps in time order', () => {
    const times = FINALE_STEPS.map((s) => s.at);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(FINALE_STEPS[FINALE_STEPS.length - 1]!.step).toBe('done');
  });
});
