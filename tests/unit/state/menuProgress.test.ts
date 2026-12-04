import { describe, expect, it } from 'vitest';
import level1 from '../../../levels/level-1.json?raw';
import level2 from '../../../levels/level-2.json?raw';
import level3 from '../../../levels/level-3.json?raw';
import sandbox from '../../../levels/sandbox.json?raw';
import { createGameState, type Renderers } from '../../../src/state/gameState';
import { hasDebugParams } from '../../../src/state/debugQuery';
import { loadProgress, PROGRESS_KEY, saveProgress, type Progress, type StorageLike } from '../../../src/state/progress';
import { INSTRUCTION_COPY } from '../../../src/auditor/uiCopy';
import type { StarResult } from '../../../src/guide/stars';

const quiet: Renderers = {
  ledger: { render: () => {} },
  hotel: { render: () => {} },
  audio: { render: () => {} },
  auditor: { render: () => {} },
};

function fakeStorage() {
  const items = new Map<string, string>();
  const storage: StorageLike = {
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => void items.set(k, v),
    removeItem: (k) => void items.delete(k),
  };
  return { storage, items };
}

/** The game as main.ts wires it: progress restored from and written to one storage. */
function make(storage: StorageLike, opts: { startPhase?: 'title' | 'playing' } = {}) {
  const texts = [level1, level2, level3];
  const emitted: Progress[] = [];
  let t = 0;
  const created = createGameState(texts, quiet, {
    startPhase: opts.startPhase ?? 'playing',
    sandboxText: sandbox,
    progress: loadProgress(storage, texts.length),
    now: () => t,
    hooks: {
      onProgress: (p) => {
        emitted.push(p);
        saveProgress(storage, p);
      },
    },
  });
  if (!created.ok) throw new Error('rejected');
  return { game: created.game, emitted, tick: (ms: number) => void (t += ms) };
}

/** Solve Level 1 and Level 2 and land on Level 3. */
function reachLevel3(game: ReturnType<typeof make>['game']): void {
  game.commit('B2', '5');
  game.completeLevel();
  game.next();
  game.commit('B1', '=A1');
  game.completeLevel();
  game.next();
}

