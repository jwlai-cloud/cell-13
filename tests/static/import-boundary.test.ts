import { describe, expect, it } from 'vitest';

// Raw source text of every source file, keyed by absolute-from-root path such as "/src/evaluator/parser.ts".
const SOURCES = import.meta.glob<string>('/src/**/*.{ts,tsx,js,mjs}', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const SRC = '/src';

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/** Module specifiers of value imports (static, side-effect, re-export and dynamic). */
export function valueImportSpecifiers(source: string): string[] {
  const code = stripComments(source);
  const specs: string[] = [];
  // import ... from 'x' / export ... from 'x' (possibly multi-line), skipping `import type` / `export type`.
  const fromRe = /\b(import|export)\s+(type\s+)?([^;'"]*?)\s*from\s*['"]([^'"]+)['"]/g;
  for (const m of code.matchAll(fromRe)) {
    if (m[2]) continue;
    specs.push(m[4]!);
  }
  // import 'x'
  for (const m of code.matchAll(/\bimport\s*['"]([^'"]+)['"]/g)) specs.push(m[1]!);
  // import('x')
  for (const m of code.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) specs.push(m[1]!);
  return specs;
}

/** Resolve a specifier to a path relative to src/ ("three" stays "three"). */
function resolveSpec(fromFile: string, spec: string): string {
  if (!spec.startsWith('.')) return spec;
  const stack = fromFile.split('/').slice(0, -1);
  for (const part of spec.split('/')) {
    if (part === '.' || part === '') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/').slice(SRC.length + 1);
}

const isThree = (r: string) => r === 'three' || r.startsWith('three/');
const isUnder = (r: string, dir: string) => r === dir || r.startsWith(`${dir}/`);

export function pureLayerViolations(file: string, source: string): string[] {
  const out: string[] = [];
  for (const spec of valueImportSpecifiers(source)) {
    const r = resolveSpec(file, spec);
    if (isThree(r) || isUnder(r, 'ui') || isUnder(r, 'audio')) {
      out.push(`${file}: value import of "${spec}"`);
    }
  }
  const code = stripComments(source);
  for (const re of [/\bwindow\./, /\bdocument\./, /\blocalStorage\b/]) {
    if (re.test(code)) out.push(`${file}: references ${re.source.replace(/\\b|\\/g, '')}`);
  }
  return out;
}

export function renderLayerViolations(file: string, source: string): string[] {
  const out: string[] = [];
  for (const spec of valueImportSpecifiers(source)) {
    const r = resolveSpec(file, spec);
    if (isUnder(r, 'evaluator') || isUnder(r, 'level')) {
      out.push(`${file}: value import of "${spec}"`);
    }
  }
  return out;
}

export function scoreViolations(file: string, source: string): string[] {
  const code = stripComments(source);
  const out: string[] = [];
  for (const re of [/\bAudioContext\b/, /\bwindow\./, /\bdocument\./]) {
    if (re.test(code)) out.push(`${file}: references ${re.source.replace(/\\b|\\/g, '')}`);
  }
  return out;
}

function scan(dirs: string[], check: (file: string, source: string) => string[]): string[] {
  const out: string[] = [];
  for (const [file, source] of Object.entries(SOURCES)) {
    if (dirs.some((dir) => file.startsWith(`${SRC}/${dir}/`))) out.push(...check(file, source));
  }
  return out;
}

describe('import boundary', () => {
  it('src/evaluator and src/level are pure (no three, ui, audio, window., document., localStorage)', () => {
    expect(scan(['evaluator', 'level'], pureLayerViolations)).toEqual([]);
  });

  it('src/ui/hotel and src/ui/ledger make no value import from evaluator or level', () => {
    expect(scan(['ui/hotel', 'ui/ledger'], renderLayerViolations)).toEqual([]);
  });

  it('src/ui/guide and src/ui/cards make no value import from evaluator or level (Mansion 21.3)', () => {
    const files = Object.keys(SOURCES).filter((f) => f.startsWith(`${SRC}/ui/guide/`));
    expect(files.length).toBeGreaterThan(0);
    expect(scan(['ui/guide', 'ui/cards'], renderLayerViolations)).toEqual([]);
  });

  it('src/guide is pure: no three, ui, audio, window. or document., and no value import of evaluator or level (Mansion 21.3)', () => {
    const files = Object.keys(SOURCES).filter((f) => f.startsWith(`${SRC}/guide/`));
    expect(files.length).toBeGreaterThan(0);
    expect(scan(['guide'], pureLayerViolations)).toEqual([]);
    expect(scan(['guide'], renderLayerViolations)).toEqual([]);
  });

  it('src/ui/hotel/haunt.ts is pure (no three, ui, audio, window., document.)', () => {
    const source = SOURCES[`${SRC}/ui/hotel/haunt.ts`];
    expect(source).toBeDefined();
    expect(pureLayerViolations(`${SRC}/ui/hotel/haunt.ts`, source!)).toEqual([]);
  });

  it('src/audio/score.ts has no AudioContext, window. or document.', () => {
    const source = SOURCES[`${SRC}/audio/score.ts`];
    expect(source).toBeDefined();
    expect(scoreViolations(`${SRC}/audio/score.ts`, source!)).toEqual([]);
  });

  it('only src/audio/engine.ts contains new AudioContext', () => {
    const offenders = Object.entries(SOURCES)
      .filter(([file, source]) => /\bnew\s+(webkit)?AudioContext\b/i.test(stripComments(source)) && file !== `${SRC}/audio/engine.ts`)
      .map(([file]) => file);
    expect(offenders).toEqual([]);
  });

  it('src/audio/music.ts never names the global AudioContext', () => {
    const source = SOURCES[`${SRC}/audio/music.ts`];
    expect(source).toBeDefined();
    expect(/\bAudioContext\b/.test(stripComments(source!))).toBe(false);
  });

  describe('the checks can fail', () => {
    it('flags AudioContext, window. and document. in the score', () => {
      expect(scoreViolations('s', `const c = new AudioContext();`)).toHaveLength(1);
      expect(scoreViolations('s', `window.setTimeout(f);`)).toHaveLength(1);
      expect(scoreViolations('s', `document.title = 'x';`)).toHaveLength(1);
      expect(scoreViolations('s', `// AudioContext in a comment\nconst a = 1;`)).toEqual([]);
    });

    const evalFile = `${SRC}/evaluator/x.ts`;
    const hotelFile = `${SRC}/ui/hotel/x.ts`;

    it('flags value imports of three, ui and audio in the pure layers', () => {
      expect(pureLayerViolations(evalFile, `import * as THREE from 'three';`)).toHaveLength(1);
      expect(pureLayerViolations(evalFile, `import { Scene } from 'three/examples/jsm/x';`)).toHaveLength(1);
      expect(pureLayerViolations(evalFile, `import { a } from '../ui/ledger/cells';`)).toHaveLength(1);
      expect(pureLayerViolations(evalFile, `import { a } from '../audio/engine';`)).toHaveLength(1);
    });

    it('flags window., document. and localStorage in the pure layers', () => {
      expect(pureLayerViolations(evalFile, `const w = window.innerWidth;`)).toHaveLength(1);
      expect(pureLayerViolations(evalFile, `document.title = 'x';`)).toHaveLength(1);
      expect(pureLayerViolations(evalFile, `localStorage.setItem('a', 'b');`)).toHaveLength(1);
    });

    it('flags value imports from evaluator or level in the render layers', () => {
      expect(renderLayerViolations(hotelFile, `import { evaluate } from '../../evaluator/evaluate';`)).toHaveLength(1);
      expect(renderLayerViolations(hotelFile, `import { validate } from '../../level/validate';`)).toHaveLength(1);
      expect(renderLayerViolations(hotelFile, `export { x } from '../../level/schema';`)).toHaveLength(1);
    });

    it('ignores import type and comments', () => {
      expect(pureLayerViolations(evalFile, `import type { Scene } from 'three';`)).toEqual([]);
      expect(pureLayerViolations(evalFile, `// uses window.innerWidth\nconst a = 1;`)).toEqual([]);
      expect(renderLayerViolations(hotelFile, `import type { Evaluation_Result } from '../../evaluator/types';`)).toEqual([]);
      expect(renderLayerViolations(hotelFile, `import { type A } from '../x';`)).toEqual([]);
    });
  });
});
