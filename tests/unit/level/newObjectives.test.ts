// Spec 3 task 2: noCycle, roomsLit, cellEqualsViaFormula, finale, startCell and goal defaults.
import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import { buildGoalList, guestWishes, nextTargetCell, startCell } from '../../../src/level/goals';
import { checkObjectives } from '../../../src/level/objectives';
import type { LevelSchema } from '../../../src/level/schema';
import { validateLevel } from '../../../src/level/validate';
import { GOAL_DEFAULTS } from '../../../src/auditor/uiCopy';

function loopLevel(): LevelSchema {
  return {
    schemaVersion: 1,
    id: 'loop',
    name: 'Loop',
    grid: { columns: 3, rows: 3 },
    initialCells: { A2: '=C2', B2: '=A2', C2: '=B2' },
    rooms: [
      { id: 'a', cell: 'A2', position: { col: 0, floor: 1 } },
      { id: 'b', cell: 'B2', position: { col: 1, floor: 1 } },
      { id: 'c', cell: 'C2', position: { col: 2, floor: 1 } },
    ],
    guests: [
      { id: 'ga', roomId: 'a', trait: 'hat', wish: 'Wait for C2.' },
      { id: 'gb', roomId: 'b', trait: 'monocle' },
    ],
    objectives: [
      { kind: 'noCycle' },
      { kind: 'roomsLit', roomIds: ['a', 'b', 'c'], label: 'Light all three' },
    ],
    storedSolution: [{ cell: 'C2', text: '5' }],
    notes: { opening: 'Open.', hint: 'Hint.', solved: 'Done.' },
  };
}

function thirteenLevel(): LevelSchema {
  return {
    schemaVersion: 1,
    id: 'thirteen',
    name: 'Thirteen',
    grid: { columns: 3, rows: 3 },
    initialCells: { B1: '7', B2: '6' },
    finale: 'thirteenthRoom',
    rooms: [
      { id: 'c3', cell: 'C3', position: { col: 2, floor: 2 } },
      { id: 'b1', cell: 'B1', position: { col: 1, floor: 0 } },
    ],
    guests: [{ id: 'g', roomId: 'b1', trait: 'hat', wish: 'Open it.' }],
    objectives: [{ kind: 'cellEqualsViaFormula', cell: 'C3', value: 13 }],
    storedSolution: [{ cell: 'C3', text: '=SUM(B1:B2)' }],
    notes: { opening: 'Open.', hint: 'Hint.', solved: 'Done.' },
  };
}

function report(level: LevelSchema, cells: Record<string, string>) {
  const result = evaluate(new Map(Object.entries({ ...level.initialCells, ...cells })), level.grid);
  return { result, report: checkObjectives(level, result) };
}

describe('validateLevel with the new kinds', () => {
  it('accepts the three kinds and finale', () => {
    expect(validateLevel(loopLevel()).ok).toBe(true);
    expect(validateLevel(thirteenLevel()).ok).toBe(true);
  });

  it('rejects bad roomsLit fields with exact paths', () => {
    const empty = { ...loopLevel(), objectives: [{ kind: 'roomsLit', roomIds: [] }] };
    expect(validateLevel(empty)).toMatchObject({ ok: false, fieldPath: 'objectives[0].roomIds' });
    const unknown = { ...loopLevel(), objectives: [{ kind: 'roomsLit', roomIds: ['a', 'zzz'] }] };
    expect(validateLevel(unknown)).toMatchObject({ ok: false, fieldPath: 'objectives[0].roomIds[1]' });
  });

  it('rejects bad cellEqualsViaFormula fields with exact paths', () => {
    const base = thirteenLevel();
    const outside = { ...base, objectives: [{ kind: 'cellEqualsViaFormula', cell: 'F6', value: 13 }] };
    expect(validateLevel(outside)).toMatchObject({ ok: false, fieldPath: 'objectives[0].cell' });
    for (const value of [-1, 1000, 1.5, '13']) {
      const bad = { ...base, objectives: [{ kind: 'cellEqualsViaFormula', cell: 'C3', value }] };
      expect(validateLevel(bad)).toMatchObject({ ok: false, fieldPath: 'objectives[0].value' });
    }
  });

  it('rejects an unknown finale and an unknown kind', () => {
    expect(validateLevel({ ...thirteenLevel(), finale: 'moon' })).toMatchObject({ ok: false, fieldPath: 'finale' });
    const bad = { ...loopLevel(), objectives: [{ kind: 'nope' }] };
    expect(validateLevel(bad)).toMatchObject({ ok: false, fieldPath: 'objectives[0].kind' });
  });

  it('keeps the 80 character label limit on the new kinds', () => {
    const bad = { ...loopLevel(), objectives: [{ kind: 'noCycle', label: 'x'.repeat(81) }] };
    expect(validateLevel(bad)).toMatchObject({ ok: false, fieldPath: 'objectives[0].label' });
  });
});

