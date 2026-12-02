// Level types (design Component 6). Pure: no DOM or rendering imports.
import type { CellAddress, GridShape } from '../evaluator/types';

export type GuestTrait = 'hat' | 'suitcase' | 'monocle';

export type Room = {
  id: string;
  cell: CellAddress;
  position: { col: number; floor: number };
  /** Optional odd number of Slots the Room covers when it holds a SUM. Default 1. */
  span?: number;
};

/** `wish` is an optional speech-bubble line of at most 80 characters. */
export type Guest = { id: string; roomId: string; trait: GuestTrait; wish?: string };

/** `label` is an optional plain-words goal sentence of at most 80 characters. */
export type Objective =
  | { kind: 'roomLit'; roomId: string; label?: string }
  | { kind: 'guestReachesRoom'; guestId: string; sourceRoomId: string; targetRoomId: string; label?: string }
  | { kind: 'roomSumsRooms'; roomId: string; sourceRoomIds: string[]; label?: string };

export type LevelSchema = {
  schemaVersion: 1;
  id: string;
  name: string;
  grid: GridShape;
  initialCells: Record<CellAddress, string>;
  rooms: Room[];
  guests: Guest[];
  objectives: Objective[];
  storedSolution: Array<{ cell: CellAddress; text: string }>;
  notes: { opening: string; hint: string; solved: string };
};

/** The failure shape for an invalid Level. `fieldPath` is exact, such as `rooms[1].cell`. */
export type LevelFailure = { ok: false; fieldPath: string; reason: string };

export type LevelValidation = { ok: true; level: LevelSchema } | LevelFailure;
