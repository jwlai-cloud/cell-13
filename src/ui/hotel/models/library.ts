// Model_Library loader (Mansion design, Component F). Loads every Model_Manifest entry in parallel with an
// injected load function, so tests run with no network and no WebGL. It never throws or rejects: a file
// that fails, or that has not arrived after MODEL_LOAD_TIMEOUT_MS, is listed in `missing` with one console
// warning, and the Game goes on without it. A stalled request therefore cannot keep Start disabled.
import type { Object3D } from 'three';
import type { ModelEntry, ModelRole } from './manifest';

/** Loads one model URL and resolves with its root object (for glTF, `gltf.scene`). */
export type LoadFn = (url: string) => Promise<Object3D>;

export type ModelLibrary = {
  /** The loaded original for a role, or null if it is missing. Callers place clones, never the original. */
  get(role: ModelRole): Object3D | null;
  /** Roles whose file failed to load, in manifest order. */
  readonly missing: readonly ModelRole[];
};

/** Progress callback: `done` roles have loaded or failed out of `total`. */
export type ProgressFn = (done: number, total: number) => void;

/** Library with nothing in it and nothing missing (before loading finishes, or for a manifest-free test). */
export const EMPTY_MODEL_LIBRARY: ModelLibrary = { get: () => null, missing: [] };

/** A model that has not loaded after this many milliseconds counts as missing (handover 20, A9). */
export const MODEL_LOAD_TIMEOUT_MS = 10_000;

export function loadModelLibrary(
  manifest: readonly ModelEntry[],
  base: string,
  load: LoadFn,
  onProgress?: ProgressFn,
  timeoutMs: number = MODEL_LOAD_TIMEOUT_MS,
): Promise<ModelLibrary> {
  const total = manifest.length;
  let done = 0;
  const report = (): void => {
    try {
      onProgress?.(done, total);
    } catch {
      // A failing progress view must not stop the loading.
    }
  };
  report();
  const loaded = new Map<ModelRole, Object3D>();
  const jobs = manifest.map((entry) => {
    let job: Promise<Object3D>;
    try {
      job = Promise.resolve(load(`${base}${entry.file}`));
    } catch (error) {
      job = Promise.reject(error);
    }
    // Race the load against the timeout. A load that finishes after the timeout is ignored.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no answer after ${timeoutMs} ms`)), timeoutMs);
    });
    return Promise.race([job, timeout])
      .finally(() => clearTimeout(timer))
      .then((object) => {
        if (!object) throw new Error('the load function returned no object');
        return object;
      })
      .then(
        (object) => {
          loaded.set(entry.role, object);
          done += 1;
          report();
        },
        (error: unknown) => {
          console.warn(`Cell 13: model "${entry.role}" (${entry.file}) failed to load`, error);
          done += 1;
          report();
        },
      );
  });
  return Promise.allSettled(jobs).then(() => {
    const missing = manifest.map((e) => e.role).filter((role) => !loaded.has(role));
    return {
      get: (role: ModelRole) => loaded.get(role) ?? null,
      missing,
    };
  });
}