describe('Menu and saved progress in the store (handover 19)', () => {
  it('goToMenu goes from play to the title, drops the Cells and keeps the Stars and the highest Level', () => {
    const { storage, items } = fakeStorage();
    const { game } = make(storage);
    reachLevel3(game);
    game.commit('B1', '=A1');
    const stars = game.getSnapshot().guide.total.stars;
    expect(game.goToMenu()).toEqual({ ok: true });
    const s = game.getSnapshot();
    expect(s.phase).toBe('title');
    expect(s.level.id).toBe('level-1');
    expect(game.getCellText('B1')).toBe('');
    expect(s.guide.total.stars).toBe(stars);
    expect(s.guide.tutorialStep).toBeNull();
    expect(game.getProgress().highestLevel).toBe(3);
    const saved = JSON.parse(items.get(PROGRESS_KEY)!) as { highestLevel: number; stars: Record<string, StarResult> };
    expect(saved.highestLevel).toBe(3);
    expect(Object.keys(saved.stars)).toEqual(['0', '1']);
  });

  it('goToMenu works from free play and is refused on the title, the complete card and the end card', () => {
    const { game } = make(fakeStorage().storage, { startPhase: 'title' });
    expect(game.goToMenu()).toEqual({ ok: false, reason: 'not-available' });
    expect(game.startSandbox()).toEqual({ ok: true });
    expect(game.goToMenu()).toEqual({ ok: true });
    expect(game.getSnapshot().phase).toBe('title');
    game.startPlaying();
    game.commit('B2', '5');
    game.completeLevel();
    expect(game.getSnapshot().phase).toBe('complete');
    expect(game.goToMenu()).toEqual({ ok: false, reason: 'not-available' });
  });

  it('Continue (startAt) loads the saved Level fresh, and a reload finds the same progress', () => {
    const { storage } = fakeStorage();
    const first = make(storage);
    reachLevel3(first.game);
    first.game.goToMenu();
    // A new page load with the same storage.
    const second = make(storage, { startPhase: 'title' });
    expect(second.game.getProgress().highestLevel).toBe(3);
    expect(second.game.getSnapshot().guide.total.stars).toBe(first.game.getSnapshot().guide.total.stars);
    expect(second.game.startAt(2)).toEqual({ ok: true });
    const s = second.game.getSnapshot();
    expect(s.phase).toBe('playing');
    expect(s.level.id).toBe('level-3');
    expect(s.goals.levelNumber).toBe(3);
    expect(second.game.getCellText('B1')).toBe('');
  });

  it('startAt is refused outside the title and for an index that is not a Level', () => {
    const { game } = make(fakeStorage().storage, { startPhase: 'title' });
    expect(game.startAt(3)).toEqual({ ok: false, reason: 'not-available' });
    expect(game.startAt(-1)).toEqual({ ok: false, reason: 'not-available' });
    expect(game.startAt(1.5)).toEqual({ ok: false, reason: 'not-available' });
    expect(game.getSnapshot().phase).toBe('title');
    game.startAt(0);
    expect(game.startAt(1)).toEqual({ ok: false, reason: 'not-available' });
  });

  it('Start over clears the saved progress and plays Level 1', () => {
    const { storage, items } = fakeStorage();
    const { game } = make(storage);
    reachLevel3(game);
    game.goToMenu();
    expect(items.has(PROGRESS_KEY)).toBe(true);
    expect(game.startOver()).toEqual({ ok: true });
    const s = game.getSnapshot();
    expect(s.phase).toBe('playing');
    expect(s.level.id).toBe('level-1');
    expect(s.guide.total.stars).toBe(0);
    expect(game.getProgress().highestLevel).toBe(1);
    expect(items.has(PROGRESS_KEY)).toBe(false);
  });

  it('Start over is refused outside the title', () => {
    const { game } = make(fakeStorage().storage);
    game.commit('B2', '5');
    expect(game.startOver()).toEqual({ ok: false, reason: 'not-available' });
    expect(game.getSnapshot().guide.total.stars).toBeGreaterThan(0);
  });

  it('Play again on the end card clears the saved progress', () => {
    const { storage, items } = fakeStorage();
    const { game } = make(storage);
    reachLevel3(game);
    game.commit('B1', '=A1');
    game.commit('C1', '=B1');
    game.completeLevel();
    game.next();
    expect(game.getSnapshot().phase).toBe('end');
    expect(items.has(PROGRESS_KEY)).toBe(true);
    expect(game.playAgain()).toEqual({ ok: true });
    expect(items.has(PROGRESS_KEY)).toBe(false);
    expect(game.getProgress()).toEqual({ highestLevel: 1, stars: new Map() });
  });

  it('a celebration that ends after the Player left for the menu does not complete the next Level', () => {
    const { game } = make(fakeStorage().storage);
    game.commit('B2', '5');
    game.goToMenu();
    game.startAt(1);
    // The Level 1 celebration callback arrives late.
    game.completeLevel();
    expect(game.getSnapshot().phase).toBe('playing');
    expect(game.getSnapshot().level.id).toBe('level-2');
  });

  it('progress is emitted only when it changes, never on a plain keystroke or commit', () => {
    const { game, emitted } = make(fakeStorage().storage);
    game.commit('A1', '0');
    game.select('A1');
    expect(emitted).toHaveLength(0);
    game.commit('B2', '5');
    expect(emitted).toHaveLength(1);
    expect(emitted[0]!.stars.get(0)?.stars).toBeGreaterThan(0);
  });

  it('bad saved data starts the game fresh', () => {
    const { storage, items } = fakeStorage();
    items.set(PROGRESS_KEY, '{"v":1,"highestLevel":"lots"}');
    const { game } = make(storage, { startPhase: 'title' });
    expect(game.getProgress()).toEqual({ highestLevel: 1, stars: new Map() });
    expect(game.getSnapshot().guide.total.stars).toBe(0);
  });

  it('free play says there is nothing to solve', () => {
    const { game } = make(fakeStorage().storage, { startPhase: 'title' });
    game.startSandbox();
    expect(game.getSnapshot().goals.levelNumber).toBeNull();
    expect(INSTRUCTION_COPY.freePlay).toBe('No goal here. Build anything you like.');
  });
});

describe('hasDebugParams (handover 19: a debug URL does not touch saved progress)', () => {
  it('is true for any debug parameter, valid or not', () => {
    for (const q of ['?level=3', '?title=0', '?solved=1', '?flash=1', '?haunted=1', '?level=99', '?x=1&title=1']) {
      expect(hasDebugParams(q)).toBe(true);
    }
  });

  it('is false for no query or unknown parameters only', () => {
    for (const q of ['', '?', '?utm_source=x']) expect(hasDebugParams(q)).toBe(false);
    expect(hasDebugParams(undefined as unknown as string)).toBe(false);
  });
});
