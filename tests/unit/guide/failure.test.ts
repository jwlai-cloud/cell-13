import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import { checkObjectives, type ObjectiveReport } from '../../../src/level/objectives';
import { loadLevelFromJson } from '../../../src/level/validate';
import type { LevelSchema } from '../../../src/level/schema';
import { failureFor, focusObjective, isWrongTry, MAX_FAILURE, type CommitKind } from '../../../src/guide/failure';
import { FAILURE_LINES } from '../../../src/auditor/uiCopy';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';
import level3Text from '../../../levels/level-3.json?raw';
import level4Text from '../../../levels/level-4.json?raw';
import level5Text from '../../../levels/level-5.json?raw';

function load(text: string): LevelSchema {
  const r = loadLevelFromJson(text);
  if (!r.ok) throw new Error(r.reason);
  return r.level;
}
const L = [level1Text, level2Text, level3Text, level4Text, level5Text].map(load);

function report(level: LevelSchema, edits: Record<string, string>): { report: ObjectiveReport; values: Map<string, number>; haunted: boolean } {
  const cells = new Map<string, string>(Object.entries(level.initialCells));
  for (const [k, v] of Object.entries(edits)) {
    if (v === '') cells.delete(k);
    else cells.set(k, v);
  }
  const result = evaluate(cells, level.grid);
  return { report: checkObjectives(level, result), values: result.values, haunted: result.cycleMembers.length > 0 };
}

function line(levelIndex: number, cell: string, text: string, kind: CommitKind, refs: string[] = [], prior: Record<string, string> = {}) {
  const level = L[levelIndex]!;
  const before = report(level, prior);
  const after = report(level, { ...prior, [cell]: text });
  return failureFor({
    mode: level.guide?.mode ?? 'goal',
    level,
    before: before.report,
    after: after.report,
    committed: { cell, kind, value: after.values.get(cell) ?? 0, refs },
    haunted: after.haunted,
    easterEgg: text.trim() === '13',
    copy: FAILURE_LINES,
  });
}

describe('failureFor: every row of the failure table', () => {
  it('Level 1: a 0 or an empty commit is still dark; unreadable text asks for a plain number', () => {
    expect(line(0, 'B2', '0', 'number')?.text).toBe('Still dark in B2. Any number from 1 up lights my lamp.');
    expect(line(0, 'B2', '', 'empty')?.text).toBe('Still dark in B2. Any number from 1 up lights my lamp.');
    expect(line(0, 'B2', 'abc', 'unreadable')?.text).toBe("I can't read that. Type a plain number, like 5.");
  });

  it('Level 2: a number in B1 lights the room but walks nowhere; a reference to another Cell names both', () => {
    expect(line(1, 'B1', '5', 'number')?.text).toBe('That lit my room, but I wanted to walk to B1. Start with =.');
    expect(line(1, 'B1', '=C1', 'reference', ['C1'])?.text).toBe('That points at C1. I live in A1. Point B1 at A1.');
  });

  it('Level 3: number, single reference and the wrong range', () => {
    expect(line(2, 'B2', '20', 'number')?.text).toBe("A plain number won't seat us. Start with =, then press SUM(.");
    expect(line(2, 'B2', '=A1', 'reference', ['A1'])?.text).toBe('One room is not a dinner. Use SUM( to add all three of us.');
    expect(line(2, 'B2', '=SUM(A1:B1)', 'sum', ['A1', 'B1'])?.text).toBe('That table seats the wrong rooms. Drag from A1 to C1.');
  });

  it('Level 4: breaking the loop with 0 is progress but still gets a word', () => {
    expect(line(3, 'A2', '0', 'number')?.text).toBe('The loop is broken, but 0 keeps us dark. Try a number above 0.');
  });

  it('Level 5: typing the number does not count; a formula that misses names its value', () => {
    expect(line(4, 'C3', '13', 'number')).toBeNull(); // the Easter egg note speaks instead
    const typed = line(4, 'C3', '12', 'number');
    expect(typed?.text).toBe("Typing it doesn't count. Ask C3 to work it out with =.");
    const missed = line(4, 'C3', '=B1', 'reference', ['B1']);
    expect(missed?.text).toMatch(/^C3 came to \d+, not 13\. Look for other numbers\.$/);
  });

  it('unreadable text and anything else', () => {
    expect(line(1, 'B1', '=ZZ9', 'unreadable')?.text).toBe("I can't read that. Start again with = or a plain number.");
    expect(line(1, 'C1', '4', 'number')?.text).toBe('That lit my room, but I wanted to walk to B1. Start with =.');
    expect(line(0, 'A1', '4', 'number')?.text).toBe('A1 holds 4 now. That is not what I wanted yet.');
  });

  it('none when solved, haunted or the Easter egg', () => {
    expect(line(0, 'B2', '5', 'number')).toBeNull();
    expect(line(3, 'B2', '=A2', 'reference', ['A2'])).toBeNull(); // still the loop: haunted
    expect(line(0, 'B2', '13', 'number')).toBeNull();
  });

  it('the speaker is the Guest of the focus objective, or the first Guest', () => {
    const l2 = L[1]!;
    const said = line(1, 'B1', '5', 'number');
    const reach = l2.objectives.find((o) => o.kind === 'guestReachesRoom');
    expect(reach && reach.kind === 'guestReachesRoom' && said?.guestId).toBe(reach && reach.kind === 'guestReachesRoom' ? reach.guestId : '');
    expect(line(3, 'A2', '0', 'number')?.guestId).toBeDefined();
  });

  it('every filled line is at most 80 characters', () => {
    const samples = [
      line(0, 'B2', '0', 'number'),
      line(1, 'B1', '=C3', 'reference', ['C3']),
      line(2, 'B2', '=SUM(A1:A3)', 'sum', ['A1', 'A3']),
      line(4, 'C3', '=SUM(A1:C1)', 'sum', ['A1', 'C1']),
      line(4, 'A1', '999', 'number'),
    ];
    for (const s of samples) if (s) expect(s.text.length).toBeLessThanOrEqual(MAX_FAILURE);
  });
});

describe('isWrongTry and focusObjective', () => {
  it('a commit that meets no more objectives is a Wrong_Try; progress is not', () => {
    const l4 = L[3]!;
    const start = report(l4, {}).report;
    const broken = report(l4, { A2: '0' }).report;
    expect(isWrongTry(start, broken)).toBe(false); // the loop goal ticks
    expect(isWrongTry(broken, report(l4, { A2: '0', B2: '0' }).report)).toBe(true);
    const l1 = L[0]!;
    expect(isWrongTry(report(l1, {}).report, report(l1, { B2: '5' }).report)).toBe(false); // solved
    expect(isWrongTry(report(l1, {}).report, report(l1, { B2: '0' }).report)).toBe(true);
  });

  it('the first unmet reference or SUM objective leads', () => {
    const l2 = L[1]!;
    expect(focusObjective(report(l2, {}).report)?.kind).toBe('guestReachesRoom');
    expect(focusObjective(report(L[0]!, { B2: '3' }).report)).toBeNull();
  });
});
