// Finale timeline (Haunting design, Component F). Pure: no Three.js, no DOM, no randomness.
// When a Level with `finale` is solved the Hotel runs these steps in order. Times are seconds since the
// Finale began. The Hotel root reads `finaleStepsDue` once per frame and does the work for each step.

/** The Thirteenth_Room unfolds over this long. */
export const UNFOLD_SECONDS = 1.2;
/** Guests fly up to the room: they start at FLY_AT and every flight lasts at most this long. */
export const FLY_SECONDS = 2;
/** The Shadow_Figure rises for 1 s, tips his hat once for 1 s, then sinks for 1 s. */
export const FIGURE_RISE_AT = 0;
export const HAT_TIP_AT = 1.2;
export const FIGURE_SINK_AT = 3.6;
/** The Guests leave once the shutters are open, so they fly into a lit room. */
export const FLY_AT = UNFOLD_SECONDS;
/**
 * The Finale ends here and the End_Card callback runs. Five seconds, with or without reduced motion, so
 * the Player sees the open room before the card slides in (play-test 16, item 3).
 */
export const FINALE_SECONDS = 5;
/** The camera tilts up to the roof over this long (not under reduced motion), then holds. */
export const CAMERA_LIFT_SECONDS = 1.6;

export type FinaleStep = 'unfold' | 'burst' | 'rise' | 'fly' | 'tipHat' | 'sink' | 'done';

/** Every step with the time it starts, in order. */
export const FINALE_STEPS: ReadonlyArray<{ step: FinaleStep; at: number }> = [
  { step: 'unfold', at: 0 },
  { step: 'burst', at: 0 },
  { step: 'rise', at: FIGURE_RISE_AT },
  { step: 'fly', at: FLY_AT },
  { step: 'tipHat', at: HAT_TIP_AT },
  { step: 'sink', at: FIGURE_SINK_AT },
  { step: 'done', at: FINALE_SECONDS },
];

/**
 * Steps that start in the interval (`from`, `to`], in order. Pass `from` below 0 (for example -1) on the
 * first frame so the steps at time 0 are included. Each step is due exactly once over a run of frames.
 */
export function finaleStepsDue(from: number, to: number): FinaleStep[] {
  return FINALE_STEPS.filter((s) => s.at > from && s.at <= to).map((s) => s.step);
}

/** Unfold progress 0..1 at `elapsed` seconds (0 before the start, 1 from UNFOLD_SECONDS on). */
export function unfoldProgress(elapsed: number): number {
  if (!Number.isFinite(elapsed) || elapsed <= 0) return 0;
  return elapsed >= UNFOLD_SECONDS ? 1 : elapsed / UNFOLD_SECONDS;
}

/**
 * How far the camera has tilted up to the roof, 0..1, at `elapsed` seconds into the Finale (ease in and
 * out over CAMERA_LIFT_SECONDS, then held at 1). Always 0 under reduced motion: the camera never moves.
 */
export function cameraLift(elapsed: number, reducedMotion: boolean): number {
  if (reducedMotion || !Number.isFinite(elapsed) || elapsed <= 0) return 0;
  if (elapsed >= CAMERA_LIFT_SECONDS) return 1;
  const t = elapsed / CAMERA_LIFT_SECONDS;
  return t * t * (3 - 2 * t);
}

/** How the lifted camera differs from the normal framing at full lift. */
export const CAMERA_LIFT = {
  /** Share of the way the look-at point moves from the building centre to the Thirteenth_Room. */
  towardRoom: 0.75,
  /** Degrees the camera drops so it looks up at the roof. */
  elevationDeg: -8,
  /** The camera comes this much closer (share of the fitted distance). */
  closer: 0.3,
} as const;
