import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import { buildGoalList, guestWishes, nextTargetCell } from '../../../src/level/goals';
import { checkObjectives } from '../../../src/level/objectives';
import { loadLevelFromJson } from '../../../src/level/validate';
import { GOAL_DEFAULTS } from '../../../src/auditor/uiCopy';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';

function load(text: string) {
  const result = loadLevelFromJson(text);
  if (!result.ok) throw new Error(`${result.fieldPath}: ${result.reason}`);
  return result.level;
}

const level1 = load(level1Text);
const level2 = load(level2Text);

function report(level: typeof level2, cells: Record<string, string>) {
  return checkObjectives(level, evaluate(new Map(Object.entries(cells)), level.grid));
}

describe('buildGoalList', () => {
  it('lists one item per objective with the level label and number', () => {
    const goals = buildGoalList(level2, 2, 3, report(level2, { A1: '7' }), GOAL_DEFAULTS);
    expect(goals.levelNumber).toBe(2);
    expect(goals.levelCount).toBe(3);
    expect(goals.levelName).toBe('The Corridor');
    expect(goals.items.map((i) => i.text)).toEqual(['Keep the lobby in A1 lit', 'Send the porter from A1 to B1']);
    expect(goals.items.map((i) => i.done)).toEqual([true, false]);
    expect(goals.allDone).toBe(false);
  });

  it('ticks everything and sets allDone once solved', () => {
    const goals = buildGoalList(level2, 2, 3, report(level2, { A1: '7', B1: '=A1' }), GOAL_DEFAULTS);
    expect(goals.items.every((i) => i.done)).toBe(true);
    expect(goals.allDone).toBe(true);
  });

  it('falls back to the default sentence when an objective has no label', () => {
    const unlabelled = {
      ...level2,
      objectives: level2.objectives.map((o) => {
        const { label: _label, ...rest } = o;
        return rest as typeof o;
      }),
    };
    const goals = buildGoalList(unlabelled, 2, 3, report(unlabelled, {}), GOAL_DEFAULTS);
    expect(goals.items[0]!.text).toBe('Light up room A1');
    expect(goals.items[1]!.text).toBe('Send the guest from A1 to B1');
  });

  it('accepts a null level number and gives allDone false for no objectives', () => {
    const empty = { ...level1, objectives: [] };
    const goals = buildGoalList(empty, null, 3, report(empty, {}), GOAL_DEFAULTS);
    expect(goals.levelNumber).toBeNull();
    expect(goals.items).toEqual([]);
    expect(goals.allDone).toBe(false);
  });
});

describe('nextTargetCell', () => {
  it('points at the room of Level 1', () => {
    expect(nextTargetCell(level1, report(level1, {}), new Set())).toBe('B2');
  });

  it('points at the first unmet objective target in Level 2', () => {
    expect(nextTargetCell(level2, report(level2, { A1: '7' }), new Set())).toBe('B1');
    expect(nextTargetCell(level2, report(level2, {}), new Set())).toBe('A1');
  });

  it('is null once the cell has been touched', () => {
    expect(nextTargetCell(level1, report(level1, {}), new Set(['B2']))).toBeNull();
  });

  it('is null when all objectives are met or there are none', () => {
    expect(nextTargetCell(level1, report(level1, { B2: '5' }), new Set())).toBeNull();
    const empty = { ...level1, objectives: [] };
    expect(nextTargetCell(empty, report(empty, {}), new Set())).toBeNull();
  });
});

describe('guestWishes', () => {
  it('lists the guest of an unlit room', () => {
    expect(guestWishes(level1, report(level1, {}))).toEqual([
      { guestId: 'guest-hat', wish: "It's dark in here! Put a number in B2." },
    ]);
  });

  it('drops the wish once the objective is met', () => {
    expect(guestWishes(level1, report(level1, { B2: '5' }))).toEqual([]);
    expect(guestWishes(level2, report(level2, { A1: '7', B1: '=A1' }))).toEqual([]);
  });

  it('lists the named guest of an unmet guestReachesRoom', () => {
    expect(guestWishes(level2, report(level2, { A1: '7' })).map((w) => w.guestId)).toEqual(['porter']);
  });

  it('leaves out a guest without a wish', () => {
    const noWish = { ...level1, guests: [{ id: 'guest-hat', roomId: 'room-b2', trait: 'hat' as const }] };
    expect(guestWishes(noWish, report(noWish, {}))).toEqual([]);
  });
});
