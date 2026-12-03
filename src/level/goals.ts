// Goal list, target cell and guest wishes (design Component B). Pure: no DOM, no copy of its own.
// Default sentences arrive as an argument so this module holds no player-facing text.
import type { CellAddress } from '../evaluator/types';
import type { ObjectiveReport } from './objectives';
import type { LevelSchema, Objective } from './schema';

export type GoalItem = { id: string; text: string; done: boolean };

export type GoalList = {
  levelNumber: number | null;
  levelCount: number;
  levelName: string;
  items: GoalItem[];
  allDone: boolean;
};

/** Default sentence per objective kind. `{cell}`, `{source}` and `{target}` are replaced by Cell addresses and `{value}` by a number. */
export type GoalDefaults = Record<Objective['kind'], string>;

function roomCell(level: LevelSchema, roomId: string): CellAddress | undefined {
  return level.rooms.find((r) => r.id === roomId)?.cell;
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
}

function defaultText(level: LevelSchema, objective: Objective, defaults: GoalDefaults): string {
  if (objective.kind === 'noCycle') return defaults.noCycle;
  if (objective.kind === 'roomsLit') return defaults.roomsLit;
  if (objective.kind === 'cellEqualsViaFormula') {
    return fill(defaults.cellEqualsViaFormula, { cell: objective.cell, value: String(objective.value) });
  }
  if (objective.kind === 'roomLit') {
    return fill(defaults.roomLit, { cell: roomCell(level, objective.roomId) ?? objective.roomId });
  }
  if (objective.kind === 'roomSumsRooms') {
    return fill(defaults.roomSumsRooms, { cell: roomCell(level, objective.roomId) ?? objective.roomId });
  }
  return fill(defaults.guestReachesRoom, {
    source: roomCell(level, objective.sourceRoomId) ?? objective.sourceRoomId,
    target: roomCell(level, objective.targetRoomId) ?? objective.targetRoomId,
  });
}

/** One item per objective, in order. `allDone` is false for a Level with no objectives (the sandbox). */
export function buildGoalList(
  level: LevelSchema,
  levelNumber: number | null,
  levelCount: number,
  report: ObjectiveReport,
  defaults: GoalDefaults,
): GoalList {
  const items = report.statuses.map(
    (status, index): GoalItem => ({
      id: `goal-${index}`,
      text: status.objective.label ?? defaultText(level, status.objective, defaults),
      done: status.met,
    }),
  );
  return {
    levelNumber,
    levelCount,
    levelName: level.name,
    items,
    allDone: items.length > 0 && items.every((item) => item.done),
  };
}

/**
 * The Cell the Player should type in next: the Room Cell of the first unmet objective, or null.
 * `roomsLit` points at its first dark Room (needs `values`); `noCycle` has no target.
 */
export function nextTargetCell(
  level: LevelSchema,
  report: ObjectiveReport,
  touched: ReadonlySet<CellAddress>,
  values?: ReadonlyMap<CellAddress, number>,
): CellAddress | null {
  const unmet = report.statuses.find((status) => !status.met);
  if (!unmet) return null;
  const objective = unmet.objective;
  let cell: CellAddress | undefined;
  if (objective.kind === 'noCycle') return null;
  if (objective.kind === 'cellEqualsViaFormula') cell = objective.cell;
  else if (objective.kind === 'roomsLit') {
    // Without values every room counts as dark, so the first named Room is the target.
    const firstDark = objective.roomIds.find((id) => {
      const roomAddress = roomCell(level, id);
      return roomAddress === undefined || values === undefined || (values.get(roomAddress) ?? 0) <= 0;
    });
    cell = firstDark === undefined ? undefined : roomCell(level, firstDark);
  } else {
    const roomId = objective.kind === 'guestReachesRoom' ? objective.targetRoomId : objective.roomId;
    cell = roomCell(level, roomId);
  }
  if (cell === undefined || touched.has(cell)) return null;
  return cell;
}

/** Wishes of Guests whose objective is still unmet. A Guest without a `wish` is left out. */
export function guestWishes(level: LevelSchema, report: ObjectiveReport): Array<{ guestId: string; wish: string }> {
  const wishes: Array<{ guestId: string; wish: string }> = [];
  const seen = new Set<string>();
  const add = (guestId: string): void => {
    if (seen.has(guestId)) return;
    const wish = level.guests.find((g) => g.id === guestId)?.wish;
    if (wish === undefined) return;
    seen.add(guestId);
    wishes.push({ guestId, wish });
  };
  for (const status of report.statuses) {
    if (status.met) continue;
    const objective = status.objective;
    if (objective.kind === 'guestReachesRoom') {
      add(objective.guestId);
    } else if (objective.kind === 'roomSumsRooms') {
      for (const guest of level.guests) {
        if (objective.sourceRoomIds.includes(guest.roomId)) add(guest.id);
      }
    } else if (objective.kind === 'roomsLit') {
      for (const guest of level.guests) {
        if (objective.roomIds.includes(guest.roomId)) add(guest.id);
      }
    } else if (objective.kind === 'roomLit') {
      for (const guest of level.guests) {
        if (guest.roomId === objective.roomId) add(guest.id);
      }
    } else if (objective.kind === 'cellEqualsViaFormula') {
      // The Guest who lives in the Room bound to the target Cell (Level 6 roof, Level 7 seance room).
      const room = level.rooms.find((r) => r.cell === objective.cell);
      for (const guest of level.guests) {
        if (room !== undefined && guest.roomId === room.id) add(guest.id);
      }
    }
    // noCycle gives no wishes.
  }
  return wishes;
}


/** The Cell selected when a Level starts: the first target Cell, or B2 (A1 when B2 is outside the Grid). */
export function startCell(
  level: LevelSchema,
  report: ObjectiveReport,
  values?: ReadonlyMap<CellAddress, number>,
): CellAddress {
  const target = nextTargetCell(level, report, new Set(), values);
  if (target !== null) return target;
  return level.grid.columns >= 2 && level.grid.rows >= 2 ? 'B2' : 'A1';
}
