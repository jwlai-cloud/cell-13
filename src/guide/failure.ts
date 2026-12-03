// Gentle failure (Mansion design B, Requirement 17.1 to 17.5). Pure: picks the Failure_Line a Guest says
// after a commit that leaves the Level unsolved and the Hotel calm, and decides whether it was a Wrong_Try.
// It never parses: the wiring passes the committed text's kind and the Cells it refers to.
import type { CellAddress } from '../evaluator/types';
import type { ObjectiveReport } from '../level/objectives';
import type { GuidanceMode, LevelSchema, Objective } from '../level/schema';
import { rangeOf } from './instruction';

export type CommitKind = 'empty' | 'number' | 'reference' | 'sum' | 'unreadable';

export type FailureCopy = {
  roomLitDark: string;
  roomLitUnreadable: string;
  reachNumber: string;
  reachOtherRef: string;
  sumNumber: string;
  sumReference: string;
  sumWrongRange: string;
  loopZero: string;
  formulaTyped: string;
  formulaWrongValue: string;
  unreadable: string;
  other: string;
};

export type FailureInput = {
  mode: GuidanceMode;
  level: LevelSchema;
  before: ObjectiveReport;
  after: ObjectiveReport;
  /** `refs`: the referenced Cell, or the two ends of a SUM range. `value`: the committed Cell's value. */
  committed: { cell: CellAddress; kind: CommitKind; value: number; refs: CellAddress[] };
  haunted: boolean;
  easterEgg: boolean;
  copy: FailureCopy;
};

export const MAX_FAILURE = 80;

const metCount = (r: ObjectiveReport): number => r.statuses.filter((s) => s.met).length;

/** A commit that leaves the Level unsolved and meets no more objectives than before. */
export function isWrongTry(before: ObjectiveReport, after: ObjectiveReport): boolean {
  return !after.allMet && metCount(after) <= metCount(before);
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m);
}

/** The objective the Player should work on: the first unmet reference or SUM goal, else the first unmet goal. */
export function focusObjective(report: ObjectiveReport): Objective | null {
  const unmet = report.statuses.filter((s) => !s.met);
  const lead = unmet.find((s) => s.objective.kind === 'guestReachesRoom' || s.objective.kind === 'roomSumsRooms');
  return (lead ?? unmet[0])?.objective ?? null;
}

function cellOf(level: LevelSchema, roomId: string): CellAddress {
  return level.rooms.find((r) => r.id === roomId)?.cell ?? roomId;
}

function guestIn(level: LevelSchema, roomIds: readonly string[]): string | undefined {
  return level.guests.find((g) => roomIds.includes(g.roomId))?.id;
}

/** The Guest who speaks for the focus objective, or the first Guest. */
function speakerFor(level: LevelSchema, focus: Objective): string | undefined {
  let id: string | undefined;
  switch (focus.kind) {
    case 'roomLit':
      id = guestIn(level, [focus.roomId]);
      break;
    case 'guestReachesRoom':
      id = level.guests.some((g) => g.id === focus.guestId) ? focus.guestId : guestIn(level, [focus.sourceRoomId]);
      break;
    case 'roomSumsRooms':
      id = guestIn(level, focus.sourceRoomIds);
      break;
    case 'roomsLit':
      id = guestIn(level, focus.roomIds);
      break;
    case 'cellEqualsViaFormula': {
      const room = level.rooms.find((r) => r.cell === focus.cell);
      id = room ? guestIn(level, [room.id]) : undefined;
      break;
    }
    case 'noCycle':
      break;
  }
  return id ?? level.guests[0]?.id;
}

function lineFor(input: FailureInput, focus: Objective): string {
  const { copy, committed, level } = input;
  const { kind, value, refs } = committed;
  const other = fill(copy.other, { cell: committed.cell, value: String(value) });
  switch (focus.kind) {
    case 'roomLit': {
      const cell = cellOf(level, focus.roomId);
      if (kind === 'unreadable') return copy.roomLitUnreadable;
      if (committed.cell === cell && (kind === 'empty' || value === 0)) return fill(copy.roomLitDark, { cell });
      return other;
    }
    case 'guestReachesRoom': {
      const source = cellOf(level, focus.sourceRoomId);
      const target = cellOf(level, focus.targetRoomId);
      if (kind === 'unreadable') return copy.unreadable;
      if (kind === 'number') return fill(copy.reachNumber, { target });
      if (kind === 'reference' && refs[0] !== undefined && refs[0] !== source) {
        return fill(copy.reachOtherRef, { ref: refs[0], source, target });
      }
      return other;
    }
    case 'roomSumsRooms': {
      const range = rangeOf(focus.sourceRoomIds.map((id) => cellOf(level, id)));
      const [first, last] = range.includes(':') ? range.split(':') : [range, range];
      if (kind === 'unreadable') return copy.unreadable;
      if (kind === 'number') return copy.sumNumber;
      if (kind === 'reference') return copy.sumReference;
      if (kind === 'sum' && rangeOf(refs) !== range) return fill(copy.sumWrongRange, { first: first!, last: last! });
      return other;
    }
    case 'noCycle':
    case 'roomsLit':
      if (kind === 'unreadable') return copy.unreadable;
      if (kind === 'empty' || value === 0) return copy.loopZero;
      return other;
    case 'cellEqualsViaFormula':
      if (kind === 'unreadable') return copy.unreadable;
      if (committed.cell === focus.cell && kind === 'number') return fill(copy.formulaTyped, { cell: focus.cell });
      if (committed.cell === focus.cell && (kind === 'reference' || kind === 'sum')) {
        return fill(copy.formulaWrongValue, { cell: focus.cell, value: String(value), target: String(focus.value) });
      }
      return other;
  }
}

/** The Failure_Line and its speaker, or null when solved, haunted, the Easter egg, or nothing is unmet. */
export function failureFor(input: FailureInput): { guestId: string; text: string } | null {
  if (input.after.allMet || input.haunted || input.easterEgg) return null;
  const focus = focusObjective(input.after);
  if (!focus) return null;
  const guestId = speakerFor(input.level, focus);
  if (guestId === undefined) return null;
  return { guestId, text: lineFor(input, focus) };
}
