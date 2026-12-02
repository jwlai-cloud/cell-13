// Property 12: A Corridor exists exactly for each Room-to-Room dependency edge
// **Validates: Requirements 13.2, 13.4**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import type { LevelSchema } from '../../src/level/schema';
import { deriveSceneState } from '../../src/scene/deriveSceneState';
import level2Text from '../../levels/level-2.json?raw';

const loaded = loadLevelFromJson(level2Text);
if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
const baseLevel: LevelSchema = loaded.level;

const ADDRESSES = ['A1', 'B1', 'C1', 'A2', 'B2', 'C2', 'A3', 'B3', 'C3'];
const grid = { columns: 3, rows: 3 };

// Cell text: empty, a number, or a direct reference to any cell in the grid.
const cellText = fc.oneof(
  fc.constant(''),
  fc.integer({ min: 0, max: 999 }).map(String),
  fc.constantFrom(...ADDRESSES).map((a) => `=${a}`),
);

const scenario = fc.record({
  // Which cells are bound to a Room (at least one).
  roomCells: fc.subarray(ADDRESSES, { minLength: 1 }),
  texts: fc.array(cellText, { minLength: ADDRESSES.length, maxLength: ADDRESSES.length }),
});

function run(roomCells: string[], texts: string[]) {
  const level: LevelSchema = {
    ...baseLevel,
    grid,
    rooms: roomCells.map((cell, i) => ({ id: `room-${cell}`, cell, position: { col: i, floor: 0 } })),
    guests: [],
    objectives: [],
  };
  const cells = new Map<string, string>();
  ADDRESSES.forEach((a, i) => {
    if (texts[i] !== '') cells.set(a, texts[i]!);
  });
  const result = evaluate(cells, grid);
  const scene = deriveSceneState(level, result, checkObjectives(level, result), 0, false, 'B2');
  // Expected edges come from the cell text itself, not from the evaluator output.
  const expected = new Set<string>();
  ADDRESSES.forEach((a, i) => {
    const m = /^=([A-C][1-3])$/.exec(texts[i]!);
    const src = m?.[1];
    if (src !== undefined && roomCells.includes(a) && roomCells.includes(src)) expected.add(`room-${src}>room-${a}`);
  });
  const actual = scene.corridors.map((c) => `${c.fromRoomId}>${c.toRoomId}`);
  return { expected, actual };
}

describe('Property 12: A Corridor exists exactly for each Room-to-Room dependency edge', () => {
  it('corridors equal the set of reference edges between Room-bound cells, with no duplicates', () => {
    fc.assert(
      fc.property(scenario, ({ roomCells, texts }) => {
        const { expected, actual } = run(roomCells, texts);
        expect(new Set(actual)).toEqual(expected);
        expect(actual.length).toBe(expected.size);
      }),
      { numRuns: 300 },
    );
  });

  it('a plain number in a Room cell never produces a Corridor', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 999 }), (n) => {
        const { actual } = run(['A1', 'B1'], ['5', String(n), '', '', '', '', '', '', '']);
        expect(actual).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });

  it('corridors do not depend on the objectives', () => {
    fc.assert(
      fc.property(scenario, ({ roomCells, texts }) => {
        const withObjectives = { ...baseLevel, grid };
        const result = evaluate(
          new Map(ADDRESSES.flatMap((a, i) => (texts[i] === '' ? [] : [[a, texts[i]!] as [string, string]]))),
          grid,
        );
        const level: LevelSchema = {
          ...withObjectives,
          rooms: roomCells.map((cell, i) => ({ id: `room-${cell}`, cell, position: { col: i, floor: 0 } })),
          guests: [],
          objectives: [],
        };
        const none = deriveSceneState(level, result, checkObjectives(level, result), 0, false, 'B2').corridors;
        const objLevel: LevelSchema = { ...level, objectives: [{ kind: 'roomLit', roomId: level.rooms[0]!.id }] };
        const some = deriveSceneState(objLevel, result, checkObjectives(objLevel, result), 0, false, 'B2').corridors;
        expect(some).toEqual(none);
      }),
      { numRuns: 100 },
    );
  });
});
