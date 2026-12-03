// Feature: mansion, Property 32: Inserting a reference puts exactly that text at the cursor
// **Validates: Requirements 13.2, 13.5, 13.7, 14.3, 14.4**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { backspaceAt, insertAt, MAX_DRAFT } from '../../src/guide/draftEdit';

const addressArb = fc
  .tuple(fc.integer({ min: 0, max: 5 }), fc.integer({ min: 1, max: 6 }))
  .map(([c, r]) => `${String.fromCharCode(65 + c)}${r}`);
const draftArb = fc.string({ maxLength: MAX_DRAFT });
const draftWithSelection = draftArb.chain((d) =>
  fc.tuple(fc.integer({ min: 0, max: d.length }), fc.integer({ min: 0, max: d.length })).map(([a, b]) => ({
    draft: d,
    start: Math.min(a, b),
    end: Math.max(a, b),
  })),
);

describe('Property 32: insert at the cursor', () => {
  it('insertAt writes exactly the address over the selection, or null past 64 characters', () => {
    fc.assert(
      fc.property(draftWithSelection, fc.oneof(addressArb, addressArb.map((a) => `${a}:${a}`)), ({ draft, start, end }, text) => {
        const expected = draft.slice(0, start) + text + draft.slice(end);
        const got = insertAt(draft, start, end, text);
        if (expected.length > MAX_DRAFT) {
          expect(got).toBeNull();
        } else {
          expect(got).toEqual({ draft: expected, cursor: start + text.length });
        }
      }),
      { numRuns: 300 },
    );
  });

  it('backspaceAt removes the selection or one character before the cursor, never below 0', () => {
    fc.assert(
      fc.property(draftWithSelection, ({ draft, start, end }) => {
        const got = backspaceAt(draft, start, end);
        if (start !== end) {
          expect(got).toEqual({ draft: draft.slice(0, start) + draft.slice(end), cursor: start });
        } else if (start === 0) {
          expect(got).toEqual({ draft, cursor: 0 });
        } else {
          expect(got).toEqual({ draft: draft.slice(0, start - 1) + draft.slice(start), cursor: start - 1 });
        }
        expect(got.cursor).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 300 },
    );
  });
});
