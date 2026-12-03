// Haunt timing curves (Haunting design, Component F). Pure: no Three.js, no DOM, no randomness.
// `elapsed` is seconds since the change began. `direction` is 1 for "turning on", -1 for "turning off".

export const SKY_SECONDS = 0.5;
export const FIGURE_SECONDS = 1;
export const LAMP_RETURN_STEP = 0.15;
export const STORM_FLASH_TIMES: readonly number[] = [0.1, 0.5, 0.9];
export const FLASH_SWELL_SECONDS = 0.25;
export const SHAKE_SECONDS = 0.25;
export const SHAKE_AMPLITUDE = 0.05;
/** Loop-room light changes per second. The safety limit is 4. */
export const FLICKER_HZ = 3;
export const EYES_BLINK_MIN_SECONDS = 2;
export const EYES_BLINK_MAX_SECONDS = 5;
/** Seconds a ghost takes for one leg of the loop run. */
export const LOOP_LEG_SECONDS = 1.6;

function clamp01(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

function smooth(t: number): number {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
}

function eased(elapsed: number, seconds: number, direction: number): number {
  const s = smooth(elapsed / seconds);
  return direction >= 0 ? s : 1 - s;
}

/** Haunt strength 0..1 over SKY_SECONDS: 0 to 1 when turning on, 1 to 0 when turning off. */
export function hauntMix(elapsed: number, direction: number): number {
  return eased(elapsed, SKY_SECONDS, direction);
}

/** Shadow_Figure rise 0..1 over FIGURE_SECONDS (1 is fully up). */
export function figureRise(elapsed: number, direction: number): number {
  return eased(elapsed, FIGURE_SECONDS, direction);
}

/** Seconds after the haunting ends before the lamp of Slot `slotIndex` comes back. */
export function lampReturnDelay(slotIndex: number): number {
  return Math.max(0, Math.trunc(slotIndex)) * LAMP_RETURN_STEP;
}

/**
 * Storm brightness 0..1: three smooth swells starting at 0.1, 0.5 and 0.9 s, each FLASH_SWELL_SECONDS long
 * and shaped as sin squared, so it never steps. 0 outside the swells.
 */
export function stormFlash(elapsed: number): number {
  for (const start of STORM_FLASH_TIMES) {
    const u = (elapsed - start) / FLASH_SWELL_SECONDS;
    if (u >= 0 && u <= 1) {
      const s = Math.sin(Math.PI * u);
      return s * s;
    }
  }
  return 0;
}

export type ShakeOffset = { x: number; y: number };

/**
 * Camera shake for one flash, `elapsed` seconds after it began: SHAKE_SECONDS long, at most SHAKE_AMPLITUDE
 * in either axis, fading to zero at the end. Zero outside 0..SHAKE_SECONDS. Deterministic.
 */
export function shakeOffset(elapsed: number): ShakeOffset {
  if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= SHAKE_SECONDS) return { x: 0, y: 0 };
  const u = elapsed / SHAKE_SECONDS;
  const fade = 1 - u;
  return {
    x: SHAKE_AMPLITUDE * fade * Math.sin(u * Math.PI * 6),
    y: SHAKE_AMPLITUDE * fade * Math.cos(u * Math.PI * 5) * 0.6,
  };
}

/** Camera shake during the Storm: the shake of each of the three flashes, started with the flash. */
export function stormShake(elapsed: number): ShakeOffset {
  let x = 0;
  let y = 0;
  for (const start of STORM_FLASH_TIMES) {
    const s = shakeOffset(elapsed - start);
    x += s.x;
    y += s.y;
  }
  return { x, y };
}

/**
 * Wall-light level 0.4..0.9 for a Loop_Room. It holds one value for 1 / FLICKER_HZ seconds, so it changes
 * at most FLICKER_HZ times a second. Deterministic from the time and the room index.
 */
export function loopFlicker(timeSec: number, index: number): number {
  const slot = Math.floor(timeSec * FLICKER_HZ + index * 0.37);
  const h = Math.sin(slot * 12.9898 + index * 78.233) * 43758.5453;
  const frac = h - Math.floor(h);
  return 0.4 + 0.5 * frac;
}

export type LoopPoint = { x: number; y: number };
export type LoopPose = { x: number; y: number; spin: number };

/**
 * Pose of a frightened ghost running the loop: it moves from point to point, LOOP_LEG_SECONDS per leg, and
 * turns one full circle (0 to 2 pi) on every leg. One point means it spins in place.
 */
export function loopPose(elapsed: number, points: readonly LoopPoint[]): LoopPose {
  if (points.length === 0) return { x: 0, y: 0, spin: 0 };
  const t = Math.max(0, Number.isFinite(elapsed) ? elapsed : 0) / LOOP_LEG_SECONDS;
  const leg = Math.floor(t);
  const u = t - leg;
  const a = points[leg % points.length]!;
  const b = points[(leg + 1) % points.length]!;
  const e = smooth(u);
  return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, spin: u * Math.PI * 2 };
}
