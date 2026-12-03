import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import { checkObjectives } from '../../../src/level/objectives';
import { loadLevelFromJson } from '../../../src/level/validate';
import type { LevelSchema } from '../../../src/level/schema';
import { deriveSceneState, reachedRoom } from '../../../src/scene/deriveSceneState';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';
import level4Text from '../../../levels/level-4.json?raw';

function load(text: string): LevelSchema {
  const result = loadLevelFromJson(text);
  if (!result.ok) throw new Error(`${result.fieldPath}: ${result.reason}`);
  return result.level;
}

const level1 = load(level1Text);
const level2 = load(level2Text);
const level4 = load(level4Text);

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
    expect(derive(level1, {}).rooms[0]).toEqual({ roomId: level1.rooms[0]!.id, lit: false, value: 0, seats: 0 });
    expect(derive(level1, { [cell]: '0' }).rooms[0]!.lit).toBe(false);
    expect(derive(level1, { [cell]: '5' }).rooms[0]).toEqual({ roomId: level1.rooms[0]!.id, lit: true, value: 5, seats: 0 });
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
    expect(home.guests).toEqual([{ guestId: guest.id, roomId: guest.roomId, trait: guest.trait, seat: -1, wish: guest.wish ?? null }]);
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

describe('deriveSceneState seats (Charm 20.8, 20.9)', () => {
  const solved = { A1: '4', B1: '7', C1: '9', B2: '=SUM(A1:C1)' };
  const dining = (scene: ReturnType<typeof derive>) => scene.rooms.find((r) => r.roomId === 'dining')!;

  it('gives the dining room one seat per summed cell and seats each ghost in range order', () => {
    const scene = derive(level4, solved);
    expect(dining(scene).seats).toBe(3);
    expect(scene.guests.map((g) => [g.guestId, g.roomId, g.seat])).toEqual([
      ['ghost-a', 'dining', 0],
      ['ghost-b', 'dining', 1],
      ['ghost-c', 'dining', 2],
    ]);
  });

  it('seats nobody and widens nothing for a plain number, even one equal to the total', () => {
    const scene = derive(level4, { ...solved, B2: '20' });
    expect(dining(scene).seats).toBe(0);
    expect(scene.guests.map((g) => [g.roomId, g.seat])).toEqual([['room-a', -1], ['room-b', -1], ['room-c', -1]]);
  });

  it('gives no seats for a single reference, and keeps rooms without a span at 0 seats', () => {
    expect(dining(derive(level4, { ...solved, B2: '=A1' })).seats).toBe(0);
    expect(derive(level4, solved).rooms.filter((r) => r.roomId !== 'dining').every((r) => r.seats === 0)).toBe(true);
  });

  it('seats a ghost only while its source cell is in the range', () => {
    const scene = derive(level4, { ...solved, B2: '=SUM(A1:B1)' });
    expect(dining(scene).seats).toBe(2);
    expect(scene.guests.map((g) => g.seat)).toEqual([-1, -1, -1]);
  });
});

