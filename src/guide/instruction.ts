// The Instruction_Line (Mansion design B, Requirement 15). Pure: it reads the Level, the objective report,
// the selection and the Draft, and fills a template from uiCopy. It never parses or evaluates: the text
// checks below compare normalised strings only.
import type { CellAddress } from '../evaluator/types';
import type { ObjectiveReport } from '../level/objectives';
import type { GuidanceMode, LevelSchema, Objective } from '../level/schema';

export type InstructionCopy = {
  clickRoom: string;
  clickRoomTarget: string;
  clickRoomDining: string;
  typeNumber: string;
  pressEnter: string;
  fixNumber: string;
  pressEquals: string;
  clickSource: string;
  pressEnterReference: string;
  fixReference: string;
  pressSum: string;
  dragRange: string;
  pressClose: string;
  pressEnterSum: string;
  fixSum: string;
  freePlay: string;
  solved: string;
};

export type InstructionKind = 'tutorial' | 'alert' | 'hint' | 'step' | 'nudge' | 'goal' | 'done';

/** Which `steps` template filled the line (used by tests and the scripted player). */
export type StepTemplate =
  | 'clickRoom'
  | 'typeNumber'
  | 'pressEnter'
  | 'fixNumber'
  | 'pressEquals'
  | 'clickSource'
  | 'fixReference'
  | 'pressSum'
  | 'dragRange'
  | 'pressClose'
  | 'fixSum'
  | 'goal';

export type InstructionInput = {
  mode: GuidanceMode;
  level: LevelSchema;
  objectives: ObjectiveReport;
  /** Goal_Labels in objective order (the Goal_Bar items). */
  goalLabels: readonly string[];
  selection: CellAddress;
  /** The open Draft, or null while no edit is open (then `committedText` is used). */
  draft: string | null;
  committedText: string;
  tutorialLine: string | null;
  alert: string | null;
  hint: string | null;
  copy: InstructionCopy;
};

export type Instruction = { text: string; kind: InstructionKind; template?: StepTemplate };

/** Lines are at most 80 characters (Requirement 15.2). */
export const MAX_INSTRUCTION = 80;

const norm = (s: string): string => s.replace(/\s+/g, '').toUpperCase();

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m);
}

function roomCell(level: LevelSchema, roomId: string): CellAddress {
  return level.rooms.find((r) => r.id === roomId)?.cell ?? roomId;
}

/** The range a set of Cells in one row or column covers, written lowest first (`A1:C1`). */
export function rangeOf(cells: readonly CellAddress[]): string {
  const sorted = [...cells].sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0) || Number(a.slice(1)) - Number(b.slice(1)));
  const first = sorted[0] ?? '';
  const last = sorted[sorted.length - 1] ?? '';
  return first === last ? first : `${first}:${last}`;
}

const isWholeAbove0 = (t: string): boolean => /^[0-9]{1,3}$/.test(t.trim()) && Number(t.trim()) > 0;

function stepLine(input: InstructionInput, focus: Objective, focusIndex: number): Instruction {
  const { level, selection, copy } = input;
  const text = input.draft ?? input.committedText;
  const t = norm(text);
  const step = (template: StepTemplate, line: string): Instruction => ({ text: line, kind: 'step', template });
  if (focus.kind === 'roomLit') {
    const x = roomCell(level, focus.roomId);
    if (selection !== x) return step('clickRoom', fill(copy.clickRoom, { cell: x }));
    if (text.trim() === '') return step('typeNumber', copy.typeNumber);
    if (isWholeAbove0(text)) return step('pressEnter', copy.pressEnter);
    return step('fixNumber', copy.fixNumber);
  }
  if (focus.kind === 'guestReachesRoom') {
    const s = roomCell(level, focus.sourceRoomId);
    const tg = roomCell(level, focus.targetRoomId);
    if (selection !== tg) return step('clickRoom', fill(copy.clickRoomTarget, { cell: tg }));
    if (!t.startsWith('=')) return step('pressEquals', copy.pressEquals);
    if (t === '=') return step('clickSource', fill(copy.clickSource, { source: s }));
    if (t === `=${s}`) return step('pressEnter', fill(copy.pressEnterReference, { source: s, target: tg }));
    return step('fixReference', fill(copy.fixReference, { source: s, target: tg }));
  }
  if (focus.kind === 'roomSumsRooms') {
    const d = roomCell(level, focus.roomId);
    const cells = focus.sourceRoomIds.map((id) => roomCell(level, id));
    const r = rangeOf(cells);
    const [first, last] = r.includes(':') ? r.split(':') : [r, r];
    if (selection !== d) return step('clickRoom', fill(copy.clickRoomDining, { cell: d }));
    if (!t.startsWith('=')) return step('pressEquals', copy.pressEquals);
    if (t === '=') return step('pressSum', copy.pressSum);
    if (t === '=SUM(') return step('dragRange', fill(copy.dragRange, { first: first!, last: last! }));
    if (t === `=SUM(${r}`) return step('pressClose', copy.pressClose);
    if (t === `=SUM(${r})`) return step('pressEnter', copy.pressEnterSum);
    return step('fixSum', fill(copy.fixSum, { cell: d, range: r }));
  }
  return step('goal', input.goalLabels[focusIndex] ?? '');
}

export function instructionFor(input: InstructionInput): Instruction {
  if (input.tutorialLine) return { text: input.tutorialLine, kind: 'tutorial' };
  if (input.alert) return { text: input.alert, kind: 'alert' };
  if (input.hint) return { text: input.hint, kind: 'hint' };
  const statuses = input.objectives.statuses;
  if (statuses.length === 0) return { text: input.copy.freePlay, kind: 'goal' };
  if (input.objectives.allMet) return { text: input.copy.solved, kind: 'done' };
  if (input.mode === 'nudge') return { text: input.level.notes.opening, kind: 'nudge' };
  const firstUnmet = statuses.findIndex((s) => !s.met);
  if (input.mode === 'goal') return { text: input.goalLabels[firstUnmet] ?? input.copy.freePlay, kind: 'goal' };
  // `steps`: the first unmet reference or SUM objective leads; otherwise the first unmet objective.
  const lead = statuses.findIndex((s) => !s.met && (s.objective.kind === 'guestReachesRoom' || s.objective.kind === 'roomSumsRooms'));
  const index = lead >= 0 ? lead : firstUnmet;
  return stepLine(input, statuses[index]!.objective, index);
}
