// Juice diff (Charm design, "Value and invalid-input answers"). Pure: compares two SceneStates and lists
// the cosmetic answers the Hotel should play. It reads SceneState only, never Cell text, so the Hotel
// learns that an edit was invalid through `invalid.tick` and nothing else.
import type { SceneState } from '../../scene/deriveSceneState';

export type JuiceAction =
  | { kind: 'bounce'; roomId: string }
  | { kind: 'popLamp'; roomId: string }
  | { kind: 'cheer'; guestId: string }
  | { kind: 'shrug'; guestId: string };

/**
 * Answers to play when `prev` becomes `next`. With no `prev` (first state after a Level loads) there is
 * nothing to answer, so the list is empty.
 * - A Room whose value changed bounces.
 * - A Room that went from unlit to lit pops its lamp and every Guest standing in it cheers.
 * - A risen invalid tick makes the Guest of the matching Room (or the first Guest) shrug.
 */
export function diffJuice(prev: SceneState | null, next: SceneState): JuiceAction[] {
  if (prev === null) return [];
  const actions: JuiceAction[] = [];
  const before = new Map(prev.rooms.map((r) => [r.roomId, r]));
  for (const room of next.rooms) {
    const old = before.get(room.roomId);
    if (!old || old.value === room.value) continue;
    actions.push({ kind: 'bounce', roomId: room.roomId });
    if (!old.lit && room.lit) {
      actions.push({ kind: 'popLamp', roomId: room.roomId });
      for (const guest of next.guests) {
        if (guest.roomId === room.roomId) actions.push({ kind: 'cheer', guestId: guest.guestId });
      }
    }
  }
  if (next.invalid.tick > prev.invalid.tick) {
    const owner =
      next.invalid.roomId !== null ? next.guests.find((g) => g.roomId === next.invalid.roomId) : undefined;
    const guest = owner ?? next.guests[0];
    if (guest) actions.push({ kind: 'shrug', guestId: guest.guestId });
  }
  return actions;
}
