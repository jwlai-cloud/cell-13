import { describe, expect, it } from 'vitest';
import { MODEL_BUDGET_BYTES, MODEL_MANIFEST } from '../../src/ui/hotel/models/manifest';

// The repo has no @types/node, so the few file-system calls this test needs are typed here and taken
// from Node's built-in module loader (Node 22).
type Stats = { isDirectory(): boolean; size: number };
type Fs = {
  existsSync(path: string): boolean;
  readdirSync(path: string): string[];
  statSync(path: string): Stats;
  readFileSync(path: string, encoding: 'utf8'): string;
};
const fs = (globalThis as unknown as { process: { getBuiltinModule(id: string): unknown } }).process.getBuiltinModule('node:fs') as Fs;

const ROOT = 'public/models';
const ALLOWED = /\.(gltf|bin|png|jpg)$/;

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of fs.readdirSync(dir)) {
    const path = `${dir}/${name}`;
    if (fs.statSync(path).isDirectory()) out.push(...walk(path));
    else out.push(path);
  }
  return out;
}

type Gltf = { buffers?: Array<{ uri?: string }>; images?: Array<{ uri?: string }> };

describe('vendored model files (Mansion 5.3 to 5.8)', () => {
  const files = walk(ROOT);

  it('every manifest file exists, with every .bin and image it references', () => {
    for (const entry of MODEL_MANIFEST) {
      const path = `${ROOT}/${entry.file}`;
      expect(fs.existsSync(path), path).toBe(true);
      const gltf = JSON.parse(fs.readFileSync(path, 'utf8')) as Gltf;
      const folder = path.slice(0, path.lastIndexOf('/'));
      const uris = [...(gltf.buffers ?? []), ...(gltf.images ?? [])].map((x) => x.uri).filter((u): u is string => !!u);
      expect(uris.length, path).toBeGreaterThan(0);
      for (const uri of uris) {
        expect(uri.startsWith('data:') || uri.includes('://') || uri.includes('..'), `${path} -> ${uri}`).toBe(false);
        expect(fs.existsSync(`${folder}/${uri}`), `${path} -> ${uri}`).toBe(true);
      }
    }
  });

  it('holds only .gltf, .bin, .png and .jpg files plus CREDITS.md', () => {
    const bad = files.filter((f) => f !== `${ROOT}/CREDITS.md` && !ALLOWED.test(f));
    expect(bad).toEqual([]);
  });

  it('holds no file that no manifest entry uses', () => {
    const used = new Set<string>([`${ROOT}/CREDITS.md`]);
    for (const entry of MODEL_MANIFEST) {
      const path = `${ROOT}/${entry.file}`;
      used.add(path);
      const gltf = JSON.parse(fs.readFileSync(path, 'utf8')) as Gltf;
      const folder = path.slice(0, path.lastIndexOf('/'));
      for (const x of [...(gltf.buffers ?? []), ...(gltf.images ?? [])]) if (x.uri) used.add(`${folder}/${x.uri}`);
    }
    expect(files.filter((f) => !used.has(f))).toEqual([]);
  });

  it('stays under the 8 MB budget', () => {
    const total = files.reduce((sum, f) => sum + fs.statSync(f).size, 0);
    expect(MODEL_BUDGET_BYTES).toBe(8 * 1024 * 1024);
    expect(total).toBeLessThan(MODEL_BUDGET_BYTES);
  });

  it('credits both packs, the author and CC0', () => {
    const credits = fs.readFileSync(`${ROOT}/CREDITS.md`, 'utf8');
    for (const text of [
      'CC0',
      'Kay Lousberg',
      'KayKit Halloween Bits',
      'KayKit Furniture Bits',
      'https://github.com/KayKit-Game-Assets/KayKit-Halloween-Bits-1.0',
      'https://github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0',
    ]) {
      expect(credits, text).toContain(text);
    }
  });

  it('lists every vendored model file in the credits', () => {
    const credits = fs.readFileSync(`${ROOT}/CREDITS.md`, 'utf8');
    for (const entry of MODEL_MANIFEST) {
      const name = entry.file.slice(entry.file.lastIndexOf('/') + 1, -'.gltf'.length);
      expect(credits, name).toContain(`\`${name}\``);
    }
  });
});
