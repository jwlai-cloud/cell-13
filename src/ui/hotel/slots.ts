// Slot mapping (Charm design, Component G). Pure: no DOM, no WebGL context, no Evaluator or Level value
// imports. One Slot per Grid Cell. Column letter A is column 0; row 1 is floor 0 at the bottom, so B2 is
// column 1, floor 1.
import * as THREE from 'three';
import type { CellAddress, GridShape } from '../../evaluator/types';

/** A Slot is 6 wide and 5 tall in layout units (aspect 6:5). */
export const SLOT_WIDTH = 6;
export const SLOT_HEIGHT = 5;
/** World units per layout unit, so a Slot is 3.0 by 2.5 world units. */
export const WORLD_PER_UNIT = 0.5;
export const SLOT_PITCH_X = SLOT_WIDTH * WORLD_PER_UNIT;
export const SLOT_PITCH_Y = SLOT_HEIGHT * WORLD_PER_UNIT;
/** Height of the room cut-out inside a Slot; the rest of the pitch is the floor slab between storeys. */
export const SLOT_INNER_HEIGHT = 2.1;

export type Slot = { col: number; floor: number };
export type SlotCell = Slot & { cell: CellAddress };

const LETTERS = 'ABCDEF';

/** Column index and floor index implied by a Cell address such as "B2" (col 1, floor 1). */
export function cellToSlot(cell: CellAddress): Slot {
  const match = /^([A-Z])([0-9]+)$/.exec(cell);
  const letter = match?.[1];
  const digits = match?.[2];
  if (letter === undefined || digits === undefined) return { col: 0, floor: 0 };
  return { col: letter.charCodeAt(0) - 65, floor: Number(digits) - 1 };
}

/** The Cell address for a Slot. The inverse of `cellToSlot` for every Slot of a 6 by 6 Grid. */
export function slotToCell(slot: Slot): CellAddress {
  return `${LETTERS[slot.col] ?? '?'}${slot.floor + 1}`;
}

/** Every Slot of a Grid, floor by floor from the ground up, left to right. */
export function allSlots(grid: GridShape): SlotCell[] {
  const out: SlotCell[] = [];
  for (let floor = 0; floor < grid.rows; floor++) {
    for (let col = 0; col < grid.columns; col++) {
      out.push({ col, floor, cell: slotToCell({ col, floor }) });
    }
  }
  return out;
}

/** World centre of a Slot's room cut-out. Floor 0 sits on the ground. */
export function slotWorldCenter(slot: Slot): THREE.Vector3 {
  return new THREE.Vector3(slot.col * SLOT_PITCH_X, slot.floor * SLOT_PITCH_Y + SLOT_INNER_HEIGHT / 2, 0);
}
