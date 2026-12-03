// Room_Sets (Mansion design, Requirement 7). The fixed furniture arrangement of a Room, chosen by a pure
// function of the Slot index (no randomness): a bedroom, a library, a dining room or a parlour. Each item
// names its Model_Role, the Spec 2 primitive prop used when the role is missing (or null to leave it out),
// and where it stands in the Room's frame: x across, z in depth (the back wall is at -1.3), `y` above the
// floor top. Pure data and arithmetic, no Three.js.
import type { ModelRole } from '../models/manifest';
import type { PropKind } from './props';

export type RoomSetKind = 'bedroom' | 'library' | 'dining' | 'parlour';

export const ROOM_SET_KINDS: readonly RoomSetKind[] = ['bedroom', 'library', 'dining', 'parlour'];

export type RoomSetItem = {
  readonly role: ModelRole;
  /** The Spec 2 primitive prop used when the role is missing, or null to leave the item out. */
  readonly fallback: PropKind | null;
  /** Centre of the item's footprint in the Room frame (at the Room's width for `slots`). */
  readonly x: number;
  readonly z: number;
  /** Height of the item's feet above the floor top (a picture hangs on the wall). */
  readonly y: number;
  /** World height the item is scaled to from its bounding box. */
  readonly height: number;
  /** Largest width and depth the scaled item may take (it is shrunk further to fit). */
  readonly maxWidth: number;
  readonly maxDepth: number;
  readonly rotY: number;
  /** Lamps and candles: they glow amber while the Room is lit. */
  readonly glow: boolean;
  /** A bed gets canopy posts and drapes built in code. */
  readonly canopy: boolean;
};

/** Slot numbering width, the same as `SLOTS_PER_FLOOR` in room.ts. */
const PER_FLOOR = 6;

/** Room geometry the sets are laid out in (matches room.ts: 2.6 by 2.1 by 2.6, walls 0.1 thick). */
export const SET_ROOM_WIDTH = 2.6;
export const SET_ROOM_HEIGHT = 2.1;
export const SET_BACK_Z = -1.2;
/** The front limit: nothing reaches past it, so the door plate on the front edge stays clear. */
export const SET_FRONT_LIMIT = 0.95;
/** A bed takes at most 45% of the Room width, a bookshelf at most 85% of the Room height (Requirement 7.5). */
export const BED_MAX_WIDTH = 0.45 * SET_ROOM_WIDTH;
export const BOOKSHELF_MAX_HEIGHT = 0.85 * SET_ROOM_HEIGHT;
/** Where the Guest stands: the Room centre, a little forward (guest.ts GUEST_FORWARD_Z 0.55). */
export const GUEST_ZONE = { halfWidth: 0.45, minZ: 0.1, maxZ: 1.0 } as const;
/** Pitch between Seats of a widened Room (one Slot). */
const SEAT_PITCH = 3.0;

/**
 * The Room_Set for a Slot. A Room that widens over several Slots (the Level 3 dining Room) always gets the
 * dining set; any other Slot gets a set from its index, so neighbouring Slots differ and the same Slot
 * always gets the same set.
 */
export function roomSetForSlot(index: number, span = 1): RoomSetKind {
  if (span > 1) return 'dining';
  const i = Math.abs(Math.trunc(Number.isFinite(index) ? index : 0));
  return ROOM_SET_KINDS[(i + Math.floor(i / PER_FLOOR)) % ROOM_SET_KINDS.length]!;
}

const item = (
  role: ModelRole,
  fallback: PropKind | null,
  x: number,
  z: number,
  height: number,
  extra: Partial<Omit<RoomSetItem, 'role' | 'fallback' | 'x' | 'z' | 'height'>> = {},
): RoomSetItem => ({
  role,
  fallback,
  x,
  z,
  height,
  y: extra.y ?? 0,
  maxWidth: extra.maxWidth ?? 1.0,
  maxDepth: extra.maxDepth ?? 0.8,
  rotY: extra.rotY ?? 0,
  glow: extra.glow ?? false,
  canopy: extra.canopy ?? false,
});

/** x of Seat `i` of `n` across a Room `n` Slots wide, relative to the Room centre. */
export function seatX(i: number, n: number): number {
  return (i - (n - 1) / 2) * SEAT_PITCH;
}

/**
 * The items of a set for a Room `slots` Slots wide. Only the dining set changes with the width: one table
 * and one chair per Seat, so every seated Guest has a chair (Requirement 7.3).
 */
