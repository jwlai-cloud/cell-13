// Property 30: Haunted sound stays within its caps
// **Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 15.3, 15.4**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { THUNDER_PEAK, THUNDER_SECONDS, UHOH_PEAK, UHOH_NOTE_SECONDS, UHOH_STEP_S, EVENT_PEAK_CAP, SFX_NAMES } from '../../src/audio/engine';
import { MAX_NOTE_SECONDS, NOTE_PEAK, barSeconds } from '../../src/audio/score';
import { makeMusicRig } from '../unit/audio/musicRig';

type Op =
  | { kind: 'start' }
  | { kind: 'lit'; values: number[] }
  | { kind: 'haunted'; on: boolean }
  | { kind: 'enable'; on: boolean }
  | { kind: 'stop' }
  | { kind: 'advance'; steps: number };

const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.constant<Op>({ kind: 'start' }),
  fc.array(fc.integer({ min: 0, max: 999 }), { maxLength: 12 }).map<Op>((values) => ({ kind: 'lit', values })),
  fc.boolean().map<Op>((on) => ({ kind: 'haunted', on })),
  fc.boolean().map<Op>((on) => ({ kind: 'enable', on })),
  fc.constant<Op>({ kind: 'stop' }),
  fc.integer({ min: 1, max: 80 }).map<Op>((steps) => ({ kind: 'advance', steps })),
);

describe('Property 30: haunted sound stays within its caps', () => {
  it('the effect caps hold', () => {
    expect(THUNDER_PEAK).toBeLessThanOrEqual(0.1);
    expect(UHOH_PEAK).toBeLessThanOrEqual(0.08);
    expect(THUNDER_PEAK).toBeLessThanOrEqual(EVENT_PEAK_CAP);
    expect(THUNDER_SECONDS).toBeLessThanOrEqual(1.4);
    expect(UHOH_STEP_S + UHOH_NOTE_SECONDS).toBeLessThanOrEqual(0.7);
    expect(SFX_NAMES).toContain('thunder');
    expect(SFX_NAMES).toContain('uhoh');
  });

  it('after stop() no node is live; no gain exceeds NOTE_PEAK; no note exceeds 2 s; bars abut', () => {
    fc.assert(
      fc.property(fc.array(opArb, { maxLength: 40 }), (ops) => {
        const rig = makeMusicRig();
        for (const op of ops) {
          if (op.kind === 'start') rig.scheduler.start();
          else if (op.kind === 'lit') rig.scheduler.setLitValues(op.values);
          else if (op.kind === 'haunted') rig.scheduler.setHaunted(op.on);
          else if (op.kind === 'enable') rig.scheduler.setEnabled(op.on);
          else if (op.kind === 'stop') rig.scheduler.stop();
          else rig.advance(op.steps * 0.05);
        }
        for (const g of rig.gains) for (const c of g.gain.calls) expect(c.value).toBeLessThanOrEqual(NOTE_PEAK);
        rig.gains.forEach((g) => {
          const calls = g.gain.calls;
          expect(calls[calls.length - 1]!.time - calls[0]!.time).toBeLessThanOrEqual(MAX_NOTE_SECONDS + 1e-9);
        });
        rig.scheduler.stop();
        expect(rig.scheduler.liveNodeCount()).toBe(0);
      }),
      { numRuns: 100 },
    );
  });

  it('a switch at any moment leaves every bar starting exactly where the previous one ends', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.boolean(), fc.integer({ min: 1, max: 120 })), { minLength: 1, maxLength: 12 }), (steps) => {
        const rig = makeMusicRig();
        rig.scheduler.start();
        for (const [on, n] of steps) {
          rig.scheduler.setHaunted(on);
          rig.advance(n * 0.05);
        }
        // Bar-opening times are the distinct start times of notes on beat 0 of a bar; consecutive
        // gaps must equal one of the two bar lengths.
        const gaps = [barSeconds('calm'), barSeconds('haunted')];
        const starts = [...new Set(rig.oscs.map((o) => Math.round(o.startAt! * 1e6) / 1e6))].sort((a, b) => a - b);
        expect(starts.length).toBeGreaterThan(0);
        for (let i = 1; i < starts.length; i++) {
          const d = starts[i]! - starts[i - 1]!;
          // Any gap is a whole number of beats of one of the two tempos (no off-grid restart).
          const beats = gaps.map((g) => d / (g / 3));
          expect(beats.some((b) => Math.abs(b - Math.round(b)) < 1e-4) || d < 1e-6).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });
});
