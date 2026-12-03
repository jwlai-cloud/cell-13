// Level validator (design Component 6). Pure and never throws: failures are returned as data.
// Validation runs top-down and returns the first failure, so `fieldPath` is deterministic.
import type { GridShape } from '../evaluator/types';
import type { LevelFailure, LevelSchema, LevelValidation } from './schema';
import { GUIDANCE_MODES, GUIDE_BUTTONS, MAX_GUIDE_ANSWER, MOMENT_KINDS } from './schema';

const MAX_SIDE = 6;
const MAX_CELL_TEXT = 64;
const MAX_LABEL = 80;
const TRAITS: readonly string[] = ['hat', 'suitcase', 'monocle'];

type Obj = Record<string, unknown>;

const fail = (fieldPath: string, reason: string): LevelFailure => ({ ok: false, fieldPath, reason });

function isObject(value: unknown): value is Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

/** True when `address` is a column letter plus row number inside the grid, such as "B2". */
function inGrid(address: unknown, grid: GridShape): boolean {
  if (typeof address !== 'string') return false;
  const match = /^([A-F])([1-9][0-9]*)$/.exec(address);
  const letter = match?.[1];
  const digits = match?.[2];
  if (letter === undefined || digits === undefined) return false;
  const column = letter.charCodeAt(0) - 'A'.charCodeAt(0) + 1;
  const row = Number(digits);
  return column <= grid.columns && row <= grid.rows;
}

/** An optional field must be absent or a string of at most MAX_LABEL characters. */
function checkOptionalText(source: Obj, key: string, path: string): LevelFailure | null {
  if (!(key in source) || source[key] === undefined) return null;
  const value = source[key];
  if (typeof value !== 'string' || value.length > MAX_LABEL) {
    return fail(path, `${key} must be a string of at most ${MAX_LABEL} characters`);
  }
  return null;
}

function checkGrid(data: Obj): LevelFailure | GridShape {
  const grid = data.grid;
  if (!isObject(grid)) return fail('grid', 'grid must be an object with columns and rows');
  for (const key of ['columns', 'rows'] as const) {
    const value = grid[key];
    if (!isInt(value) || value < 1 || value > MAX_SIDE) {
      return fail(`grid.${key}`, `grid.${key} must be a whole number from 1 to ${MAX_SIDE}`);
    }
  }
  return { columns: grid.columns as number, rows: grid.rows as number };
}

function checkInitialCells(data: Obj, grid: GridShape): LevelFailure | null {
  const cells = data.initialCells;
  if (!isObject(cells)) return fail('initialCells', 'initialCells must be an object');
  for (const [address, text] of Object.entries(cells)) {
    if (!inGrid(address, grid)) {
      return fail(`initialCells.${address}`, `${address} is outside the ${grid.columns}x${grid.rows} grid`);
    }
    if (typeof text !== 'string' || text.length > MAX_CELL_TEXT) {
      return fail(`initialCells.${address}`, `cell text must be a string of at most ${MAX_CELL_TEXT} characters`);
    }
  }
  return null;
}

