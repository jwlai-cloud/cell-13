// Property 17: The goal list mirrors the objectives
// **Validates: Requirements 3.2, 3.4, 3.10**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { buildGoalList } from '../../src/level/goals';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import { GOAL_DEFAULTS } from '../../src/auditor/uiCopy';
import level1Text from '../../levels/level-1.json?raw';
import level2Text from '../../levels/level-2.json?raw';

function load(text: string) {
  const loaded = loadLevelFromJson(text);
  if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
  return loaded.level;
}

const levels = [load(level1Text), load(level2Text)];

// Cell text from a small pool: empty, numbers, direct references and junk.
const textArb = fc.constantFrom('', '0', '5', '7', '999', '=A1', '=B1', '=B2', 'x', '-1');
const cellsArb = fc.dictionary(fc.constantFrom('A1', 'B1', 'B2', 'C3'), textArb, { noNullPrototype: true });

describe('Property 17: The goal list mirrors the objectives', () => {
  it('has one item per objective, done equals met, allDone needs a non-empty list', () => {
    fc.assert(
      fc.property(fc.constantFrom(...levels), cellsArb, fc.nat({ max: 5 }), (level, cells, number) => {
        const report = checkObjectives(level, evaluate(new Map(Object.entries(cells)), level.grid));
        const goals = buildGoalList(level, number + 1, 6, report, GOAL_DEFAULTS);
        expect(goals.items).toHaveLength(level.objectives.length);
        goals.items.forEach((item, i) => {
          expect(item.done).toBe(report.statuses[i]!.met);
          expect(item.text.length).toBeGreaterThan(0);
        });
        expect(goals.allDone).toBe(goals.items.length > 0 && goals.items.every((i) => i.done));
        expect(goals.levelName).toBe(level.name);
      }),
      { numRuns: 200 },
    );
  });

  it('allDone is false for a level with no objectives', () => {
    const empty = { ...levels[0]!, objectives: [] };
    const report = checkObjectives(empty, evaluate(new Map(), empty.grid));
    expect(buildGoalList(empty, null, 3, report, GOAL_DEFAULTS).allDone).toBe(false);
  });
});
