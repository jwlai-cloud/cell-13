// Tween helpers (Charm design, "Juice"). Pure functions of time: no Three.js, no DOM, no randomness.
// `t` is progress from 0 to 1 and is clamped, so callers can pass a slightly late frame.

function clamp01(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

/** Overshoots 1 slightly, then settles on 1. 0 at t=0, 1 at t=1. */
export function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = clamp01(t) - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

/** Fast start, gentle stop. 0 at t=0, 1 at t=1. */
export function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

/** Scale offset for a bounce: 0 at t=0, wobbles around 0 with a shrinking amplitude, exactly 0 at t=1. */
export function springBounce(t: number): number {
  const u = clamp01(t);
  if (u >= 1) return 0;
  return Math.sin(u * Math.PI * 4) * Math.pow(1 - u, 2) * 0.35;
}

/** Squash and stretch for a moving object. `speed` 0 means no change; sx * sy is always exactly 1 (volume kept). */
export function squashStretch(speed: number): { sx: number; sy: number } {
  const s = Number.isFinite(speed) ? Math.max(-0.9, Math.min(2, speed)) : 0;
  const sy = 1 + s * 0.5;
  return { sx: 1 / sy, sy };
}

/** Damped sine for a "no" shake: 0 at t=0 and t=1, in the range -1 to 1. */
export function shakeOffset(t: number): number {
  const u = clamp01(t);
  if (u <= 0 || u >= 1) return 0;
  return Math.sin(u * Math.PI * 6) * Math.pow(1 - u, 1.5);
}