export function roomSetItems(kind: RoomSetKind, slots = 1): readonly RoomSetItem[] {
  switch (kind) {
    // Play-test 16, item 4: every piece is about a third bigger, and the pieces beside the Guest's place
    // (|x| past GUEST_ZONE.halfWidth) stand forward near the arch, so they read from the street.
    case 'bedroom':
      return [
        item('bed', 'bed', -0.62, -0.5, 0.7, { maxWidth: BED_MAX_WIDTH, maxDepth: 1.1, canopy: true }),
        item('lampTable', 'lamp', 0.86, 0.35, 0.8, { maxWidth: 0.5, maxDepth: 0.5, glow: true }),
        item('pictureFrame', null, 0.7, -1.16, 0.6, { y: 0.9, maxWidth: 0.75, maxDepth: 0.1 }),
        item('rug', null, 0.1, -0.15, 0.03, { maxWidth: 1.6, maxDepth: 1.0 }),
      ];
    case 'library':
      return [
        item('bookshelf', 'bookshelf', -0.66, -0.92, 1.75, { maxWidth: 1.05, maxDepth: 0.45 }),
        item('books', null, 0.02, -0.95, 0.28, { maxWidth: 0.42, maxDepth: 0.32 }),
        item('armchair', 'armchair', 0.84, 0.3, 0.95, { maxWidth: 0.6, maxDepth: 0.6, rotY: -0.3 }),
        item('lampTable', 'lamp', 0.36, -0.95, 0.8, { maxWidth: 0.45, maxDepth: 0.45, glow: true }),
      ];
    case 'dining': {
      const n = Math.max(1, Math.round(slots));
      const items: RoomSetItem[] = [];
      const tableH = 0.68;
      for (let i = 0; i < n; i++) {
        const x = seatX(i, n);
        items.push(item('tableLong', i === 0 ? 'candleTable' : null, x, -0.7, tableH, { maxWidth: 1.7, maxDepth: 0.62 }));
      }
      // One chair per Seat in a widened Room (behind the seated Guest); two chairs forward at the sides
      // of a one-Slot dining room, clear of the Guest's place.
      if (n > 1) {
        for (let i = 0; i < n; i++) items.push(item('chair', null, seatX(i, n), -0.2, 0.82, { maxWidth: 0.45, maxDepth: 0.45, rotY: Math.PI }));
      } else {
        for (const x of [-0.88, 0.88]) items.push(item('chair', null, x, 0.25, 0.85, { maxWidth: 0.45, maxDepth: 0.45, rotY: Math.PI }));
      }
      items.push(item('candleTriple', null, seatX(Math.floor((n - 1) / 2), n) + (n > 1 ? 0 : 0.35), -0.72, 0.4, { y: tableH, maxWidth: 0.36, maxDepth: 0.24, glow: true }));
      return items;
    }
    case 'parlour':
      return [
        item('couch', 'armchair', -0.55, -0.62, 0.75, { maxWidth: 1.25, maxDepth: 0.65 }),
        item('pictureFrame', null, -0.55, -1.16, 0.55, { y: 1.05, maxWidth: 0.75, maxDepth: 0.1 }),
        item('pictureFrame', null, 0.3, -1.16, 0.42, { y: 1.2, maxWidth: 0.52, maxDepth: 0.1 }),
        // Against the right wall, facing into the Room.
        item('cabinet', 'bookshelf', 0.95, 0.2, 1.1, { maxWidth: 0.6, maxDepth: 0.45, rotY: -Math.PI / 2 }),
      ];
  }
}

/** The fallback props of a set in item order (what a Room shows with no Model_Library). */
export function fallbackProps(kind: RoomSetKind, slots = 1): PropKind[] {
  return roomSetItems(kind, slots)
    .map((i) => i.fallback)
    .filter((k): k is PropKind => k !== null);
}

/** Footprint of an item (x and z extents) for its largest allowed size. */
export function itemFootprint(it: RoomSetItem): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const c = Math.abs(Math.cos(it.rotY));
  const s = Math.abs(Math.sin(it.rotY));
  const hw = (it.maxWidth * c + it.maxDepth * s) / 2;
  const hd = (it.maxWidth * s + it.maxDepth * c) / 2;
  return { minX: it.x - hw, maxX: it.x + hw, minZ: it.z - hd, maxZ: it.z + hd };
}

/** True when the item keeps clear of the Guest's standing place at x = `guestX` (flat rugs aside). */
export function clearsGuest(it: RoomSetItem, guestX = 0): boolean {
  if (it.height <= 0.05) return true;
  const f = itemFootprint(it);
  const overlapX = f.maxX > guestX - GUEST_ZONE.halfWidth && f.minX < guestX + GUEST_ZONE.halfWidth;
  const overlapZ = f.maxZ > GUEST_ZONE.minZ && f.minZ < GUEST_ZONE.maxZ;
  return !(overlapX && overlapZ);
}
