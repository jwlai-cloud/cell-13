import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import { GOAL_DEFAULTS } from '../../../src/auditor/uiCopy';
import { buildGoalList, guestWishes, nextTargetCell } from '../../../src/level/goals';
import { checkObjectives } from '../../../src/level/objectives';
import type { LevelSchema } from '../../../src/level/schema';
import { validateLevel } from '../../../src/level/validate';

function dining(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    id: 'level-sum',
    name: 'The Long Table',
    grid: { columns: 3, rows: 2 },
    initialCells: { A1: '4', B1: '7', C1: '9' },
    rooms: [
      { id: 'a', cell: 'A1', position: { col: 0, floor: 0 } },
      { id: 'b', cell: 'B1', position: { col: 1, floor: 0 } },
      { id: 'c', cell: 'C1', position: { col: 2, floor: 0 } },
      { id: 'dining', cell: 'B2', position: { col: 1, floor: 1 }, span: 3 },
    ],
    guests: [
      { id: 'ga', roomId: 'a', trait: 'hat', wish: 'Seat me!' },
      { id: 'gb', roomId: 'b', trait: 'suitcase' },
      { id: 'gc', roomId: 'c', trait: 'monocle', wish: 'Me too!' },
    ],
    objectives: [{ kind: 'roomSumsRooms', roomId: 'dining', sourceRoomIds: ['a', 'b', 'c'], label: 'Fill the table' }],
    storedSolution: [{ cell: 'B2', text: '=SUM(A1:C1)' }],
    notes: { opening: 'Open.', hint: 'Hint.', solved: 'Done.' },
  };
}

function load(data: Record<string, unknown> = dining()): LevelSchema {
  const result = validateLevel(data);
  if (!result.ok) throw new Error(`${result.fieldPath}: ${result.reason}`);
  return result.level;
}

function failurePath(data: unknown): string {
  const result = validateLevel(data);
  if (result.ok) throw new Error('expected rejection');
  return result.fieldPath;
}

function report(level: LevelSchema, cells: Record<string, string>) {
  return checkObjectives(level, evaluate(new Map(Object.entries(cells)), level.grid));
}

describe('validator: span', () => {
  it('accepts a valid widened room', () => {
    expect(load().rooms[3]?.span).toBe(3);
  });

  it.each([0, 2, 4, 5, 1.5, -1, '3'])('rejects span %s', (span) => {
    const data = dining();
    (data.rooms as Array<Record<string, unknown>>)[3]!.span = span;
    expect(failurePath(data)).toBe('rooms[3].span');
  });

  it('rejects a span that reaches outside the grid', () => {
    const data = dining();
    const rooms = data.rooms as Array<Record<string, unknown>>;
    rooms[3] = { id: 'dining', cell: 'A2', position: { col: 0, floor: 1 }, span: 3 };
    expect(failurePath(data)).toBe('rooms[3].span');
  });

  it('rejects a span that covers a slot used by another room', () => {
    const data = dining();
    (data.rooms as unknown[]).push({ id: 'x', cell: 'C2', position: { col: 2, floor: 1 } });
    expect(failurePath(data)).toBe('rooms[3].span');
  });
});

describe('validator: roomSumsRooms', () => {
  it('rejects an empty sourceRoomIds', () => {
    const data = dining();
    (data.objectives as Array<Record<string, unknown>>)[0]!.sourceRoomIds = [];
    expect(failurePath(data)).toBe('objectives[0].sourceRoomIds');
  });

  it('rejects an unknown source room with its index', () => {
    const data = dining();
    (data.objectives as Array<Record<string, unknown>>)[0]!.sourceRoomIds = ['a', 'nope'];
    expect(failurePath(data)).toBe('objectives[0].sourceRoomIds[1]');
  });

  it('rejects an unknown dining room', () => {
    const data = dining();
    (data.objectives as Array<Record<string, unknown>>)[0]!.roomId = 'nope';
    expect(failurePath(data)).toBe('objectives[0].roomId');
  });
});

describe('roomSumsRooms objective', () => {
  const level = load();
  const base = { A1: '4', B1: '7', C1: '9' };

  it('is unmet with an empty dining cell', () => {
    expect(report(level, base).allMet).toBe(false);
  });

  it('is unmet with a plain number, even the right total', () => {
    expect(report(level, { ...base, B2: '20' }).allMet).toBe(false);
  });

  it('is unmet with a SUM that misses a source cell', () => {
    expect(report(level, { ...base, B2: '=SUM(A1:B1)' }).allMet).toBe(false);
  });

  it('is met with a SUM over every source', () => {
    expect(report(level, { ...base, B2: '=SUM(A1:C1)' }).allMet).toBe(true);
  });

  it('is unmet when a source room is dark', () => {
    expect(report(level, { A1: '0', B1: '7', C1: '9', B2: '=SUM(A1:C1)' }).allMet).toBe(false);
  });
});

describe('goals for roomSumsRooms', () => {
  const level = load();
  const unmet = report(level, { A1: '4', B1: '7', C1: '9' });

  it('targets the dining cell until touched', () => {
    expect(nextTargetCell(level, unmet, new Set())).toBe('B2');
    expect(nextTargetCell(level, unmet, new Set(['B2']))).toBeNull();
  });

  it('wishes come from every source-room guest while unmet', () => {
    expect(guestWishes(level, unmet)).toEqual([
      { guestId: 'ga', wish: 'Seat me!' },
      { guestId: 'gc', wish: 'Me too!' },
    ]);
    const met = report(level, { A1: '4', B1: '7', C1: '9', B2: '=SUM(A1:C1)' });
    expect(guestWishes(level, met)).toEqual([]);
  });

  it('uses the label, or the default sentence without one', () => {
    expect(buildGoalList(level, 3, 3, unmet, GOAL_DEFAULTS).items[0]?.text).toBe('Fill the table');
    const data = dining();
    delete (data.objectives as Array<Record<string, unknown>>)[0]!.label;
    const plain = load(data);
    const goals = buildGoalList(plain, 3, 3, report(plain, {}), GOAL_DEFAULTS);
    expect(goals.items[0]?.text).toBe('Add up the rooms into B2');
  });
});
