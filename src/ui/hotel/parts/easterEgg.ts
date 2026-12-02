// Easter egg flicker (Requirements 12.10, 16.9). Committing 13 flickers every Hotel light for 1 s.
// Pure and deterministic: a light-scale multiplier as a function of seconds since the egg fired.

/** How long the whole Hotel flickers, in seconds. */
export const EASTER_EGG_SECONDS = 1;

/**
 * Brightness multiplier (0.05 to 1) for `elapsedSec` since the egg fired. Fast stutter that settles back
 * to 1 at the end. Returns 1 outside the 0 to 1 s window.
 */
export function easterEggLightScale(elapsedSec: number): number {
  if (!(elapsedSec >= 0) || elapsedSec >= EASTER_EGG_SECONDS) return 1;
  const settle = elapsedSec / EASTER_EGG_SECONDS; // 0 -> 1
  const on = Math.sin(elapsedSec * 62) + 0.6 * Math.sin(elapsedSec * 37 + 1.1) > 0;
  const low = 0.05 + 0.5 * settle;
  return on ? 1 : low;
}
