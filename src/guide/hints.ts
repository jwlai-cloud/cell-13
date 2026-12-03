// The Hint_Ladder and the Hint_Button pulse (Mansion design B, Requirement 17.4 to 17.9). Pure.
import type { GuidanceMode } from '../level/schema';

/** Wrong_Tries before the Hint_Button pulses, and before the hint opens by itself (once). */
export const PULSE_AFTER_WRONG = 2;
export const AUTO_HINT_AFTER_WRONG = 3;

/**
 * The hint text for the `presses`-th press (1-based). `steps` and `nudge` show `notes.hint` on every press;
 * `goal` shows `notes.hint` first, then `answer` (or `notes.hint` again when the Level has none).
 */
export function hintFor(mode: GuidanceMode, presses: number, notes: { hint: string }, answer?: string): string {
  if (mode === 'goal' && presses >= 2 && answer) return answer;
  return notes.hint;
}

/** The Hint_Button pulses after two Wrong_Tries or on the idle timer, while no hint is open. */
export function hintPulse(wrongTries: number, hintOpen: boolean, idlePulse: boolean): boolean {
  if (hintOpen) return false;
  return wrongTries >= PULSE_AFTER_WRONG || idlePulse;
}

/** True once per attempt: when the Wrong_Try count reaches three. */
export function autoHint(wrongTriesAfter: number, autoHintUsed: boolean): boolean {
  return !autoHintUsed && wrongTriesAfter >= AUTO_HINT_AFTER_WRONG;
}
