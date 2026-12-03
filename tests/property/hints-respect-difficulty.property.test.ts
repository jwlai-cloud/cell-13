// Feature: mansion, Property 37: Hints and failure lines respect the difficulty curve
// **Validates: Requirements 17.2, 17.3, 17.4, 17.8, 17.9, 15.2**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { checkObjectives } from '../../src/level/objectives';
import { buildGoalList } from '../../src/level/goals';
import { loadLevelFromJson } from '../../src/level/validate';
import type { LevelSchema } from '../../src/level/schema';
import { failureFor, MAX_FAILURE } from '../../src/guide/failure';
import { autoHint, hintFor } from '../../src/guide/hints';
import { instructionFor, MAX_INSTRUCTION } from '../../src/guide/instruction';
import { commitKind } from '../../src/state/guideState';
import { FAILURE_LINES, GOAL_DEFAULTS, INSTRUCTION_COPY } from '../../src/auditor/uiCopy';
import level1Text from '../../levels/level-1.json?raw';
import level2Text from '../../levels/level-2.json?raw';
import level3Text from '../../levels/level-3.json?raw';
import level4Text from '../../levels/level-4.json?raw';
import level5Text from '../../levels/level-5.json?raw';
import level6Text from '../../levels/level-6.json?raw';
import level7Text from '../../levels/level-7.json?raw';
import level8Text from '../../levels/level-8.json?raw';

const LEVELS: LevelSchema[] = [level1Text, level2Text, level3Text, level4Text, level5Text, level6Text, level7Text, level8Text].map((t) => {
  const r = loadLevelFromJson(t);
  if (!r.ok) throw new Error(r.reason);
  return r.level;
});
const FORMULA_ANSWER = /=[A-Za-z]/;
const CELLS = ['A1', 'B1', 'C1', 'A2', 'B2', 'C2', 'A3', 'B3', 'C3'];
const textArb = fc.oneof(
  fc.integer({ min: 0, max: 999 }).map(String),
  fc.constantFrom('', '=', '=A1', '=B2', '=C3', '=A2', '=SUM(', '=SUM(A1:C1)', '=SUM(B1:B2)', '=SUM(A1:A3)', '=ZZ1', 'hi', '1000'),
);
const editArb = fc.record({ cell: fc.constantFrom(...CELLS), text: textArb });

describe('Property 37: hints and failure lines', () => {
  it('nudge and goal lines name no formula, every line is at most 80 characters', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: LEVELS.length - 1 }),
        fc.array(editArb, { maxLength: 6 }),
        editArb,
        fc.option(textArb, { nil: null }),
        (index, prior, commit, draft) => {
          const level = LEVELS[index]!;
          const cells = new Map<string, string>(Object.entries(level.initialCells));
          const apply = (e: { cell: string; text: string }) => (e.text === '' ? cells.delete(e.cell) : cells.set(e.cell, e.text));
          prior.forEach(apply);
          const r0 = evaluate(cells, level.grid);
          const before = checkObjectives(level, r0);
          apply(commit);
          const r1 = evaluate(cells, level.grid);
          const after = checkObjectives(level, r1);
          const mode = level.guide?.mode ?? 'goal';
          const { kind, refs } = commitKind(commit.text, level.grid, commit.cell);
          const line = failureFor({
            mode,
            level,
            before,
            after,
            committed: { cell: commit.cell, kind, value: r1.values.get(commit.cell) ?? 0, refs },
            haunted: r1.cycleMembers.length > 0,
            easterEgg: commit.text.trim() === '13',
            copy: FAILURE_LINES,
          });
          if (line) {
            expect(line.text.length).toBeLessThanOrEqual(MAX_FAILURE);
            expect(line.text).not.toMatch(/\{\w+\}/);
            if (mode !== 'steps') expect(line.text).not.toMatch(FORMULA_ANSWER);
          }
          const goals = buildGoalList(level, index + 1, LEVELS.length, after, GOAL_DEFAULTS);
          const instruction = instructionFor({
            mode,
            level,
            objectives: after,
            goalLabels: goals.items.map((i) => i.text),
            selection: commit.cell,
            draft,
            committedText: cells.get(commit.cell) ?? '',
            tutorialLine: null,
            alert: null,
            hint: null,
            copy: INSTRUCTION_COPY,
          });
          // Filled templates and Goal_Labels; the `nudge` line is the Level's opening note (Level copy, at most 120).
          if (instruction.kind !== 'nudge') expect(instruction.text.length).toBeLessThanOrEqual(MAX_INSTRUCTION);
        },
      ),
      { numRuns: 300 },
    );
  });

  it('the Hint_Ladder: nudge never shows a formula; goal shows the nudge first, then the answer', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: LEVELS.length - 1 }), fc.integer({ min: 1, max: 10 }), (index, presses) => {
        const level = LEVELS[index]!;
        const mode = level.guide?.mode ?? 'goal';
        const text = hintFor(mode, presses, level.notes, level.guide?.answer);
        if (mode === 'nudge') expect(text).not.toMatch(FORMULA_ANSWER);
        if (mode === 'goal') expect(text).toBe(presses === 1 ? level.notes.hint : (level.guide?.answer ?? level.notes.hint));
      }),
      { numRuns: 200 },
    );
  });

  it('the hint opens by itself at most once, exactly when the Wrong_Try count first reaches 3', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { maxLength: 20 }), (wrongs) => {
        let count = 0;
        let used = false;
        let opened = 0;
        for (const wrong of wrongs) {
          if (wrong) count += 1;
          if (autoHint(count, used)) {
            used = true;
            opened += 1;
            expect(count).toBe(3);
          }
        }
        expect(opened).toBe(count >= 3 ? 1 : 0);
      }),
      { numRuns: 200 },
    );
  });
});
