// Mansion task 9: the Title_Backdrop file is small enough and the concept art source never enters the
// repository (Requirements 19.1, 1.12).
import { describe, expect, it } from 'vitest';

// The repo has no @types/node, so the few Node calls this test needs are typed here and taken from
// Node's built-in module loader (Node 22), as in models.test.ts.
type Fs = { existsSync(path: string): boolean; statSync(path: string): { size: number }; readFileSync(path: string): Uint8Array };
type ChildProcess = { execFileSync(file: string, args: string[], opts: { encoding: 'utf8' }): string };
const loader = (globalThis as unknown as { process: { getBuiltinModule(id: string): unknown } }).process;
const fs = loader.getBuiltinModule('node:fs') as Fs;
const cp = loader.getBuiltinModule('node:child_process') as ChildProcess;

const BACKDROP = 'public/concept-art.jpg';
const BACKDROP_MAX_BYTES = 600_000;

describe('title backdrop file (Mansion 19.1)', () => {
  it('exists and is under 600 KB', () => {
    expect(fs.existsSync(BACKDROP)).toBe(true);
    expect(fs.statSync(BACKDROP).size).toBeLessThan(BACKDROP_MAX_BYTES);
  });

  it('is a JPEG at most 1600 px wide', () => {
    const bytes = fs.readFileSync(BACKDROP);
    expect(bytes[0]).toBe(0xff);
    expect(bytes[1]).toBe(0xd8);
    // Find the first start-of-frame marker (SOF0 to SOF3) and read the width from it.
    let width = -1;
    for (let i = 2; i + 8 < bytes.length; ) {
      if (bytes[i] !== 0xff) break;
      const marker = bytes[i + 1]!;
      const length = (bytes[i + 2]! << 8) | bytes[i + 3]!;
      if (marker >= 0xc0 && marker <= 0xc3) {
        width = (bytes[i + 7]! << 8) | bytes[i + 8]!;
        break;
      }
      i += 2 + length;
    }
    expect(width).toBeGreaterThan(0);
    expect(width).toBeLessThanOrEqual(1600);
  });

  it('no file under docs/reference/ is tracked by git', () => {
    const tracked = cp.execFileSync('git', ['ls-files', '--', 'docs/reference'], { encoding: 'utf8' }).trim();
    expect(tracked).toBe('');
  });
});
