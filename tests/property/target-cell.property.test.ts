// Property 18: The target Cell is an unmet objective's Room Cell
// **Validates: Requirements 4.2, 4.3, 4.4**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { nextTargetCell } from '../../src/level/goals';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import level1Text from '../../levels/level-1.json?raw';
import level2Text from '../../levels/level-2.json?raw';

function load(text: string) {
  const loaded = loadLevelFromJson(text);
  if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
  return loaded.level;
}

const levels = [load(level1Text), load(level2Text)];

const textArb = fc.constantFrom('', '0', '5', '7', '999', '=A1', '=B1', '=B2', 'x');
const cellsArb = fc.dictionary(fc.constantFrom('A1', 'B1', 'B2', 'C3'), textArb, { noNullPrototype: true });
const touchedArb = fc.uniqueArray(fc.constantFrom('A1', 'B1', 'B2', 'C3'), { maxLength: 4 });

describe('Property 18: The target Cell is an unmet objective Room Cell', () => {
  it('is null or the first unmet objective Room Cell, and null when touched or all met', () => {
    fc.assert(
      fc.property(fc.constantFrom(...levels), cellsArb, touchedArb, (level, cells, touchedList) => {
        const report = checkObjectives(level, evaluate(new Map(Object.entries(cells)), level.grid));
        const touched = new Set<string>(touchedList);
        const target = nextTargetCell(level, report, touched);
        const unmet = report.statuses.find((s) => !s.met);
        if (!unmet) {
          expect(target).toBeNull();
          return;
        }
        const objective = unmet.objective;
        if (objective.kind !== 'guestReachesRoom' && objective.kind !== 'roomLit' && objective.kind !== 'roomSumsRooms') {
          throw new Error(`unexpected objective kind ${objective.kind}`);
        }
        const roomId = objective.kind === 'guestReachesRoom' ? objective.targetRoomId : objective.roomId;
        const expected = level.rooms.find((r) => r.id === roomId)!.cell;
        if (touched.has(expected)) {
          expect(target).toBeNull();
        } else {
          expect(target).toBe(expected);
        }
      }),
      { numRuns: 200 },
    );
  });
});
