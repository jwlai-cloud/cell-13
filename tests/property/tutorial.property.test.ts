// Feature: mansion, Property 35: The tutorial only finishes on a real commit or a skip
// **Validates: Requirements 16.5, 16.6, 16.8, 16.10, 16.11**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { isLightingNumber, stepTutorial, type TutorialEvent, type TutorialStep } from '../../src/guide/tutorial';

const cellArb = fc.constantFrom('A1', 'B1', 'C1', 'A2', 'B2', 'C2', 'A3', 'B3', 'C3', 'B2', 'B2');
const textArb = fc.oneof(
  fc.integer({ min: 0, max: 1200 }).map(String),
  fc.constantFrom('', '=A1', '=SUM(A1:C1)', ' 5 ', 'abc', '-1', '13'),
);
const eventArb: fc.Arbitrary<TutorialEvent> = fc.oneof(
  cellArb.map((cell) => ({ type: 'click' as const, cell })),
  cellArb.map((cell) => ({ type: 'select' as const, cell })),
  fc.tuple(cellArb, textArb).map(([cell, text]) => ({ type: 'draft' as const, cell, text })),
  fc.tuple(cellArb, textArb).map(([cell, text]) => ({ type: 'commit' as const, cell, text })),
  fc.constant({ type: 'skip' as const }),
);

describe('Property 35: tutorial', () => {
  it('stays in 1, 2, 3 or done; ends only on a skip or a lighting commit to B2; done stays done; leaving B2 restarts', () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 30 }), (events) => {
        let step: TutorialStep = 1;
        for (const e of events) {
          const next = stepTutorial(step, e);
          expect([1, 2, 3, 'done']).toContain(next);
          if (step === 'done') expect(next).toBe('done');
          if (step !== 'done' && next === 'done') {
            const real = e.type === 'skip' || (e.type === 'commit' && e.cell === 'B2' && isLightingNumber(e.text));
            expect(real).toBe(true);
          }
          if ((step === 2 || step === 3) && (e.type === 'select' || e.type === 'click') && e.cell !== 'B2') expect(next).toBe(1);
          step = next;
        }
      }),
      { numRuns: 300 },
    );
  });
});
