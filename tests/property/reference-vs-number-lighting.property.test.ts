// Property 11: Target Room lighting via reference versus plain number
// **Validates: Requirements 13.8, 13.9**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import level2Text from '../../levels/level-2.json?raw';

const loaded = loadLevelFromJson(level2Text);
if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
const level = loaded.level;

const objective = level.objectives.find((o) => o.kind === 'guestReachesRoom');
if (!objective || objective.kind !== 'guestReachesRoom') throw new Error('no guestReachesRoom objective');
const sourceCell = level.rooms.find((r) => r.id === objective.sourceRoomId)!.cell;
const targetCell = level.rooms.find((r) => r.id === objective.targetRoomId)!.cell;

function objectiveMet(cells: Record<string, string>): boolean {
  const report = checkObjectives(level, evaluate(new Map(Object.entries(cells)), level.grid));
  return report.statuses.find((s) => s.objective === objective)!.met;
}

describe('Property 11: Target Room lighting via reference versus plain number', () => {
  it('a plain number equal to the lit source value never meets the objective', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 999 }), (value) => {
        expect(objectiveMet({ [sourceCell]: String(value), [targetCell]: String(value) })).toBe(false);
      }),
      { numRuns: 200 },
    );
  });

  it('a direct reference to the lit source always meets the objective', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 999 }), (value) => {
        expect(objectiveMet({ [sourceCell]: String(value), [targetCell]: `=${sourceCell}` })).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  it('a plain number produces no dependency entry for the target, a reference does', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 999 }), (value) => {
        const plain = evaluate(new Map([[sourceCell, String(value)], [targetCell, String(value)]]), level.grid);
        expect(plain.dependencies.get(targetCell) ?? []).not.toContain(sourceCell);
        const ref = evaluate(new Map([[sourceCell, String(value)], [targetCell, `=${sourceCell}`]]), level.grid);
        expect(ref.dependencies.get(targetCell)).toContain(sourceCell);
      }),
      { numRuns: 200 },
    );
  });

  it('a reference to an unlit source does not meet the objective', () => {
    expect(objectiveMet({ [sourceCell]: '0', [targetCell]: `=${sourceCell}` })).toBe(false);
  });
});
