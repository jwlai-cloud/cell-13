// Feature: rounds, Property 1: The Chain counts each hop only through the room before it
// **Validates: More rounds brief, Level 3 "The Chain"**
// For any texts in B1 and C1, the second goal is met only while C1 references B1 directly, and the porter
// stands in C1 exactly when both hops are met, in B1 when only the first is, and at home otherwise.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import { deriveSceneState } from '../../src/scene/deriveSceneState';
import level3Text from '../../levels/level-3.json?raw';

const loaded = loadLevelFromJson(level3Text);
if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
const level = loaded.level;

const textArb = fc.oneof(
  fc.constant(''),
  fc.integer({ min: 0, max: 999 }).map(String),
  fc.constantFrom('=A1', '=B1', '=C1', '=A2', '=B2', '=C3', '=SUM(A1:B1)', '=SUM(A1:C1)', '=a1', '= b1 ', 'x'),
);

describe('Property 1 (rounds): The Chain hop by hop', () => {
  it('C1 must reference B1, and the porter follows the met hops from home', () => {
    fc.assert(
      fc.property(textArb, textArb, textArb, (a1, b1, c1) => {
        const cells = new Map(Object.entries({ ...level.initialCells, A1: a1 || '3', B1: b1, C1: c1 }));
        for (const [k, v] of cells) if (v === '') cells.delete(k);
        const result = evaluate(cells, level.grid);
        const report = checkObjectives(level, result);
        const [first, second] = report.statuses.map((s) => s.met);
        if (second) expect(result.dependencies.get('C1') ?? []).toContain('B1');
        if (c1.replace(/\s/g, '').toUpperCase() === '=A1') expect(second).toBe(false);
        const porter = deriveSceneState(level, result, report, 0, false, 'A1').guests[0]!.roomId;
        expect(porter).toBe(first && second ? 'suite' : first ? 'annex' : 'lobby');
        expect(report.allMet).toBe(Boolean(first && second));
      }),
      { numRuns: 300 },
    );
  });
});
