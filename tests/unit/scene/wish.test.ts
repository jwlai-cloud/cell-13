import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import { checkObjectives } from '../../../src/level/objectives';
import { loadLevelFromJson } from '../../../src/level/validate';
import type { LevelSchema } from '../../../src/level/schema';
import { deriveSceneState } from '../../../src/scene/deriveSceneState';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';
import level6Text from '../../../levels/level-6.json?raw';
import level7Text from '../../../levels/level-7.json?raw';

function load(text: string): LevelSchema {
  const result = loadLevelFromJson(text);
  if (!result.ok) throw new Error(`${result.fieldPath}: ${result.reason}`);
  return result.level;
}

function guests(level: LevelSchema, cells: Record<string, string>) {
  const result = evaluate(new Map(Object.entries(cells)), level.grid);
  return deriveSceneState(level, result, checkObjectives(level, result), 0, false, 'B2').guests;
}

describe('deriveSceneState wish (Charm 4.5, 4.6)', () => {
  const level1 = load(level1Text);
  const level2 = load(level2Text);

  it('fills a Guest wish from the Level while its objective is unmet', () => {
    const [guest] = guests(level1, {});
    expect(guest!.wish).toBe(level1.guests[0]!.wish);
    expect(guest!.wish).not.toBeNull();
  });

  it('clears the wish once the objective is met', () => {
    const cell = level1.rooms[0]!.cell;
    expect(guests(level1, { [cell]: '5' })[0]!.wish).toBeNull();
  });

  it('keeps the wish until the Guest reaches the target Room (Level 2)', () => {
    const source = level2.rooms.find((r) => r.id === 'lobby')!.cell;
    const target = level2.rooms.find((r) => r.id !== 'lobby')!.cell;
    expect(guests(level2, { [source]: '7' })[0]!.wish).toBe(level2.guests[0]!.wish);
    expect(guests(level2, { [source]: '7', [target]: `=${source}` })[0]!.wish).toBeNull();
  });

  it('gives the Guest in the target Room of a formula goal its wish until that goal is met (Levels 6 and 7)', () => {
    const tower = load(level6Text);
    const roof = (cells: Record<string, string>) => guests(tower, { ...tower.initialCells, ...cells }).find((g) => g.guestId === 'ghost-c')!;
    expect(roof({}).wish).toBe(tower.guests.find((g) => g.id === 'ghost-c')!.wish);
    expect(roof({ B2: '=SUM(A1:A3)', C3: '=SUM(B1:B2)' }).wish).toBeNull();
    // A Guest whose home is not the target Room gets no wish from that goal.
    expect(guests(tower, tower.initialCells).find((g) => g.guestId === 'ghost-b')!.wish).toBeNull();
    const seance = load(level7Text);
    const host = guests(seance, seance.initialCells).find((g) => g.guestId === 'ghost-c')!;
    expect(host.wish).toBe(seance.guests.find((g) => g.id === 'ghost-c')!.wish);
  });

  it('gives null for a Guest with no wish', () => {
    const noWish: LevelSchema = {
      ...level1,
      guests: level1.guests.map(({ wish: _wish, ...rest }) => rest),
    };
    expect(guests(noWish, {})[0]!.wish).toBeNull();
  });
});
