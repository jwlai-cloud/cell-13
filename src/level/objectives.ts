// Objective checker (design Component 6). Pure: reads a Level and an Evaluation_Result only.
import type { Evaluation_Result } from '../evaluator/types';
import type { LevelSchema, Objective } from './schema';

export type ObjectiveStatus = { objective: Objective; met: boolean };

export type ObjectiveReport = { statuses: ObjectiveStatus[]; allMet: boolean };

export function checkObjectives(level: LevelSchema, result: Evaluation_Result): ObjectiveReport {
  const roomCell = (roomId: string): string | undefined => level.rooms.find((r) => r.id === roomId)?.cell;
  const isLit = (roomId: string): boolean => {
    const cell = roomCell(roomId);
    return cell !== undefined && (result.values.get(cell) ?? 0) > 0;
  };

  const statuses = level.objectives.map((objective): ObjectiveStatus => {
    if (objective.kind === 'roomLit') {
      return { objective, met: isLit(objective.roomId) };
    }
    if (objective.kind === 'roomSumsRooms') {
      const diningCell = roomCell(objective.roomId);
      const deps = diningCell === undefined ? [] : (result.dependencies.get(diningCell) ?? []);
      const met =
        diningCell !== undefined &&
        (result.values.get(diningCell) ?? 0) > 0 &&
        objective.sourceRoomIds.every((id) => {
          const cell = roomCell(id);
          return cell !== undefined && isLit(id) && deps.includes(cell);
        });
      return { objective, met };
    }
    if (objective.kind === 'noCycle') {
      return { objective, met: result.cycleMembers.length === 0 };
    }
    if (objective.kind === 'roomsLit') {
      return { objective, met: objective.roomIds.every((id) => isLit(id)) };
    }
    if (objective.kind === 'cellEqualsViaFormula') {
      // A plain number has no dependencies, so it never counts, even when it equals the value.
      const met =
        result.values.get(objective.cell) === objective.value &&
        !result.diagnostics.some((d) => d.kind === 'cycle' && d.address === objective.cell) &&
        (result.dependencies.get(objective.cell) ?? []).length >= 1;
      return { objective, met };
    }
    // guestReachesRoom: the source is lit, the target depends directly on the source,
    // and the target value is above 0. A plain number in the target does not count.
    const sourceCell = roomCell(objective.sourceRoomId);
    const targetCell = roomCell(objective.targetRoomId);
    const met =
      sourceCell !== undefined &&
      targetCell !== undefined &&
      isLit(objective.sourceRoomId) &&
      (result.dependencies.get(targetCell) ?? []).includes(sourceCell) &&
      (result.values.get(targetCell) ?? 0) > 0;
    return { objective, met };
  });

  // A Level with no objectives (the sandbox) is never "solved": it has nothing to complete.
  return { statuses, allMet: statuses.length > 0 && statuses.every((s) => s.met) };
}
