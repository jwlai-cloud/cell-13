// Property 26: Breaking the loop ends the haunting and changes nothing else
// **Validates: Requirements 8.5, 8.6, 2.9**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import level5Text from '../../levels/level-5.json?raw';

const loaded = loadLevelFromJson(level5Text);
if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
const level = loaded.level;

function run(address: string, text: string) {
  const cells = new Map(Object.entries(level.initialCells));
  cells.set(address, text);
  const result = evaluate(cells, level.grid);
  return { result, report: checkObjectives(level, result) };
}

describe('Property 26: breaking the loop', () => {
  it('starts with a cycle through A2, B2 and C2', () => {
    const { result, report } = run('A2', '=C2');
    expect(result.cycleMembers).toEqual(['A2', 'B2', 'C2']);
    expect(report.allMet).toBe(false);
  });

  it('any integer 1..999 in any loop cell ends the cycle, lights all three and equals that integer', () => {
    fc.assert(
      fc.property(fc.constantFrom('A2', 'B2', 'C2'), fc.integer({ min: 1, max: 999 }), (address, n) => {
        const { result, report } = run(address, String(n));
        expect(result.cycleMembers).toEqual([]);
        expect(report.allMet).toBe(true);
        for (const cell of ['A2', 'B2', 'C2']) expect(result.values.get(cell)).toBe(n);
      }),
      { numRuns: 200 },
    );
  });

  it('0 or an empty cell breaks the loop but leaves the rooms dark', () => {
    fc.assert(
      fc.property(fc.constantFrom('A2', 'B2', 'C2'), fc.constantFrom('0', ''), (address, text) => {
        const { result, report } = run(address, text);
        expect(result.cycleMembers).toEqual([]);
        const [noCycle, roomsLit] = report.statuses;
        expect(noCycle!.met).toBe(true);
        expect(roomsLit!.met).toBe(false);
        expect(report.allMet).toBe(false);
        for (const cell of ['A2', 'B2', 'C2']) expect(result.values.get(cell)).toBe(0);
      }),
      { numRuns: 100 },
    );
  });
});
