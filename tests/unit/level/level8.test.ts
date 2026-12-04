// Level 8 "Cell 13" (Level 5 before the More rounds renumbering): the range table from the design, at least two answers, no initial 13.
import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import { checkObjectives } from '../../../src/level/objectives';
import { loadLevelFromJson } from '../../../src/level/validate';
import level8Text from '../../../levels/level-8.json?raw';

const loaded = loadLevelFromJson(level8Text);
if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
const level = loaded.level;

function solveWith(text: string) {
  const cells = new Map(Object.entries(level.initialCells));
  cells.set('C3', text);
  const result = evaluate(cells, level.grid);
  return { result, report: checkObjectives(level, result) };
}

const TABLE: Record<string, number> = {
  'A1:A2': 6, 'A1:A3': 6, 'A2:A3': 2, 'A1:B1': 11, 'A1:C1': 20, 'A2:B2': 8, 'A2:C2': 12,
  'B1:B2': 13, 'B1:B3': 13, 'B1:C1': 16, 'B2:B3': 6, 'B2:C2': 10, 'C1:C2': 13, 'A3:B3': 0,
};

describe('Level 8 "Cell 13" numbers', () => {
  it('matches the design range table', () => {
    for (const [range, total] of Object.entries(TABLE)) {
      const { result } = solveWith(`=SUM(${range})`);
      expect(result.values.get('C3'), range).toBe(total);
    }
  });

  it('has at least two reference-and-SUM answers and each solves the Level', () => {
    const answers = Object.entries(TABLE).filter(([, total]) => total === 13).map(([range]) => range);
    expect(answers.length).toBeGreaterThanOrEqual(2);
    for (const range of answers) expect(solveWith(`=SUM(${range})`).report.allMet, range).toBe(true);
  });

  it('rejects the decoys and a typed 13', () => {
    expect(solveWith('=SUM(A1:C1)').report.allMet).toBe(false);
    expect(solveWith('=SUM(A2:C2)').report.allMet).toBe(false);
    expect(solveWith('13').report.allMet).toBe(false);
  });

  it('has no initial Cell equal to 13', () => {
    for (const text of Object.values(level.initialCells)) expect(text).not.toBe('13');
  });
});

describe('Level 8 solved note (handover 20, A7)', () => {
  it('points at the button the End_Card really shows, not the old sandbox button', async () => {
    const { END_CARD } = await import('../../../src/auditor/uiCopy');
    expect(level.notes.solved).toBe('C3 reads 13 and the thirteenth room is open. The books balance. Click Play again.');
    expect(level.notes.solved.endsWith(`Click ${END_CARD.playAgainLabel}.`)).toBe(true);
    expect(level.notes.solved).not.toContain('sandbox');
  });
});
