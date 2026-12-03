// Property 31: Start cell is a valid, useful Cell
// **Validates: Requirements 12.1, 12.2, 12.3, 12.6**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { nextTargetCell, startCell } from '../../src/level/goals';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import level1Text from '../../levels/level-1.json?raw';
import level2Text from '../../levels/level-2.json?raw';
import level3Text from '../../levels/level-3.json?raw';

function load(text: string) {
  const loaded = loadLevelFromJson(text);
  if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
  return loaded.level;
}

const levels = [load(level1Text), load(level2Text), load(level3Text)];
const addresses = ['A1', 'B1', 'C1', 'A2', 'B2', 'C2', 'A3', 'B3', 'C3'];
const textArb = fc.constantFrom('', '0', '5', '7', '999', '=A1', '=B1', '=SUM(A1:C1)', '=C2', 'x');
const cellsArb = fc.dictionary(fc.constantFrom(...addresses), textArb, { noNullPrototype: true });

describe('Property 31: start cell', () => {
  it('is inside the grid, equals the target when there is one, otherwise B2', () => {
    fc.assert(
      fc.property(fc.constantFrom(...levels), cellsArb, (level, cells) => {
        const result = evaluate(new Map(Object.entries(cells)), level.grid);
        const report = checkObjectives(level, result);
        const start = startCell(level, report, result.values);
        expect(addresses.includes(start)).toBe(true);
        const col = start.charCodeAt(0) - 64;
        const row = Number(start.slice(1));
        expect(col).toBeLessThanOrEqual(level.grid.columns);
        expect(row).toBeLessThanOrEqual(level.grid.rows);
        const target = nextTargetCell(level, report, new Set(), result.values);
        expect(start).toBe(target ?? 'B2');
      }),
      { numRuns: 200 },
    );
  });
});
