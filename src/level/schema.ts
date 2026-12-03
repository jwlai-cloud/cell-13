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
  | { kind: 'roomSumsRooms'; roomId: string; sourceRoomIds: string[]; label?: string }
  | { kind: 'noCycle'; label?: string }
  | { kind: 'roomsLit'; roomIds: string[]; label?: string }
  | { kind: 'cellEqualsViaFormula'; cell: CellAddress; value: number; label?: string };

/** The finale a Level plays when solved. Only the hidden thirteenth room exists. */
export type LevelFinale = 'thirteenthRoom';

/**
 * A Level's own short solve moment (handover 18), played with the usual confetti and under two seconds:
 * a Guest drops its trait and bows, bats circle a column of Rooms, or the Night Auditor's shadow peeks up,
 * tips his hat and sinks. Cosmetic only: it never changes a Cell, an objective or the flow.
 */
export type LevelMoment =
  | { kind: 'guestBow'; guestId: string }
  | { kind: 'batsCircle'; roomIds: string[] }
  | { kind: 'shadowTipHat' };

export const MOMENT_KINDS: readonly LevelMoment['kind'][] = ['guestBow', 'batsCircle', 'shadowTipHat'];

/** A Formula_Button group a Level shows. `digits` is the 0 to 9 keypad. */
export type GuideButton = 'digits' | '=' | 'SUM(' | ')';
/** How much the Instruction_Line spells out: every step, a nudge, or only the goal. */
export type GuidanceMode = 'steps' | 'nudge' | 'goal';
/**
 * Optional play help (Mansion design A). Interface and copy only: it never changes a Cell or an objective.
 * A Level without it behaves as `{ mode: 'goal' }` with every button.
 */
export type LevelGuide = {
  mode: GuidanceMode;
  /** Distinct button groups; default every group. */
  buttons?: GuideButton[];
  /** Run the Level 1 Tutorial. Default false. */
  tutorial?: boolean;
  /** At most 120 characters; shown on the second Hint press in `goal` mode. */
  answer?: string;
};

export const GUIDE_BUTTONS: readonly GuideButton[] = ['digits', '=', 'SUM(', ')'];
export const GUIDANCE_MODES: readonly GuidanceMode[] = ['steps', 'nudge', 'goal'];
export const MAX_GUIDE_ANSWER = 120;

export type LevelSchema = {
  schemaVersion: 1;
  id: string;
  name: string;
  grid: GridShape;
  initialCells: Record<CellAddress, string>;
  rooms: Room[];
  guests: Guest[];
  objectives: Objective[];
  /** Optional finale played when the Level is solved. */
  finale?: LevelFinale;
  /** Optional solve moment of its own (handover 18). */
  moment?: LevelMoment;
  storedSolution: Array<{ cell: CellAddress; text: string }>;
  notes: { opening: string; hint: string; solved: string };
  /** Optional play help: guidance mode, Formula_Buttons, Tutorial and the `goal` answer. */
  guide?: LevelGuide;
};

/** The failure shape for an invalid Level. `fieldPath` is exact, such as `rooms[1].cell`. */
export type LevelFailure = { ok: false; fieldPath: string; reason: string };

export type LevelValidation = { ok: true; level: LevelSchema } | LevelFailure;