describe('checkObjectives with the new kinds', () => {
  it('noCycle and roomsLit are unmet inside the loop', () => {
    const { report: r } = report(loopLevel(), {});
    expect(r.statuses.map((s) => s.met)).toEqual([false, false]);
  });

  it('a plain number breaks the loop and lights every room', () => {
    const { report: r } = report(loopLevel(), { C2: '5' });
    expect(r.statuses.map((s) => s.met)).toEqual([true, true]);
    expect(r.allMet).toBe(true);
  });

  it('zero breaks the loop but leaves the rooms dark', () => {
    const { report: r } = report(loopLevel(), { C2: '0' });
    expect(r.statuses.map((s) => s.met)).toEqual([true, false]);
  });

  it('cellEqualsViaFormula needs a formula, not a typed 13', () => {
    const level = thirteenLevel();
    expect(report(level, { C3: '13' }).report.allMet).toBe(false);
    expect(report(level, { C3: '=SUM(B1:B2)' }).report.allMet).toBe(true);
    expect(report(level, { C3: '=B1' }).report.allMet).toBe(false);
  });

  it('a reference chain to a typed 13 counts', () => {
    const level = thirteenLevel();
    expect(report(level, { A3: '13', C3: '=A3' }).report.allMet).toBe(true);
  });

  it('a cell in or behind a loop does not meet a value of 0', () => {
    const level = { ...thirteenLevel(), objectives: [{ kind: 'cellEqualsViaFormula' as const, cell: 'C3', value: 0 }] };
    expect(report(level, { C3: '=C3' }).report.allMet).toBe(false);
  });
});

describe('goals for the new kinds', () => {
  it('uses default sentences and fills {value}', () => {
    const level = thirteenLevel();
    const goals = buildGoalList(level, 5, 5, report(level, {}).report, GOAL_DEFAULTS);
    expect(goals.items[0]!.text).toBe('Make C3 equal 13 with a formula');
    const loop = { ...loopLevel(), objectives: [{ kind: 'noCycle' as const }, { kind: 'roomsLit' as const, roomIds: ['a'] }] };
    const list = buildGoalList(loop, 4, 5, report(loop, {}).report, GOAL_DEFAULTS);
    expect(list.items.map((i) => i.text)).toEqual(['Break the loop', 'Light up the rooms']);
  });

  it('targets the cell for cellEqualsViaFormula, nothing for noCycle', () => {
    const level = thirteenLevel();
    expect(nextTargetCell(level, report(level, {}).report, new Set())).toBe('C3');
    expect(nextTargetCell(level, report(level, {}).report, new Set(['C3']))).toBeNull();
    const loop = loopLevel();
    expect(nextTargetCell(loop, report(loop, {}).report, new Set())).toBeNull();
  });

  it('targets the first dark room of roomsLit when values are given', () => {
    const loop = { ...loopLevel(), objectives: [{ kind: 'roomsLit' as const, roomIds: ['a', 'b', 'c'] }] };
    const { result, report: r } = report(loop, { A2: '5', B2: '0', C2: '0' });
    expect(nextTargetCell(loop, r, new Set(), result.values)).toBe('B2');
  });

  it('gives wishes for roomsLit rooms and none for noCycle or cellEqualsViaFormula', () => {
    const loop = loopLevel();
    expect(guestWishes(loop, report(loop, {}).report)).toEqual([{ guestId: 'ga', wish: 'Wait for C2.' }]);
    const level = thirteenLevel();
    expect(guestWishes(level, report(level, {}).report)).toEqual([]);
  });
});

describe('startCell', () => {
  it('is the target cell when there is one', () => {
    const level = thirteenLevel();
    expect(startCell(level, report(level, {}).report)).toBe('C3');
  });

  it('is B2 when the first unmet objective has no target', () => {
    const loop = loopLevel();
    expect(startCell(loop, report(loop, {}).report)).toBe('B2');
  });

  it('is B2 when everything is met or there are no objectives, and A1 on a tiny grid', () => {
    const level = thirteenLevel();
    expect(startCell(level, report(level, { C3: '=SUM(B1:B2)' }).report)).toBe('B2');
    const tiny = { ...level, grid: { columns: 1, rows: 1 }, initialCells: {}, rooms: [], guests: [], objectives: [] };
    expect(startCell(tiny, report(tiny, {}).report)).toBe('A1');
  });
});
