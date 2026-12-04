// Blocked storage (handover 20, A6): reading `window.localStorage` itself throws. The game must still start,
// with no saved progress, and saving must not throw either.
import { describe, expect, it } from 'vitest';
import level1 from '../../../levels/level-1.json?raw';
import level2 from '../../../levels/level-2.json?raw';
import { createGameState, type Renderers } from '../../../src/state/gameState';
import { loadProgress, openStorage, PROGRESS_KEY, saveProgress, serializeProgress, type StorageLike } from '../../../src/state/progress';

const none = { render: () => {} };
const renderers: Renderers = { ledger: none, hotel: none, audio: none, auditor: none };

/** A window whose `localStorage` getter throws, as browsers do when storage is blocked. */
function blockedWindow(): { readonly localStorage: StorageLike } {
  return Object.defineProperty({}, 'localStorage', {
    get() {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    },
  }) as { readonly localStorage: StorageLike };
}

/** Start the game the way main.ts does: open the storage, load the progress, then build the store. */
function startWith(host: { readonly localStorage?: StorageLike | null } | null) {
  const storage = openStorage(host);
  const progress = loadProgress(storage, 2);
  const created = createGameState([level1, level2], renderers, {
    startPhase: 'title',
    progress,
    hooks: { onProgress: (p) => saveProgress(storage, p) },
  });
  if (!created.ok) throw new Error('level rejected');
  return { storage, progress, game: created.game };
}

describe('blocked storage', () => {
  it('starts with no progress when reading window.localStorage throws', () => {
    const { storage, progress, game } = startWith(blockedWindow());
    expect(storage).toBeNull();
    expect(progress).toBeNull();
    expect(game.getProgress().highestLevel).toBe(1);
    expect(game.getProgress().stars.size).toBe(0);
    expect(game.getSnapshot().guide.total.stars).toBe(0);
  });

  it('keeps playing and saving without throwing', () => {
    const { game } = startWith(blockedWindow());
    game.startPlaying();
    expect(() => game.commit('B2', '5')).not.toThrow();
    expect(game.getSnapshot().objectives.allMet).toBe(true);
  });

  it('starts with no progress when there is no window or no localStorage', () => {
    expect(startWith(null).progress).toBeNull();
    expect(startWith({}).progress).toBeNull();
    expect(startWith({ localStorage: null }).progress).toBeNull();
  });

  it('still reads saved progress from a working storage', () => {
    const items = new Map([[PROGRESS_KEY, serializeProgress({ highestLevel: 2, stars: new Map() })]]);
    const storage: StorageLike = {
      getItem: (k) => items.get(k) ?? null,
      setItem: (k, v) => void items.set(k, v),
      removeItem: (k) => void items.delete(k),
    };
    const { progress, game } = startWith({ localStorage: storage });
    expect(progress?.highestLevel).toBe(2);
    expect(game.getProgress().highestLevel).toBe(2);
  });
});