describe('deriveSceneState haunted and finale (Haunting 1)', () => {
  const loop = { [source]: `=${target}`, [target]: `=${source}` };
  const calm = { haunted: { active: false, startTick: 0, endTick: 0 } };

  function deriveWith(
    level: LevelSchema,
    cells: Record<string, string>,
    prevHaunted: { active: boolean; startTick: number; endTick: number },
    forceHaunted = false,
  ) {
    const result = evaluate(new Map(Object.entries(cells)), level.grid);
    return deriveSceneState(
      level,
      result,
      checkObjectives(level, result),
      0,
      false,
      'B2',
      { invalidTick: 0, haunted: prevHaunted },
      { invalidCell: null, forceHaunted },
    );
  }

  it('is calm with no cycle', () => {
    expect(derive(level2, { [source]: '7' }).haunted).toEqual({ active: false, loopRoomIds: [], startTick: 0, endTick: 0 });
  });

  it('is haunted when a cycle exists and names the loop rooms in cycle-member order', () => {
    const scene = deriveWith(level2, loop, calm.haunted);
    expect(scene.haunted.active).toBe(true);
    expect(scene.haunted.loopRoomIds).toEqual([sourceRoom.id, targetRoom.id].sort((a, b) => {
      const order = ['A1', 'B1', 'C1'];
      const cell = (id: string) => level2.rooms.find((r) => r.id === id)!.cell;
      return order.indexOf(cell(a)) - order.indexOf(cell(b));
    }));
    expect(scene.haunted.startTick).toBe(1);
    expect(scene.haunted.endTick).toBe(0);
  });

  it('keeps the start tick while the haunting continues and raises the end tick when it clears', () => {
    const on = deriveWith(level2, loop, calm.haunted).haunted;
    const still = deriveWith(level2, loop, on).haunted;
    expect(still.startTick).toBe(1);
    expect(still.endTick).toBe(0);
    const off = deriveWith(level2, { [source]: '7', [target]: '7' }, still).haunted;
    expect(off).toEqual({ active: false, loopRoomIds: [], startTick: 1, endTick: 1 });
    const again = deriveWith(level2, loop, off).haunted;
    expect(again.startTick).toBe(2);
    expect(again.endTick).toBe(1);
  });

  it('leaves out cycle cells that have no room', () => {
    const scene = deriveWith(level2, { [source]: '=C3', C3: `=${source}` }, calm.haunted);
    expect(scene.haunted.active).toBe(true);
    expect(scene.haunted.loopRoomIds).toEqual([sourceRoom.id]);
  });

  it('forces the haunting with every room in Level order when there is no real cycle', () => {
    const scene = deriveWith(level2, { [source]: '7' }, calm.haunted, true);
    expect(scene.haunted.active).toBe(true);
    expect(scene.haunted.loopRoomIds).toEqual(level2.rooms.map((r) => r.id));
    expect(scene.haunted.startTick).toBe(1);
  });

  it('forced haunting ends when the flag is dropped', () => {
    const on = deriveWith(level2, { [source]: '7' }, calm.haunted, true).haunted;
    const off = deriveWith(level2, { [source]: '7' }, on, false).haunted;
    expect(off.active).toBe(false);
    expect(off.endTick).toBe(1);
  });

  it('keeps the real loop rooms under the override when a cycle exists', () => {
    const scene = deriveWith(level2, loop, calm.haunted, true);
    expect(scene.haunted.loopRoomIds.length).toBe(2);
  });

  it('has no finale for a Level without one', () => {
    expect(derive(level1, {}).finale).toEqual({ kind: null, active: false });
  });

  it('activates a finale only when every objective is met and the hotel is calm', () => {
    const finaleLevel = { ...level1, finale: 'thirteenthRoom' } as LevelSchema;
    const cell = level1.rooms[0]!.cell;
    expect(derive(finaleLevel, {}).finale).toEqual({ kind: 'thirteenthRoom', active: false });
    expect(derive(finaleLevel, { [cell]: '5' }).finale).toEqual({ kind: 'thirteenthRoom', active: true });
    expect(deriveWith(finaleLevel, { [cell]: '5' }, calm.haunted, true).finale.active).toBe(false);
  });
});

describe('reachedRoom (More rounds, Level 3 chain)', () => {
  const hop = (sourceRoomId: string, targetRoomId: string, met: boolean) => ({
    objective: { kind: 'guestReachesRoom' as const, guestId: 'g', sourceRoomId, targetRoomId },
    met,
  });
  const report = (...statuses: Array<ReturnType<typeof hop>>) => ({ statuses, allMet: statuses.every((s) => s.met) });

  it('follows met hops from home, one after the other', () => {
    expect(reachedRoom('g', 'a', report(hop('a', 'b', true), hop('b', 'c', true)))).toBe('c');
    expect(reachedRoom('g', 'a', report(hop('b', 'c', true), hop('a', 'b', true)))).toBe('c');
    expect(reachedRoom('g', 'a', report(hop('a', 'b', true), hop('b', 'c', false)))).toBe('b');
  });

  it('stays home while the first hop is unmet, even when a later hop is met', () => {
    expect(reachedRoom('g', 'a', report(hop('a', 'b', false), hop('b', 'c', true)))).toBeNull();
  });

  it('ignores other Guests, stops on a loop of hops, and falls back to the first met hop away from home', () => {
    expect(reachedRoom('other', 'a', report(hop('a', 'b', true)))).toBeNull();
    expect(reachedRoom('g', 'a', report(hop('a', 'b', true), hop('b', 'a', true)))).toBe('b');
    expect(reachedRoom('g', 'z', report(hop('a', 'b', false), hop('c', 'd', true)))).toBe('d');
  });
});
