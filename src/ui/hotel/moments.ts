// Level moments (handover 18). Pure timing for each Level's own short solve moment: no Three.js, no DOM,
// no randomness. Every moment ends by MOMENT_SECONDS, under the two-second limit, and plays together with
// the usual confetti, so the Complete_Card still slides in when the window pulse ends. The Hotel parts
// read these poses each frame; under reduced motion no moment runs.

/** Every moment is over by this many seconds after the solve. */
export const MOMENT_SECONDS = 1.8;

const clamp01 = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const finite = (t: number): number => (Number.isFinite(t) ? t : 0);

/** The suitcase falls in this long, then the Guest bows. */
export const BOW_DROP_SECONDS = 0.3;
/** The bow runs from BOW_START to BOW_END seconds. */
export const BOW_START = 0.35;
export const BOW_END = 1.6;
/** Deepest forward lean of the bow, in radians. */
export const BOW_LEAN = 0.5;

/**
 * The Guest's bow at `t` seconds: `drop` 0..1 is how far the suitcase has fallen (it stays down once it
 * lands), `lean` the forward tilt in radians (0 before and after the bow).
 */
export function bowPose(t: number): { drop: number; lean: number } {
  const s = finite(t);
  const d = clamp01(s / BOW_DROP_SECONDS);
  const drop = d * d; // falls faster as it goes, like a dropped case
  const k = (s - BOW_START) / (BOW_END - BOW_START);
  const lean = k <= 0 || k >= 1 ? 0 : BOW_LEAN * Math.sin(Math.PI * k);
  return { drop, lean };
}

/** Laps the bats fly round the tower in one moment. */
export const BAT_LAPS = 1.5;

/**
 * Bat `i` of `n` circling a tower at `t` seconds: its angle round the tower (radians), its height share
 * 0..1 from the bottom Room to the top one, and whether it shows. The bats spread evenly round and up.
 */
export function batOrbit(i: number, n: number, t: number): { angle: number; height: number; visible: boolean } {
  const s = finite(t);
  const count = Math.max(1, Math.floor(n));
  const angle = (2 * Math.PI * i) / count + (2 * Math.PI * BAT_LAPS * s) / MOMENT_SECONDS;
  const height = count > 1 ? i / (count - 1) : 0.5;
  return { angle, height, visible: s >= 0 && s < MOMENT_SECONDS };
}

/** The shadow peeks up until CALL_UP, tips his hat until CALL_DOWN, then sinks by MOMENT_SECONDS. */
export const CALL_UP = 0.45;
export const CALL_DOWN = 1.35;
/** How far the shadow comes up (share of a full rise): enough to see the hat, not the whole figure. */
export const CALL_PEAK = 0.7;
/** Largest hat tilt in radians. */
export const CALL_HAT_ANGLE = 0.5;

/**
 * The Night Auditor's curtain call at `t` seconds: `amount` 0..CALL_PEAK of his rise, `hat` 0..1 of the
 * hat tip (it lifts and tilts while he is up). Both are 0 before the start and from MOMENT_SECONDS on.
 */
export function curtainCallPose(t: number): { amount: number; hat: number } {
  const s = finite(t);
  if (s <= 0 || s >= MOMENT_SECONDS) return { amount: 0, hat: 0 };
  const up = smooth(s / CALL_UP);
  const down = 1 - smooth((s - CALL_DOWN) / (MOMENT_SECONDS - CALL_DOWN));
  const amount = CALL_PEAK * Math.min(up, down);
  const h = (s - CALL_UP) / (CALL_DOWN - CALL_UP);
  const hat = h <= 0 || h >= 1 ? 0 : Math.sin(Math.PI * h);
  return { amount, hat };
}
