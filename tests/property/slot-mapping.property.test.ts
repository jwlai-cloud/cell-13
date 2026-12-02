// Property 20: Slot mapping is a bijection
// **Validates: Requirements 7.1, 7.2, 7.3, 22.1**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { allSlots, cellToSlot, slotToCell } from '../../src/ui/hotel/slots';

const gridArb = fc.record({ columns: fc.integer({ min: 1, max: 6 }), rows: fc.integer({ min: 1, max: 6 }) });

describe('Property 20: Slot mapping is a bijection', () => {
  it('slotToCell inverts cellToSlot for every Cell of every Grid', () => {
    fc.assert(
      fc.property(gridArb, (grid) => {
        for (const { cell, col, floor } of allSlots(grid)) {
          expect(cellToSlot(cell)).toEqual({ col, floor });
          expect(slotToCell({ col, floor })).toBe(cell);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('gives one distinct Slot per Cell, columns by rows in all', () => {
    fc.assert(
      fc.property(gridArb, (grid) => {
        const slots = allSlots(grid);
        expect(slots).toHaveLength(grid.columns * grid.rows);
        expect(new Set(slots.map((s) => s.cell)).size).toBe(slots.length);
        expect(new Set(slots.map((s) => `${s.col},${s.floor}`)).size).toBe(slots.length);
        for (const s of slots) {
          expect(s.col).toBeGreaterThanOrEqual(0);
          expect(s.col).toBeLessThan(grid.columns);
          expect(s.floor).toBeGreaterThanOrEqual(0);
          expect(s.floor).toBeLessThan(grid.rows);
        }
      }),
      { numRuns: 200 },
    );
  });
});
