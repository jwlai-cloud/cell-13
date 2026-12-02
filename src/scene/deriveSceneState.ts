// Scene state derivation (design Component 8). Pure: no DOM, no Three.js, no hidden state.
// The Hotel reads only this output plus static Level geometry.
import type { Evaluation_Result } from '../evaluator/types';
import type { ObjectiveReport } from '../level/objectives';
import type { GuestTrait, LevelSchema } from '../level/schema';

export type RoomSceneState = { roomId: string; lit: boolean; value: number };

export type CorridorSceneState = { fromRoomId: string; toRoomId: string };

export type GuestSceneState = { guestId: string; roomId: string; trait: GuestTrait };

export type SceneState = {
  rooms: RoomSceneState[];
  corridors: CorridorSceneState[];
  guests: GuestSceneState[];
  levelComplete: boolean;
  easterEggFlickerTick: number;
};

export function deriveSceneState(
  level: LevelSchema,
  result: Evaluation_Result,
  objectives: ObjectiveReport,
  prevFlickerTick: number,
  justCommittedEasterEgg: boolean,
): SceneState {
  const roomByCell = new Map<string, string>();
  for (const room of level.rooms) roomByCell.set(room.cell, room.id);

  const rooms = level.rooms.map((room): RoomSceneState => {
    const value = result.values.get(room.cell) ?? 0;
    return { roomId: room.id, lit: value > 0, value };
  });

  // One Corridor per dependency edge between two Room-bound Cells. Objectives are not consulted.
  const corridors: CorridorSceneState[] = [];
  const seen = new Set<string>();
  for (const room of level.rooms) {
    for (const dep of result.dependencies.get(room.cell) ?? []) {
      const fromRoomId = roomByCell.get(dep);
      if (fromRoomId === undefined) continue;
      const key = `${fromRoomId}\u0000${room.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      corridors.push({ fromRoomId, toRoomId: room.id });
    }
  }

  // A Guest leaves home only while a met guestReachesRoom objective names it.
  const guests = level.guests.map((guest): GuestSceneState => {
    let roomId = guest.roomId;
    for (const status of objectives.statuses) {
      const o = status.objective;
      if (status.met && o.kind === 'guestReachesRoom' && o.guestId === guest.id) {
        roomId = o.targetRoomId;
        break;
      }
    }
    return { guestId: guest.id, roomId, trait: guest.trait };
  });

  return {
    rooms,
    corridors,
    guests,
    levelComplete: objectives.allMet,
    easterEggFlickerTick: prevFlickerTick + (justCommittedEasterEgg ? 1 : 0),
  };
}
