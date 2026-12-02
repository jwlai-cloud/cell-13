import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import { checkObjectives } from '../../../src/level/objectives';
import { loadLevelFromJson } from '../../../src/level/validate';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';

function load(text: string) {
  const result = loadLevelFromJson(text);
  if (!result.ok) throw new Error(`${result.fieldPath}: ${result.reason}`);
  return result.level;
}

const level1 = load(level1Text);
const level2 = load(level2Text);

function check(level: typeof level2, cells: Record<string, string>) {
  return checkObjectives(level, evaluate(new Map(Object.entries(cells)), level.grid));
}

function corridorObjective() {
  const o = level2.objectives.find((x) => x.kind === 'guestReachesRoom');
  if (!o || o.kind !== 'guestReachesRoom') throw new Error('no guestReachesRoom objective');
  const source = level2.rooms.find((r) => r.id === o.sourceRoomId)!.cell;
  const target = level2.rooms.find((r) => r.id === o.targetRoomId)!.cell;
  return { objective: o, source, target };
}

describe('checkObjectives', () => {
  it('roomLit is met when the room cell is above 0 and not otherwise', () => {
    const cell = level1.rooms[0]!.cell;
    expect(check(level1, {}).allMet).toBe(false);
    expect(check(level1, { [cell]: '0' }).allMet).toBe(false);
    expect(check(level1, { [cell]: '5' }).allMet).toBe(true);
  });

  it('a plain number equal to the source value does not meet guestReachesRoom', () => {
    const { objective, source, target } = corridorObjective();
    const report = check(level2, { [source]: '7', [target]: '7' });
    expect(report.statuses.find((s) => s.objective === objective)?.met).toBe(false);
  });

  it('a reference to a lit source meets guestReachesRoom', () => {
    const { objective, source, target } = corridorObjective();
    const report = check(level2, { [source]: '7', [target]: `=${source}` });
    expect(report.statuses.find((s) => s.objective === objective)?.met).toBe(true);
  });

  it('an unlit source makes guestReachesRoom false again', () => {
    const { objective, source, target } = corridorObjective();
    const report = check(level2, { [source]: '0', [target]: `=${source}` });
    expect(report.statuses.find((s) => s.objective === objective)?.met).toBe(false);
  });
});

describe('a Level with no objectives', () => {
  it('is never reported as all met', () => {
    const none = { ...level1, objectives: [] };
    expect(check(none, { B2: '5' }).allMet).toBe(false);
  });
});
