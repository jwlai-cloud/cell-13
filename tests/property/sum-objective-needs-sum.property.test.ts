// Property 19: The roomSumsRooms objective needs a SUM, not a number
// **Validates: Requirements 20.4, 20.5**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { checkObjectives } from '../../src/level/objectives';
import type { LevelSchema } from '../../src/level/schema';

const level: LevelSchema = {
  schemaVersion: 1,
  id: 'level-sum',
  name: 'The Long Table',
  grid: { columns: 3, rows: 2 },
  initialCells: {},
  rooms: [
    { id: 'a', cell: 'A1', position: { col: 0, floor: 0 } },
    { id: 'b', cell: 'B1', position: { col: 1, floor: 0 } },
    { id: 'c', cell: 'C1', position: { col: 2, floor: 0 } },
    { id: 'dining', cell: 'B2', position: { col: 1, floor: 1 }, span: 3 },
  ],
  guests: [],
  objectives: [{ kind: 'roomSumsRooms', roomId: 'dining', sourceRoomIds: ['a', 'b', 'c'] }],
  storedSolution: [{ cell: 'B2', text: '=SUM(A1:C1)' }],
  notes: { opening: 'Open.', hint: 'Hint.', solved: 'Done.' },
};

const sourceArb = fc.integer({ min: 0, max: 999 }).map(String);
const diningArb = fc.oneof(
  fc.integer({ min: 0, max: 999 }).map(String),
  fc.constantFrom('', '=A1', '=B1', '=C1', '=SUM(A1:B1)', '=SUM(B1:C1)', '=SUM(A1:C1)', '=SUM(C1:A1)', 'x'),
);

describe('Property 19: roomSumsRooms needs a SUM, not a number', () => {
  it('is met exactly when every source is lit and the dining cell depends on every source', () => {
    fc.assert(
      fc.property(sourceArb, sourceArb, sourceArb, diningArb, (a, b, c, text) => {
        const cells = new Map([['A1', a], ['B1', b], ['C1', c], ['B2', text]]);
        const result = evaluate(cells, level.grid);
        const met = checkObjectives(level, result).allMet;
        const deps = result.dependencies.get('B2') ?? [];
        const expected =
          (result.values.get('B2') ?? 0) > 0 &&
          ['A1', 'B1', 'C1'].every((cell) => (result.values.get(cell) ?? 0) > 0 && deps.includes(cell));
        expect(met).toBe(expected);
      }),
      { numRuns: 300 },
    );
  });

  it('a plain number in the dining cell never meets it', () => {
    fc.assert(
      fc.property(sourceArb, sourceArb, sourceArb, fc.integer({ min: 0, max: 999 }), (a, b, c, n) => {
        const cells = new Map([['A1', a], ['B1', b], ['C1', c], ['B2', String(n)]]);
        expect(checkObjectives(level, evaluate(cells, level.grid)).allMet).toBe(false);
      }),
      { numRuns: 200 },
    );
  });
});
