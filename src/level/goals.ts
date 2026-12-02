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

/** Default sentence per objective kind. `{cell}`, `{source}` and `{target}` are replaced by Cell addresses. */
export type GoalDefaults = Record<Objective['kind'], string>;

function roomCell(level: LevelSchema, roomId: string): CellAddress | undefined {
  return level.rooms.find((r) => r.id === roomId)?.cell;
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
}

function defaultText(level: LevelSchema, objective: Objective, defaults: GoalDefaults): string {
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

/** The Cell the Player should type in next: the Room Cell of the first unmet objective, or null. */
export function nextTargetCell(
  level: LevelSchema,
  report: ObjectiveReport,
  touched: ReadonlySet<CellAddress>,
): CellAddress | null {
  const unmet = report.statuses.find((status) => !status.met);
  if (!unmet) return null;
  const objective = unmet.objective;
  const roomId = objective.kind === 'guestReachesRoom' ? objective.targetRoomId : objective.roomId;
  const cell = roomCell(level, roomId);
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
    } else {
      for (const guest of level.guests) {
        if (guest.roomId === objective.roomId) add(guest.id);
      }
    }
  }
  return wishes;
}
