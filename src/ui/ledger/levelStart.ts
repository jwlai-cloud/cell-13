// Pure decisions the Ledger makes from a new Snapshot (kept out of Ledger.ts so they are testable without a DOM).
import type { Phase } from '../../state/flow';

/** Phases in which the Formula_Bar may take focus when a Level starts. */
const FOCUS_PHASES: readonly Phase[] = ['playing', 'sandbox'];

/** True when the Level start tick changed and the phase allows typing (not `title`, `complete` or `end`). */
export function shouldFocusOnLevelStart(lastTick: number | null, tick: number, phase: Phase): boolean {
  return lastTick !== tick && FOCUS_PHASES.includes(phase);
}

/**
 * The announcement for the haunting ending: set when the end tick rose within the same Level, otherwise null.
 * A Level load resets the tracked tick, so it never announces.
 */
export function hauntEndAnnouncement(
  lastEndTick: number | null,
  endTick: number,
  sameLevel: boolean,
  text: string,
): string | null {
  return sameLevel && lastEndTick !== null && endTick > lastEndTick ? text : null;
}
