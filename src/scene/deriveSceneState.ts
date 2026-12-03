// Scene state derivation (design Component 8). Pure: no DOM, no Three.js, no hidden state.
// The Hotel reads only this output plus static Level geometry.
import type { CellAddress, Evaluation_Result } from '../evaluator/types';
import type { ObjectiveReport } from '../level/objectives';
import { guestWishes } from '../level/goals';
import type { GuestTrait, LevelSchema } from '../level/schema';

export type RoomSceneState = {
  roomId: string;
  lit: boolean;
  value: number;
  /** Seats at the table: the number of summed Cells (capped at the Room's span), 0 when the Cell is not a SUM. */
  seats: number;
};

export type CorridorSceneState = { fromRoomId: string; toRoomId: string };

export type GuestSceneState = {
  guestId: string;
  roomId: string;
  trait: GuestTrait;
  /** Seat index at the dining table (dependency order), or -1 while the Guest is not seated. */
  seat: number;
  /** The Wish for the Speech_Bubble while the Guest's objective is unmet, or null. */
  wish: string | null;
};

export type HauntedSceneState = {
  /** True while a circular reference exists (or the debug override is on). */
  active: boolean;
  /** Rooms whose Cell is on the cycle, in cycleMembers order (every Room in Level order under a bare override). */
  loopRoomIds: string[];
  /** Rises by one each time the haunting begins. */
  startTick: number;
  /** Rises by one each time the haunting ends. */
  endTick: number;
};

export type FinaleSceneState = { kind: 'thirteenthRoom' | null; active: boolean };

export type SceneState = {
  rooms: RoomSceneState[];
  corridors: CorridorSceneState[];
  guests: GuestSceneState[];
  levelComplete: boolean;
  easterEggFlickerTick: number;
  /** Room bound to the selected Cell, or null when the Cell is an Empty_Slot. */
  selectedRoomId: string | null;
  /** The selected Cell (for the Empty_Slot highlight and for ghost pupils). */
  selectedCell: CellAddress;
  /** Rises by one on every commit that leaves a parse or range diagnostic on the committed Cell. */
  invalid: { tick: number; roomId: string | null };
  haunted: HauntedSceneState;
  finale: FinaleSceneState;
  /** Play help the store fills (Mansion design D). `deriveSceneState` leaves it empty. */
  guide: GuideSceneState;
};

/** What the Draft in the Formula_Bar would do if committed (Mansion design C). */
export type PreviewSceneState = {
  cell: CellAddress;
  roomId: string | null;
  /** Null when the Draft does not parse or would leave a Cycle. */
  value: number | null;
  lit: boolean;
  /** Edges the Draft would add that are not in the current scene. */
  corridors: CorridorSceneState[];
};

export type GuideSceneState = {
  /** A Failure_Line or Tutorial line in a Guest's Speech_Bubble (task 8). `tick` rises with each new line. */
  say: { guestId: string; text: string; tick: number } | null;
  /** The Slot the Coach_Mark rings in the Hotel, or null (task 8). */
  coachCell: CellAddress | null;
  preview: PreviewSceneState | null;
};

export const EMPTY_GUIDE_SCENE: GuideSceneState = { say: null, coachCell: null, preview: null };

/** The selection part of SceneState for a Level and a selected Cell. Pure. */
export function selectionState(
  level: LevelSchema,
  selection: CellAddress,
): Pick<SceneState, 'selectedRoomId' | 'selectedCell'> {
  const room = level.rooms.find((r) => r.cell === selection);
  return { selectedRoomId: room ? room.id : null, selectedCell: selection };
}

/** One Corridor per dependency edge between two Room-bound Cells, in Level Room order. Pure. */
export function corridorsFor(level: LevelSchema, result: Evaluation_Result): CorridorSceneState[] {
  const roomByCell = new Map<string, string>();
  for (const room of level.rooms) roomByCell.set(room.cell, room.id);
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
  return corridors;
}

/**
 * Where a Guest stands after its met guestReachesRoom objectives, or null when none moves it. Pure.
 * The Guest follows a chain of met objectives hop by hop from its home Room (Level 3 walks A1 to B1 to C1),
 * so a later hop never counts while an earlier one from home is unmet. A Guest whose objectives all start
 * away from home moves to the target of the first met one.
 */
export function reachedRoom(guestId: string, homeRoomId: string, objectives: ObjectiveReport): string | null {
  const hops: Array<{ source: string; target: string; met: boolean }> = [];
  for (const s of objectives.statuses) {
    const o = s.objective;
    if (o.kind === 'guestReachesRoom' && o.guestId === guestId) hops.push({ source: o.sourceRoomId, target: o.targetRoomId, met: s.met });
  }
  if (!hops.some((h) => h.source === homeRoomId)) return hops.find((h) => h.met)?.target ?? null;
  let at = homeRoomId;
  const visited = new Set([at]);
  for (;;) {
    const next = hops.find((h) => h.met && h.source === at && !visited.has(h.target));
    if (!next) break;
    at = next.target;
    visited.add(at);
  }
  return at === homeRoomId ? null : at;
}