function checkRooms(data: Obj, grid: GridShape): LevelFailure | Set<string> {
  const rooms = data.rooms;
  if (!Array.isArray(rooms)) return fail('rooms', 'rooms must be an array');
  const ids = new Set<string>();
  for (let i = 0; i < rooms.length; i++) {
    const room: unknown = rooms[i];
    const at = `rooms[${i}]`;
    if (!isObject(room)) return fail(at, 'a room must be an object');
    if (!isNonEmptyString(room.id)) return fail(`${at}.id`, 'room id must be a non-empty string');
    if (ids.has(room.id)) return fail(`${at}.id`, `room id "${room.id}" is used twice`);
    ids.add(room.id);
    if (!inGrid(room.cell, grid)) {
      return fail(`${at}.cell`, 'room cell must be an address inside the grid, such as "B2"');
    }
    const position = room.position;
    if (!isObject(position)) return fail(`${at}.position`, 'position must be an object with col and floor');
    for (const key of ['col', 'floor'] as const) {
      const value = position[key];
      if (!isInt(value) || value < 0) {
        return fail(`${at}.position.${key}`, `position.${key} must be a whole number of 0 or more`);
      }
    }
    // The Room must sit in the Slot its Cell implies: column letter (A is 0) and row minus 1.
    const cell = /^([A-F])([1-9][0-9]*)$/.exec(room.cell as string);
    const impliedCol = cell ? (cell[1] as string).charCodeAt(0) - 65 : -1;
    const impliedFloor = cell ? Number(cell[2]) - 1 : -1;
    if (position.col !== impliedCol || position.floor !== impliedFloor) {
      return fail(
        at + '.position',
        `position must match cell ${String(room.cell)}: col ${impliedCol} and floor ${impliedFloor}`,
      );
    }
  }
  // A widened Room covers `span` Slots centred on its own: they must lie in the Grid and be free.
  for (let i = 0; i < rooms.length; i++) {
    const room = rooms[i] as Obj;
    if (!('span' in room) || room.span === undefined) continue;
    const at = `rooms[${i}].span`;
    const span = room.span;
    if (!isInt(span) || span < 1 || span % 2 === 0 || span > grid.columns) {
      return fail(at, `span must be an odd whole number from 1 to ${grid.columns}`);
    }
    const position = room.position as { col: number; floor: number };
    const reach = (span - 1) / 2;
    for (let col = position.col - reach; col <= position.col + reach; col++) {
      if (col < 0 || col >= grid.columns) return fail(at, `span ${span} reaches outside the grid`);
      if (col === position.col) continue;
      const taken = rooms.some((other, j) => {
        const o = other as Obj;
        const p = o.position as { col: number; floor: number };
        return j !== i && p.col === col && p.floor === position.floor;
      });
      if (taken) return fail(at, `span ${span} covers a slot that another room already uses`);
    }
  }
  return ids;
}

function checkGuests(data: Obj, roomIds: Set<string>): LevelFailure | Set<string> {
  const guests = data.guests;
  if (!Array.isArray(guests)) return fail('guests', 'guests must be an array');
  const ids = new Set<string>();
  for (let i = 0; i < guests.length; i++) {
    const guest: unknown = guests[i];
    const at = `guests[${i}]`;
    if (!isObject(guest)) return fail(at, 'a guest must be an object');
    if (!isNonEmptyString(guest.id)) return fail(`${at}.id`, 'guest id must be a non-empty string');
    if (ids.has(guest.id)) return fail(`${at}.id`, `guest id "${guest.id}" is used twice`);
    ids.add(guest.id);
    if (typeof guest.roomId !== 'string' || !roomIds.has(guest.roomId)) {
      return fail(`${at}.roomId`, 'roomId must name a room in rooms');
    }
    if (typeof guest.trait !== 'string' || !TRAITS.includes(guest.trait)) {
      return fail(`${at}.trait`, 'trait must be one of hat, suitcase or monocle');
    }
    const wishFailure = checkOptionalText(guest, 'wish', `${at}.wish`);
    if (wishFailure) return wishFailure;
  }
  return ids;
}

