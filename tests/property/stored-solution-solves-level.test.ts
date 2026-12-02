// Property 6: Every Level's Stored_Solution solves that Level
// **Validates: Requirements 11.4, 17.2**
// The Stored_Solution hook (.kiro/hooks/stored-solution-check.json) runs this file when a Level is saved.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import type { LevelSchema } from '../../src/level/schema';

const files = import.meta.glob('../../levels/*.json', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;
const entries = Object.entries(files).sort(([a], [b]) => a.localeCompare(b));

function load(path: string, text: string): LevelSchema {
  const loaded = loadLevelFromJson(text);
  if (!loaded.ok) throw new Error(`${path}: ${loaded.fieldPath}: ${loaded.reason}`);
  return loaded.level;
}

function solve(level: LevelSchema, order: readonly number[]) {
  const cells = new Map(Object.entries(level.initialCells));
  for (const i of order) {
    const step = level.storedSolution[i]!;
    cells.set(step.cell, step.text);
  }
  return checkObjectives(level, evaluate(cells, level.grid));
}

describe('Property 6: Every Level stored solution solves that Level', () => {
  it('finds at least one Level file', () => {
    expect(entries.length).toBeGreaterThan(0);
  });

  for (const [path, text] of entries) {
    const level = load(path, text);
    const inOrder = level.storedSolution.map((_, i) => i);

    if (level.objectives.length === 0) {
      // A free-play Level (the sandbox) has nothing to solve, so it must carry no stored solution either.
      describe(path, () => {
        it('is free play: no objectives and an empty stored solution', () => {
          expect(level.storedSolution).toEqual([]);
          expect(solve(level, []).allMet).toBe(false);
        });
      });
      continue;
    }

    describe(path, () => {
      it('has objectives and a stored solution', () => {
        expect(level.objectives.length).toBeGreaterThan(0);
        expect(level.storedSolution.length).toBeGreaterThan(0);
      });

      it('does not already meet every objective before the solution is applied', () => {
        expect(solve(level, []).allMet).toBe(false);
      });

      it('meets every objective after applying the stored solution in order', () => {
        const report = solve(level, inOrder);
        expect(report.statuses.filter((s) => !s.met).map((s) => s.objective)).toEqual([]);
        expect(report.allMet).toBe(true);
      });

      it('is repeatable: applying the solution twice gives the same result', () => {
        fc.assert(
          fc.property(fc.constant(inOrder), (order) => {
            expect(solve(level, [...order, ...order]).allMet).toBe(true);
          }),
          { numRuns: 100 },
        );
      });
    });
  }
});
