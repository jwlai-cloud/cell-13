// Debug query entry (design "Debug entry point"). Pure: takes the query string as an argument.
// Reads ?level={1..8}&solved={0|1}&flash={0|1}&title={0|1}&haunted={0|1}. Anything unknown or invalid falls back
// to the defaults (level 1, solved 0, flash 0, title 1, haunted 0) and never throws.

export type DebugQuery = {
  /** 1-based Level number, 1 to 8. */
  level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  /** True when the Level's Stored_Solution is applied before the first render. */
  solved: boolean;
  /** True when the Lightning flash is forced on the first frame. */
  flash: boolean;
  /** True (the default) shows the Title_Card first; `title=0` skips it. */
  title: boolean;
  /** True forces the haunted state until the first commit. */
  haunted: boolean;
};

export const DEFAULT_DEBUG_QUERY: DebugQuery = {
  level: 1,
  solved: false,
  flash: false,
  title: true,
  haunted: false,
};

const LEVELS = { '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8 } as const;

export function parseDebugQuery(search: string): DebugQuery {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(typeof search === 'string' ? search : '');
  } catch {
    return { ...DEFAULT_DEBUG_QUERY };
  }
  const level = params.get('level');
  return {
    level: level !== null && Object.prototype.hasOwnProperty.call(LEVELS, level) ? LEVELS[level as keyof typeof LEVELS] : 1,
    solved: params.get('solved') === '1',
    flash: params.get('flash') === '1',
    title: params.get('title') !== '0',
    haunted: params.get('haunted') === '1',
  };
}

const DEBUG_PARAMS = ['level', 'solved', 'flash', 'title', 'haunted'] as const;

/**
 * True when the query names any debug parameter, valid or not. A debug start neither reads nor writes
 * saved progress (handover 19), so `?level=` and `?title=0` behave as they always have.
 */
export function hasDebugParams(search: string): boolean {
  try {
    const params = new URLSearchParams(typeof search === 'string' ? search : '');
    return DEBUG_PARAMS.some((name) => params.has(name));
  } catch {
    return false;
  }
}