function checkObjectives(data: Obj, grid: GridShape, roomIds: Set<string>, guestIds: Set<string>): LevelFailure | null {
  const objectives = data.objectives;
  if (!Array.isArray(objectives)) return fail('objectives', 'objectives must be an array');
  const needs = (value: unknown, ids: Set<string>) => typeof value === 'string' && ids.has(value);
  for (let i = 0; i < objectives.length; i++) {
    const objective: unknown = objectives[i];
    const at = `objectives[${i}]`;
    if (!isObject(objective)) return fail(at, 'an objective must be an object');
    const labelFailure = checkOptionalText(objective, 'label', `${at}.label`);
    if (labelFailure) return labelFailure;
    if (objective.kind === 'roomLit') {
      if (!needs(objective.roomId, roomIds)) return fail(`${at}.roomId`, 'roomId must name a room in rooms');
    } else if (objective.kind === 'guestReachesRoom') {
      if (!needs(objective.guestId, guestIds)) return fail(`${at}.guestId`, 'guestId must name a guest in guests');
      if (!needs(objective.sourceRoomId, roomIds)) {
        return fail(`${at}.sourceRoomId`, 'sourceRoomId must name a room in rooms');
      }
      if (!needs(objective.targetRoomId, roomIds)) {
        return fail(`${at}.targetRoomId`, 'targetRoomId must name a room in rooms');
      }
    } else if (objective.kind === 'roomSumsRooms') {
      if (!needs(objective.roomId, roomIds)) return fail(`${at}.roomId`, 'roomId must name a room in rooms');
      const sources = objective.sourceRoomIds;
      if (!Array.isArray(sources) || sources.length === 0) {
        return fail(`${at}.sourceRoomIds`, 'sourceRoomIds must be a non-empty array of room ids');
      }
      for (let s = 0; s < sources.length; s++) {
        if (!needs(sources[s], roomIds)) {
          return fail(`${at}.sourceRoomIds[${s}]`, 'sourceRoomIds must name rooms in rooms');
        }
      }
    } else if (objective.kind === 'noCycle') {
      // No fields beyond the optional label.
    } else if (objective.kind === 'roomsLit') {
      const ids = objective.roomIds;
      if (!Array.isArray(ids) || ids.length === 0) {
        return fail(`${at}.roomIds`, 'roomIds must be a non-empty array of room ids');
      }
      for (let r = 0; r < ids.length; r++) {
        if (!needs(ids[r], roomIds)) return fail(`${at}.roomIds[${r}]`, 'roomIds must name rooms in rooms');
      }
    } else if (objective.kind === 'cellEqualsViaFormula') {
      if (!inGrid(objective.cell, grid)) return fail(`${at}.cell`, 'cell must be an address inside the grid');
      const value = objective.value;
      if (!isInt(value) || value < 0 || value > 999) {
        return fail(`${at}.value`, 'value must be a whole number from 0 to 999');
      }
    } else {
      return fail(
        `${at}.kind`,
        'kind must be roomLit, guestReachesRoom, roomSumsRooms, noCycle, roomsLit or cellEqualsViaFormula',
      );
    }
  }
  return null;
}

function checkStoredSolution(data: Obj, grid: GridShape): LevelFailure | null {
  const steps = data.storedSolution;
  if (!Array.isArray(steps)) return fail('storedSolution', 'storedSolution must be an array');
  for (let i = 0; i < steps.length; i++) {
    const step: unknown = steps[i];
    const at = `storedSolution[${i}]`;
    if (!isObject(step)) return fail(at, 'a solution step must be an object');
    if (!inGrid(step.cell, grid)) return fail(`${at}.cell`, 'cell must be an address inside the grid');
    if (typeof step.text !== 'string' || step.text.length > MAX_CELL_TEXT) {
      return fail(`${at}.text`, `text must be a string of at most ${MAX_CELL_TEXT} characters`);
    }
  }
  return null;
}

function checkNotes(data: Obj): LevelFailure | null {
  const notes = data.notes;
  if (!isObject(notes)) return fail('notes', 'notes must be an object with opening, hint and solved');
  for (const key of ['opening', 'hint', 'solved'] as const) {
    if (!isNonEmptyString(notes[key])) return fail(`notes.${key}`, `notes.${key} must be a non-empty string`);
  }
  return null;
}

/** Validate unknown data as a Level. Returns the first failure with an exact field path. */
export function validateLevel(data: unknown): LevelValidation {
  if (!isObject(data)) return fail('', 'a level must be a JSON object');
  if (!('schemaVersion' in data)) return fail('schemaVersion', 'schemaVersion is missing');
  if (data.schemaVersion !== 1) {
    return fail('schemaVersion', 'unsupported schemaVersion, only 1 is supported');
  }
  if (!isNonEmptyString(data.id)) return fail('id', 'id must be a non-empty string');
  if (!isNonEmptyString(data.name)) return fail('name', 'name must be a non-empty string');

  const grid = checkGrid(data);
  if ('ok' in grid) return grid;
  const cellsFailure = checkInitialCells(data, grid);
  if (cellsFailure) return cellsFailure;
  const roomIds = checkRooms(data, grid);
  if (!(roomIds instanceof Set)) return roomIds;
  const guestIds = checkGuests(data, roomIds);
  if (!(guestIds instanceof Set)) return guestIds;
  const objectivesFailure = checkObjectives(data, grid, roomIds, guestIds);
  if (objectivesFailure) return objectivesFailure;
  if ('finale' in data && data.finale !== undefined && data.finale !== 'thirteenthRoom') {
    return fail('finale', 'finale must be "thirteenthRoom"');
  }
  const solutionFailure = checkStoredSolution(data, grid);
  if (solutionFailure) return solutionFailure;
  // Empty objectives are allowed only for a free-play Level, which has nothing to solve.
  if ((data.objectives as unknown[]).length === 0 && (data.storedSolution as unknown[]).length > 0) {
    return fail('objectives', 'objectives may be empty only when storedSolution is also empty');
  }
  const notesFailure = checkNotes(data);
  if (notesFailure) return notesFailure;
  const guideFailure = checkGuide(data);
  if (guideFailure) return guideFailure;
  const momentFailure = checkMoment(data, roomIds, guestIds);
  if (momentFailure) return momentFailure;

  return { ok: true, level: data as unknown as LevelSchema };
}

