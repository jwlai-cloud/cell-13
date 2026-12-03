// Property 25: The haunted state exists exactly when there is a cycle
// **Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 14.1**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import type { CellAddress, GridShape } from '../../src/evaluator/types';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import { deriveSceneState } from '../../src/scene/deriveSceneState';
import level4Text from '../../levels/level-4.json?raw';

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F'];

const loaded = loadLevelFromJson(level4Text);
if (!loaded.ok) throw new Error('level 3 must load');
const level = loaded.level;

const gridArb: fc.Arbitrary<GridShape> = fc.record({
  columns: fc.integer({ min: 1, max: 6 }),
  rows: fc.integer({ min: 1, max: 6 }),
});

function addressesOf(grid: GridShape): CellAddress[] {
  const out: CellAddress[] = [];
  for (let row = 1; row <= grid.rows; row += 1) {
    for (let column = 0; column < grid.columns; column += 1) out.push(`${COLUMNS[column]}${row}`);
  }
  return out;
}

const textArb = (addresses: CellAddress[]): fc.Arbitrary<string> =>
  fc.oneof(
    { weight: 2, arbitrary: fc.integer({ min: 0, max: 999 }).map(String) },
    { weight: 1, arbitrary: fc.constant('') },
    { weight: 5, arbitrary: fc.constantFrom(...addresses).map((a) => `=${a}`) },
    {
      weight: 3,
      arbitrary: fc
        .tuple(fc.constantFrom(...addresses), fc.constantFrom(...addresses))
        .map(([a, b]) => `=SUM(${a}:${b})`),
    },
    { weight: 1, arbitrary: fc.constantFrom('hello', '=G1', '1000') },
  );

const scenarioArb = gridArb.chain((grid) => {
  const addresses = addressesOf(grid);
  return fc
    .array(textArb(addresses), { minLength: addresses.length, maxLength: addresses.length })
    .map((texts) => ({ grid, cellTexts: new Map(addresses.map((a, i) => [a, texts[i]!] as const)) }));
});

describe('Property 25: The haunted state exists exactly when there is a cycle', () => {
  it('cycleMembers match the cycle diagnostics that mark a cell as on the cycle, all with value 0', () => {
    fc.assert(
      fc.property(scenarioArb, ({ grid, cellTexts }) => {
        const result = evaluate(cellTexts, grid);
        const onCycle = result.diagnostics
          .filter((d) => d.kind === 'cycle' && d.reason.includes('is part of a circular reference'))
          .map((d) => d.address);
        expect(result.cycleMembers).toEqual(onCycle);
        expect(result.cycleMembers.length > 0).toBe(result.diagnostics.some((d) => d.kind === 'cycle'));
        for (const address of result.cycleMembers) expect(result.values.get(address)).toBe(0);
        const order = addressesOf(grid);
        const indices = result.cycleMembers.map((a) => order.indexOf(a));
        expect(indices).toEqual([...indices].sort((x, y) => x - y));
      }),
      { numRuns: 300 },
    );
  });

  it('deriveSceneState is haunted exactly when cycleMembers is non-empty, with loop rooms from members only', () => {
    fc.assert(
      fc.property(scenarioArb, ({ cellTexts }) => {
        const result = evaluate(cellTexts, level.grid);
        const scene = deriveSceneState(level, result, checkObjectives(level, result), 0, false, 'B2');
        expect(scene.haunted.active).toBe(result.cycleMembers.length > 0);
        const memberCells = new Set(result.cycleMembers);
        const roomCell = new Map(level.rooms.map((r) => [r.id, r.cell] as const));
        for (const id of scene.haunted.loopRoomIds) expect(memberCells.has(roomCell.get(id)!)).toBe(true);
        if (!scene.haunted.active) expect(scene.haunted.loopRoomIds).toEqual([]);
        expect(scene.haunted.startTick).toBe(scene.haunted.active ? 1 : 0);
        expect(scene.haunted.endTick).toBe(0);
      }),
      { numRuns: 300 },
    );
  });

  it('forcing the haunting makes the scene haunted regardless of the cycle', () => {
    fc.assert(
      fc.property(scenarioArb, ({ cellTexts }) => {
        const result = evaluate(cellTexts, level.grid);
        const scene = deriveSceneState(level, result, checkObjectives(level, result), 0, false, 'B2', { invalidTick: 0 }, { invalidCell: null, forceHaunted: true });
        expect(scene.haunted.active).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});
