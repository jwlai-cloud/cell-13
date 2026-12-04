// Saved progress (handover 19): the best Stars per Level and the highest Level reached, kept in memory by
// the GameState store and written to one `localStorage` key by the wiring code. Cell text is never saved.
// The storage is passed in, so tests use a fake. Bad data or a missing or throwing storage gives `null`
// (start fresh); nothing here throws.
import type { StarResult } from '../guide/stars';

export const PROGRESS_KEY = 'cell13.progress';

export type Progress = {
  /** Highest Level reached, 1-based. */
  highestLevel: number;
  /** Best Stars per Level, keyed by 0-based Level index. */
  stars: ReadonlyMap<number, StarResult>;
};

/** The slice of `Storage` the game uses. */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * The page's storage (pass `window`), or null when there is none. Reading `localStorage` itself throws
 * when storage is blocked (some private modes, a sandboxed frame), so the property read is guarded too.
 */
export function openStorage(host: { readonly localStorage?: StorageLike | null } | null | undefined): StorageLike | null {
  try {
    return host?.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Nothing to keep: Level 1 and no Stars. */
export function isEmptyProgress(p: Progress): boolean {
  return p.highestLevel <= 1 && p.stars.size === 0;
}

function isStarResult(v: unknown): v is StarResult {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  if (typeof r['noHint'] !== 'boolean' || typeof r['fast'] !== 'boolean') return false;
  if (typeof r['seconds'] !== 'number' || !Number.isInteger(r['seconds']) || r['seconds'] < 0) return false;
  const expected = 1 + (r['noHint'] ? 1 : 0) + (r['fast'] ? 1 : 0);
  return r['stars'] === expected && r['solved'] === true;
}

/** Read the stored text. Anything that is not a valid record for `levelCount` Levels gives null. */
export function parseProgress(raw: string | null, levelCount: number): Progress | null {
  if (typeof raw !== 'string') return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const record = data as Record<string, unknown>;
  if (record['v'] !== 1) return null;
  const highest = record['highestLevel'];
  if (typeof highest !== 'number' || !Number.isInteger(highest) || highest < 1 || highest > levelCount) return null;
  const starsRaw = record['stars'];
  if (typeof starsRaw !== 'object' || starsRaw === null || Array.isArray(starsRaw)) return null;
  const stars = new Map<number, StarResult>();
  for (const [key, value] of Object.entries(starsRaw as Record<string, unknown>)) {
    if (!/^(0|[1-9][0-9]?)$/.test(key)) return null;
    const index = Number(key);
    if (index >= levelCount || !isStarResult(value)) return null;
    stars.set(index, { stars: value.stars, solved: true, noHint: value.noHint, fast: value.fast, seconds: value.seconds });
  }
  return { highestLevel: highest, stars };
}

export function serializeProgress(p: Progress): string {
  const stars: Record<string, StarResult> = {};
  for (const [index, r] of [...p.stars].sort((a, b) => a[0] - b[0])) stars[String(index)] = r;
  return JSON.stringify({ v: 1, highestLevel: p.highestLevel, stars });
}

/** Load saved progress, or null when there is none, it is bad or the storage cannot be read. */
export function loadProgress(storage: StorageLike | null, levelCount: number): Progress | null {
  if (!storage) return null;
  try {
    return parseProgress(storage.getItem(PROGRESS_KEY), levelCount);
  } catch {
    return null;
  }
}

/** Save progress; empty progress removes the key. Storage errors (full, blocked) are ignored. */
export function saveProgress(storage: StorageLike | null, p: Progress): void {
  if (!storage) return;
  try {
    if (isEmptyProgress(p)) storage.removeItem(PROGRESS_KEY);
    else storage.setItem(PROGRESS_KEY, serializeProgress(p));
  } catch {
    // Nothing to do: the game keeps the progress in memory.
  }
}