/** The optional `moment` field (handover 18), with exact field paths. */
function checkMoment(data: Record<string, unknown>, roomIds: Set<string>, guestIds: Set<string>): LevelFailure | null {
  if (!('moment' in data) || data.moment === undefined) return null;
  const m = data.moment;
  if (!isObject(m)) return fail('moment', 'moment must be an object');
  if (!(MOMENT_KINDS as readonly unknown[]).includes(m.kind)) {
    return fail('moment.kind', 'moment.kind must be "guestBow", "batsCircle" or "shadowTipHat"');
  }
  if (m.kind === 'guestBow' && !(typeof m.guestId === 'string' && guestIds.has(m.guestId))) {
    return fail('moment.guestId', 'guestId must name a guest in guests');
  }
  if (m.kind === 'batsCircle') {
    if (!Array.isArray(m.roomIds) || m.roomIds.length === 0) {
      return fail('moment.roomIds', 'roomIds must be a non-empty array of room ids');
    }
    for (let r = 0; r < m.roomIds.length; r += 1) {
      const id: unknown = m.roomIds[r];
      if (!(typeof id === 'string' && roomIds.has(id))) return fail(`moment.roomIds[${r}]`, 'roomIds must name rooms in rooms');
    }
  }
  return null;
}

/** The optional `guide` field (Mansion design A), with exact field paths. */
function checkGuide(data: Record<string, unknown>): LevelFailure | null {
  if (!('guide' in data) || data.guide === undefined) return null;
  const guide = data.guide;
  if (typeof guide !== 'object' || guide === null || Array.isArray(guide)) return fail('guide', 'guide must be an object');
  const g = guide as Record<string, unknown>;
  if (!(GUIDANCE_MODES as readonly unknown[]).includes(g.mode)) {
    return fail('guide.mode', 'guide.mode must be "steps", "nudge" or "goal"');
  }
  if ('buttons' in g && g.buttons !== undefined) {
    if (!Array.isArray(g.buttons)) return fail('guide.buttons', 'guide.buttons must be an array');
    const seen = new Set<unknown>();
    for (let j = 0; j < g.buttons.length; j += 1) {
      const b: unknown = g.buttons[j];
      if (!(GUIDE_BUTTONS as readonly unknown[]).includes(b)) {
        return fail(`guide.buttons[${j}]`, 'a button must be "digits", "=", "SUM(" or ")"');
      }
      if (seen.has(b)) return fail(`guide.buttons[${j}]`, 'buttons must be distinct');
      seen.add(b);
    }
  }
  if ('tutorial' in g && g.tutorial !== undefined && typeof g.tutorial !== 'boolean') {
    return fail('guide.tutorial', 'guide.tutorial must be true or false');
  }
  if ('answer' in g && g.answer !== undefined) {
    if (typeof g.answer !== 'string' || g.answer.length < 1 || g.answer.length > MAX_GUIDE_ANSWER) {
      return fail('guide.answer', `guide.answer must be a string of 1 to ${MAX_GUIDE_ANSWER} characters`);
    }
  }
  return null;
}

/** Load boundary: parse JSON text, then validate. A syntax error becomes the same failure shape. */
export function loadLevelFromJson(text: string): LevelValidation {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'unreadable JSON';
    return fail('', `the file is not valid JSON: ${detail}`);
  }
  return validateLevel(data);
}
