import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_MODEL_LIBRARY, loadModelLibrary, MODEL_LOAD_TIMEOUT_MS, type LoadFn } from '../../../../../src/ui/hotel/models/library';
import { MODEL_MANIFEST, type ModelEntry } from '../../../../../src/ui/hotel/models/manifest';

// A fake load function: no network, no WebGL. Each URL resolves with a named Group unless listed as failing.
function fakeLoad(failing: readonly string[] = []): { load: LoadFn; urls: string[] } {
  const urls: string[] = [];
  const load: LoadFn = (url) => {
    urls.push(url);
    if (failing.some((f) => url.endsWith(f))) return Promise.reject(new Error(`404 ${url}`));
    const group = new THREE.Group();
    group.name = url;
    return Promise.resolve(group);
  };
  return { load, urls };
}

const SMALL: readonly ModelEntry[] = [
  { role: 'bed', pack: 'furniture', file: 'furniture/bed.gltf', tint: 'velvet', fitHeight: 0.4 },
  { role: 'crypt', pack: 'halloween', file: 'halloween/crypt.gltf', tint: 'stone', fitHeight: 2.6 },
  { role: 'rug', pack: 'furniture', file: 'furniture/rug.gltf', tint: 'wine', fitHeight: 0.03 },
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('loadModelLibrary', () => {
  it('loads every role from base + file and returns the originals', async () => {
    const { load, urls } = fakeLoad();
    const library = await loadModelLibrary(SMALL, '/cell-13/models/', load);
    expect(urls).toEqual(['/cell-13/models/furniture/bed.gltf', '/cell-13/models/halloween/crypt.gltf', '/cell-13/models/furniture/rug.gltf']);
    expect(library.get('bed')?.name).toBe('/cell-13/models/furniture/bed.gltf');
    expect(library.get('crypt')?.name).toBe('/cell-13/models/halloween/crypt.gltf');
    expect(library.missing).toEqual([]);
  });

  it('reports progress from 0 to total, once per settled role', async () => {
    const { load } = fakeLoad(['crypt.gltf']);
    const calls: Array<[number, number]> = [];
    await loadModelLibrary(SMALL, '', load, (done, total) => calls.push([done, total]));
    expect(calls[0]).toEqual([0, 3]);
    expect(calls).toHaveLength(4);
    expect(calls.map(([d]) => d)).toEqual([0, 1, 2, 3]);
    expect(calls.every(([, t]) => t === 3)).toBe(true);
  });

  it('never rejects: a failing file lands in missing with one warning, the rest still load', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { load } = fakeLoad(['crypt.gltf']);
    const library = await loadModelLibrary(SMALL, '', load);
    expect(library.missing).toEqual(['crypt']);
    expect(library.get('crypt')).toBeNull();
    expect(library.get('bed')).not.toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('never rejects when every file fails, when the load function throws, or when it resolves with nothing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const allFail = await loadModelLibrary(SMALL, '', () => Promise.reject(new Error('offline')));
    expect(allFail.missing).toEqual(['bed', 'crypt', 'rug']);
    const throws = await loadModelLibrary(SMALL, '', () => {
      throw new Error('sync throw');
    });
    expect(throws.missing).toEqual(['bed', 'crypt', 'rug']);
    const empty = await loadModelLibrary(SMALL, '', () => Promise.resolve(undefined as unknown as THREE.Object3D));
    expect(empty.missing).toEqual(['bed', 'crypt', 'rug']);
  });

  it('keeps loading when the progress callback throws', async () => {
    const { load } = fakeLoad();
    const library = await loadModelLibrary(SMALL, '', load, () => {
      throw new Error('view broke');
    });
    expect(library.missing).toEqual([]);
  });

  it('resolves at once for an empty manifest with progress 0 of 0', async () => {
    const calls: Array<[number, number]> = [];
    const library = await loadModelLibrary([], '', fakeLoad().load, (d, t) => calls.push([d, t]));
    expect(calls).toEqual([[0, 0]]);
    expect(library.missing).toEqual([]);
  });

  it('loads the real manifest roles through the fake load function', async () => {
    const { load, urls } = fakeLoad();
    const library = await loadModelLibrary(MODEL_MANIFEST, 'models/', load);
    expect(urls).toHaveLength(MODEL_MANIFEST.length);
    for (const entry of MODEL_MANIFEST) expect(library.get(entry.role)).not.toBeNull();
  });

  it('has an empty library constant with nothing in it', () => {
    expect(EMPTY_MODEL_LIBRARY.get('bed')).toBeNull();
    expect(EMPTY_MODEL_LIBRARY.missing).toEqual([]);
  });
});

describe('Model_Manifest', () => {
  it('lists every role of the design once', () => {
    const roles = MODEL_MANIFEST.map((e) => e.role);
    expect(new Set(roles).size).toBe(roles.length);
    expect([...roles].sort()).toEqual(
      [
        'bed', 'armchair', 'couch', 'tableLong', 'chair', 'bookshelf', 'books', 'rug', 'pictureFrame', 'lampTable',
        'cabinet', 'candleTriple', 'lanternHanging', 'lanternStanding', 'jackOLantern', 'treeDead', 'fence',
        'fenceBroken', 'gate', 'grave', 'graveAlt', 'crypt', 'skullCandle',
      ].sort(),
    );
  });

  it('puts each file under its pack folder as a .gltf with a positive fit height', () => {
    for (const entry of MODEL_MANIFEST) {
      expect(entry.file.startsWith(`${entry.pack}/`), entry.role).toBe(true);
      expect(entry.file.endsWith('.gltf'), entry.role).toBe(true);
      expect(entry.fitHeight, entry.role).toBeGreaterThan(0);
    }
  });
});

describe('loadModelLibrary with a stalled request (handover 20, A9)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Loads every URL at once, except `stalled`, which never answers until `release` is called. */
  function stallingLoad(stalled: string) {
    let release: (o: THREE.Object3D) => void = () => {};
    const load: LoadFn = (url) => {
      if (url.endsWith(stalled)) return new Promise((resolve) => (release = resolve));
      return Promise.resolve(new THREE.Group());
    };
    return { load, release: (o: THREE.Object3D) => release(o) };
  }

  it('counts a request with no answer after 10 s as missing, so progress reaches the total and Start enables', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { load } = stallingLoad('crypt.gltf');
    const calls: Array<[number, number]> = [];
    let library: Awaited<ReturnType<typeof loadModelLibrary>> | null = null;
    void loadModelLibrary(SMALL, '', load, (done, total) => calls.push([done, total])).then((l) => (library = l));
    await vi.advanceTimersByTimeAsync(MODEL_LOAD_TIMEOUT_MS - 1);
    expect(library).toBeNull();
    expect(calls[calls.length - 1]).toEqual([2, 3]);
    await vi.advanceTimersByTimeAsync(2);
    expect(MODEL_LOAD_TIMEOUT_MS).toBe(10_000);
    expect(calls[calls.length - 1]).toEqual([3, 3]);
    expect(library!.missing).toEqual(['crypt']);
    expect(library!.get('crypt')).toBeNull();
    expect(library!.get('bed')).not.toBeNull();
  });

  it('ignores an answer that comes after the timeout', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { load, release } = stallingLoad('crypt.gltf');
    const calls: Array<[number, number]> = [];
    const pending = loadModelLibrary(SMALL, '', load, (done, total) => calls.push([done, total]));
    await vi.advanceTimersByTimeAsync(MODEL_LOAD_TIMEOUT_MS + 1);
    const library = await pending;
    release(new THREE.Group());
    await vi.advanceTimersByTimeAsync(1);
    expect(library.get('crypt')).toBeNull();
    expect(calls.filter(([d]) => d === 3)).toHaveLength(1);
  });

  it('still loads a slow model that answers before the timeout', async () => {
    vi.useFakeTimers();
    const { load, release } = stallingLoad('crypt.gltf');
    const pending = loadModelLibrary(SMALL, '', load);
    await vi.advanceTimersByTimeAsync(MODEL_LOAD_TIMEOUT_MS - 100);
    release(new THREE.Group());
    const library = await pending;
    expect(library.missing).toEqual([]);
    expect(library.get('crypt')).not.toBeNull();
  });
});
