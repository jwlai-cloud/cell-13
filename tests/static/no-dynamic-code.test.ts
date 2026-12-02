import { describe, expect, it } from 'vitest';

// Raw source text of every evaluator file, loaded by Vite at transform time.
const SOURCES = import.meta.glob<string>('/src/evaluator/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

// A call is the name followed by an opening parenthesis. The negative lookbehind
// keeps words such as "evaluate(" or "myeval(" and member names such as ".eval(" out.
const DYNAMIC_CALL = /(?<![\w$.])(eval|Function|import)\s*\(/g;

export function findDynamicCalls(source: string): string[] {
  return [...stripComments(source).matchAll(DYNAMIC_CALL)].map((m) => `${m[1]}(`);
}

describe('no dynamic code in the evaluator', () => {
  it('finds source files to scan', () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(0);
  });

  it('has no call to eval(, Function( or import( in src/evaluator/', () => {
    const offenders: string[] = [];
    for (const [file, source] of Object.entries(SOURCES)) {
      const calls = findDynamicCalls(source);
      if (calls.length > 0) offenders.push(`${file}: ${calls.join(', ')}`);
    }
    expect(offenders).toEqual([]);
  });

  it('detects calls but ignores words such as evaluate and evaluator', () => {
    expect(findDynamicCalls('const x = eval("1");')).toEqual(['eval(']);
    expect(findDynamicCalls('new Function("return 1")')).toEqual(['Function(']);
    expect(findDynamicCalls('const m = await import("x");')).toEqual(['import(']);
    expect(findDynamicCalls('evaluate(grid); evaluator(grid); // eval(x)')).toEqual([]);
  });
});
