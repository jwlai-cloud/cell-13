// Debug query entry (design "Debug entry point"). Pure: takes the query string as an argument.
// Reads ?level={1|2|3}&solved={0|1}&flash={0|1}&title={0|1}. Anything unknown or invalid falls back to the
// defaults (level 1, solved 0, flash 0, title 1) and never throws.

export type DebugQuery = {
  /** 1-based Level number, 1, 2 or 3. */
  level: 1 | 2 | 3;
  /** True when the Level's Stored_Solution is applied before the first render. */
  solved: boolean;
  /** True when the Lightning flash is forced on the first frame. */
  flash: boolean;
  /** True (the default) shows the Title_Card first; `title=0` skips it. */
  title: boolean;
};

export const DEFAULT_DEBUG_QUERY: DebugQuery = { level: 1, solved: false, flash: false, title: true };

export function parseDebugQuery(search: string): DebugQuery {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(typeof search === 'string' ? search : '');
  } catch {
    return { ...DEFAULT_DEBUG_QUERY };
  }
  const level = params.get('level');
  return {
    level: level === '2' ? 2 : level === '3' ? 3 : 1,
    solved: params.get('solved') === '1',
    flash: params.get('flash') === '1',
    title: params.get('title') !== '0',
  };
}
