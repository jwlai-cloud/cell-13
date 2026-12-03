// Stars (Mansion design B, Requirement 18). Pure: one for solving, one for no hint, one for under a minute.

export type StarResult = { stars: 1 | 2 | 3; solved: true; noHint: boolean; fast: boolean; seconds: number };

export const FAST_SECONDS = 60;

/** Times are milliseconds from the injected clock. */
export function starsFor(attempt: { startedAt: number; solvedAt: number; hintShown: boolean }): StarResult {
  const ms = Math.max(0, attempt.solvedAt - attempt.startedAt);
  const fast = ms < FAST_SECONDS * 1000;
  const noHint = !attempt.hintShown;
  const stars = (1 + (noHint ? 1 : 0) + (fast ? 1 : 0)) as 1 | 2 | 3;
  return { stars, solved: true, noHint, fast, seconds: Math.round(ms / 1000) };
}

/** More stars wins; a tie keeps the faster solve. */
export function bestStars(prev: StarResult | undefined, next: StarResult): StarResult {
  if (!prev) return next;
  if (next.stars !== prev.stars) return next.stars > prev.stars ? next : prev;
  return next.seconds < prev.seconds ? next : prev;
}

/** The total over the numbered Levels, out of three per Level. */
export function totalStars(byLevel: ReadonlyMap<number, StarResult>, levelCount: number): { stars: number; max: number } {
  let stars = 0;
  for (const [index, r] of byLevel) if (index >= 0 && index < levelCount) stars += r.stars;
  return { stars, max: 3 * levelCount };
}
