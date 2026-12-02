// Property 23: Seats are unique and in range.
// **Validates: Requirements 20.8, 20.9**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import { deriveSceneState } from '../../src/scene/deriveSceneState';
import level3Text from '../../levels/level-3.json?raw';

const loaded = loadLevelFromJson(level3Text);
if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
const level = loaded.level;

const valueArb = fc.integer({ min: 1, max: 999 }).map(String);
const sumArb = fc.constantFrom('=SUM(A1:C1)', '=SUM(C1:A1)', '=SUM(A1:B1)', '=SUM(B1:C1)', '=SUM(A1:A1)', '=A1', '7', '');

describe('Property 23: seats are unique and in range', () => {
  it('seats distinct, in-range, dependency-ordered guests whenever roomSumsRooms is met', () => {
    fc.assert(
      fc.property(valueArb, valueArb, valueArb, sumArb, (a, b, c, text) => {
        const result = evaluate(new Map([['A1', a], ['B1', b], ['C1', c], ['B2', text]]), level.grid);
        const objectives = checkObjectives(level, result);
        const scene = deriveSceneState(level, result, objectives, 0, false, 'B2');
        const dining = scene.rooms.find((r) => r.roomId === 'dining')!;
        const seated = scene.guests.filter((g) => g.seat >= 0);
        if (!objectives.statuses.some((s) => s.objective.kind === 'roomSumsRooms' && s.met)) {
          expect(seated).toHaveLength(0);
          return;
        }
        const seatNumbers = seated.map((g) => g.seat);
        expect(new Set(seatNumbers).size).toBe(seatNumbers.length);
        for (const g of seated) {
          expect(g.roomId).toBe('dining');
          expect(g.seat).toBeLessThan(dining.seats);
        }
        // Ordered like the dining Cell's dependency list.
        const deps = result.dependencies.get('B2') ?? [];
        const homeCell = (guestId: string): string =>
          level.rooms.find((r) => r.id === level.guests.find((g) => g.id === guestId)!.roomId)!.cell;
        for (const g of seated) expect(g.seat).toBe(deps.indexOf(homeCell(g.guestId)));
        const bySeat = [...seated].sort((x, y) => x.seat - y.seat).map((g) => deps.indexOf(homeCell(g.guestId)));
        expect(bySeat).toEqual([...bySeat].sort((x, y) => x - y));
      }),
      { numRuns: 200 },
    );
  });
});
