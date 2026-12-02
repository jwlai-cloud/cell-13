import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import { checkObjectives } from '../../../src/level/objectives';
import { loadLevelFromJson } from '../../../src/level/validate';
import type { LevelSchema } from '../../../src/level/schema';
import { deriveSceneState } from '../../../src/scene/deriveSceneState';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';

function load(text: string): LevelSchema {
  const result = loadLevelFromJson(text);
  if (!result.ok) throw new Error(`${result.fieldPath}: ${result.reason}`);
  return result.level;
}

const level1 = load(level1Text);
const level2 = load(level2Text);

function derive(
  level: LevelSchema,
  cells: Record<string, string>,
  prevTick = 0,
  egg = false,
  selection = 'B2',
  prevInvalidTick = 0,
  invalidCell: string | null = null,
) {
  const result = evaluate(new Map(Object.entries(cells)), level.grid);
  return deriveSceneState(
    level,
    result,
    checkObjectives(level, result),
    prevTick,
    egg,
    selection,
    { invalidTick: prevInvalidTick },
    { invalidCell },
  );
}

const source = level2.rooms.find((r) => r.id === 'lobby')?.cell ?? level2.rooms[0]!.cell;
const target = level2.rooms.find((r) => r.cell !== source)!.cell;
const sourceRoom = level2.rooms.find((r) => r.cell === source)!;
const targetRoom = level2.rooms.find((r) => r.cell === target)!;

describe('deriveSceneState', () => {
  it('reports rooms with value and lit flag; value 0 is unlit', () => {
    const cell = level1.rooms[0]!.cell;
    expect(derive(level1, {}).rooms[0]).toEqual({ roomId: level1.rooms[0]!.id, lit: false, value: 0 });
    expect(derive(level1, { [cell]: '0' }).rooms[0]!.lit).toBe(false);
    expect(derive(level1, { [cell]: '5' }).rooms[0]).toEqual({ roomId: level1.rooms[0]!.id, lit: true, value: 5 });
  });

  it('grows a corridor when a reference links two rooms, and a plain number removes it', () => {
    const withRef = derive(level2, { [source]: '7', [target]: `=${source}` });
    expect(withRef.corridors).toEqual([{ fromRoomId: sourceRoom.id, toRoomId: targetRoom.id }]);
    const plain = derive(level2, { [source]: '7', [target]: '7' });
    expect(plain.corridors).toEqual([]);
  });

  it('builds the corridor from dependency edges regardless of objectives', () => {
    const noObjectives: LevelSchema = { ...level2, objectives: [] };
    const scene = derive(noObjectives, { [source]: '0', [target]: `=${source}` });
    expect(scene.corridors).toEqual([{ fromRoomId: sourceRoom.id, toRoomId: targetRoom.id }]);
  });

  it('makes no corridor for a reference to a cell without a room', () => {
    const scene = derive(level2, { [source]: '7', [target]: '=F6' });
    expect(scene.corridors).toEqual([]);
  });

  it('keeps the guest home, then moves it to the target room when the reference holds', () => {
    const guest = level2.guests[0]!;
    const home = derive(level2, { [source]: '7' });
    expect(home.guests).toEqual([{ guestId: guest.id, roomId: guest.roomId, trait: guest.trait, wish: guest.wish ?? null }]);
    const moved = derive(level2, { [source]: '7', [target]: `=${source}` });
    expect(moved.guests[0]!.roomId).toBe(targetRoom.id);
    const back = derive(level2, { [source]: '7', [target]: '7' });
    expect(back.guests[0]!.roomId).toBe(guest.roomId);
  });

  it('sets levelComplete from the objective report', () => {
    expect(derive(level2, { [source]: '7' }).levelComplete).toBe(false);
    expect(derive(level2, { [source]: '7', [target]: `=${source}` }).levelComplete).toBe(true);
  });

  it('increments the Easter egg tick only when the egg was just committed', () => {
    expect(derive(level1, {}, 3, false).easterEggFlickerTick).toBe(3);
    expect(derive(level1, {}, 3, true).easterEggFlickerTick).toBe(4);
  });

  it('names the Room bound to the selected Cell, or null for an Empty_Slot', () => {
    const room = level1.rooms[0]!;
    const onRoom = derive(level1, {}, 0, false, room.cell);
    expect(onRoom.selectedCell).toBe(room.cell);
    expect(onRoom.selectedRoomId).toBe(room.id);
    const empty = derive(level1, {}, 0, false, 'F6');
    expect(empty.selectedCell).toBe('F6');
    expect(empty.selectedRoomId).toBeNull();
  });

  it('starts the invalid tick at 0 with no Room', () => {
    expect(derive(level1, {}).invalid).toEqual({ tick: 0, roomId: null });
  });

  it('raises the invalid tick by one and names the Room bound to the invalid Cell', () => {
    const room = level1.rooms[0]!;
    const scene = derive(level1, { [room.cell]: '-1' }, 0, false, 'B2', 4, room.cell);
    expect(scene.invalid).toEqual({ tick: 5, roomId: room.id });
  });

  it('gives roomId null when the invalid Cell has no Room, and keeps the tick when nothing was invalid', () => {
    expect(derive(level1, { F6: 'x' }, 0, false, 'B2', 2, 'F6').invalid).toEqual({ tick: 3, roomId: null });
    expect(derive(level1, {}, 0, false, 'B2', 2, null).invalid).toEqual({ tick: 2, roomId: null });
  });
});
