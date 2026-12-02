// Property 21: Music never leaves a node running and never exceeds its gain cap
// **Validates: Requirements 17.3, 17.4, 17.8, 17.9**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { MAX_NOTE_SECONDS, MUSIC_BUS_GAIN, NOTE_PEAK, maxVoices } from '../../src/audio/score';
import { makeMusicRig } from '../unit/audio/musicRig';

type Op =
  | { kind: 'start' }
  | { kind: 'lit'; values: number[] }
  | { kind: 'enable'; on: boolean }
  | { kind: 'stop' }
  | { kind: 'advance'; steps: number };

const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.constant<Op>({ kind: 'start' }),
  fc.array(fc.integer({ min: 0, max: 999 }), { maxLength: 12 }).map<Op>((values) => ({ kind: 'lit', values })),
  fc.boolean().map<Op>((on) => ({ kind: 'enable', on })),
  fc.constant<Op>({ kind: 'stop' }),
  fc.integer({ min: 1, max: 60 }).map<Op>((steps) => ({ kind: 'advance', steps })),
);

describe('Property 21: music never leaves a node running and never exceeds its gain cap', () => {
  it('bus gain times voices times peak is within 0.1', () => {
    expect(MUSIC_BUS_GAIN * maxVoices() * NOTE_PEAK).toBeLessThanOrEqual(0.1);
  });

  it('after stop() no node is live; no gain exceeds NOTE_PEAK; no note exceeds MAX_NOTE_SECONDS', () => {
    fc.assert(
      fc.property(fc.array(opArb, { maxLength: 30 }), (ops) => {
        const rig = makeMusicRig();
        for (const op of ops) {
          if (op.kind === 'start') rig.scheduler.start();
          else if (op.kind === 'lit') rig.scheduler.setLitValues(op.values);
          else if (op.kind === 'enable') rig.scheduler.setEnabled(op.on);
          else if (op.kind === 'stop') rig.scheduler.stop();
          else rig.advance(op.steps * 0.05);
        }
        for (const g of rig.gains) for (const c of g.gain.calls) expect(c.value).toBeLessThanOrEqual(NOTE_PEAK);
        rig.oscs.forEach((o, i) => {
          const calls = rig.gains[i]!.gain.calls;
          const start = calls[0]!.time;
          const end = calls[calls.length - 1]!.time;
          expect(end - start).toBeLessThanOrEqual(MAX_NOTE_SECONDS + 1e-9);
          expect(o.startAt).toBe(start);
        });
        rig.scheduler.stop();
        expect(rig.scheduler.liveNodeCount()).toBe(0);
      }),
      { numRuns: 100 },
    );
  });
});