export function deriveSceneState(
  level: LevelSchema,
  result: Evaluation_Result,
  objectives: ObjectiveReport,
  prevFlickerTick: number,
  justCommittedEasterEgg: boolean,
  selection: CellAddress,
  prev: {
    invalidTick: number;
    haunted?: { active: boolean; startTick: number; endTick: number };
  } = { invalidTick: 0 },
  flags: { invalidCell: CellAddress | null; forceHaunted?: boolean } = { invalidCell: null },
): SceneState {
  const prevHaunted = prev.haunted ?? { active: false, startTick: 0, endTick: 0 };
  const hauntedActive = flags.forceHaunted === true || result.cycleMembers.length > 0;
  const memberSet = new Set(result.cycleMembers);
  let loopRoomIds: string[];
  if (result.cycleMembers.length > 0) {
    const byCell = new Map(level.rooms.map((r) => [r.cell, r.id] as const));
    loopRoomIds = [];
    for (const cell of result.cycleMembers) {
      const id = byCell.get(cell);
      if (id !== undefined && memberSet.has(cell)) loopRoomIds.push(id);
    }
  } else {
    loopRoomIds = hauntedActive ? level.rooms.map((r) => r.id) : [];
  }
  const finaleKind = level.finale ?? null;

  const roomByCell = new Map<string, string>();
  for (const room of level.rooms) roomByCell.set(room.cell, room.id);

  const rooms = level.rooms.map((room): RoomSceneState => {
    const value = result.values.get(room.cell) ?? 0;
    const deps = result.dependencies.get(room.cell) ?? [];
    const span = room.span ?? 1;
    // A Room that can widen and reads at least two Cells (a SUM over a range) has one Seat per Cell.
    const seats = span > 1 && deps.length >= 2 ? Math.min(deps.length, span) : 0;
    return { roomId: room.id, lit: value > 0, value, seats };
  });

  // One Corridor per dependency edge between two Room-bound Cells. Objectives are not consulted.
  const corridors = corridorsFor(level, result);

  // A Guest leaves home only while a met guestReachesRoom objective names it.
  const wishes = new Map(guestWishes(level, objectives).map((w) => [w.guestId, w.wish] as const));
  const guests = level.guests.map((guest): GuestSceneState => {
    let roomId = guest.roomId;
    let seat = -1;
    const reached = reachedRoom(guest.id, guest.roomId, objectives);
    if (reached !== null) {
      return { guestId: guest.id, roomId: reached, trait: guest.trait, seat, wish: wishes.get(guest.id) ?? null };
    }
    for (const status of objectives.statuses) {
      const o = status.objective;
      if (!status.met) continue;
      // A met roomSumsRooms seats the Guest of each summed Room at the table, in dependency order.
      if (o.kind === 'roomSumsRooms' && o.sourceRoomIds.includes(guest.roomId)) {
        const dining = level.rooms.find((r) => r.id === o.roomId);
        const homeCell = level.rooms.find((r) => r.id === guest.roomId)?.cell;
        if (!dining || homeCell === undefined) continue;
        const index = (result.dependencies.get(dining.cell) ?? []).indexOf(homeCell);
        const seats = rooms.find((r) => r.roomId === dining.id)?.seats ?? 0;
        if (index >= 0 && index < seats) {
          roomId = dining.id;
          seat = index;
          break;
        }
      }
    }
    return { guestId: guest.id, roomId, trait: guest.trait, seat, wish: wishes.get(guest.id) ?? null };
  });

  return {
    rooms,
    corridors,
    guests,
    levelComplete: objectives.allMet,
    easterEggFlickerTick: prevFlickerTick + (justCommittedEasterEgg ? 1 : 0),
    invalid: {
      tick: prev.invalidTick + (flags.invalidCell !== null ? 1 : 0),
      roomId: flags.invalidCell !== null ? (roomByCell.get(flags.invalidCell) ?? null) : null,
    },
    haunted: {
      active: hauntedActive,
      loopRoomIds,
      startTick: prevHaunted.startTick + (hauntedActive && !prevHaunted.active ? 1 : 0),
      endTick: prevHaunted.endTick + (!hauntedActive && prevHaunted.active ? 1 : 0),
    },
    finale: { kind: finaleKind, active: finaleKind !== null && objectives.allMet && !hauntedActive },
    guide: EMPTY_GUIDE_SCENE,
    ...selectionState(level, selection),
  };
}
