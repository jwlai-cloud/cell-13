import { describe, expect, it } from 'vitest';
import {
  isEmptyProgress,
  loadProgress,
  parseProgress,
  PROGRESS_KEY,
  saveProgress,
  serializeProgress,
  type Progress,
  type StorageLike,
} from '../../../src/state/progress';
import type { StarResult } from '../../../src/guide/stars';

const THREE: StarResult = { stars: 3, solved: true, noHint: true, fast: true, seconds: 12 };
const TWO: StarResult = { stars: 2, solved: true, noHint: false, fast: true, seconds: 40 };

function fakeStorage(initial: Record<string, string> = {}) {
  const items = new Map<string, string>(Object.entries(initial));
  const storage: StorageLike = {
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => void items.set(k, v),
    removeItem: (k) => void items.delete(k),
  };
  return { storage, items };
}

const throwing: StorageLike = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
  removeItem: () => {
    throw new Error('SecurityError');
  },
};

describe('progress save and load (handover 19)', () => {
  it('uses one localStorage key', () => {
    expect(PROGRESS_KEY).toBe('cell13.progress');
  });

  it('round-trips the highest Level and the Stars, and never the Cells', () => {
    const p: Progress = { highestLevel: 3, stars: new Map([[0, THREE], [1, TWO]]) };
    const text = serializeProgress(p);
    expect(JSON.parse(text)).toEqual({ v: 1, highestLevel: 3, stars: { '0': THREE, '1': TWO } });
    expect(text).not.toMatch(/cells|B2|=/i);
    const back = parseProgress(text, 8);
    expect(back?.highestLevel).toBe(3);
    expect([...(back?.stars ?? [])]).toEqual([[0, THREE], [1, TWO]]);
  });

  it('saves through the storage and loads it again', () => {
    const { storage, items } = fakeStorage();
    saveProgress(storage, { highestLevel: 4, stars: new Map([[2, TWO]]) });
    expect(items.has(PROGRESS_KEY)).toBe(true);
    const loaded = loadProgress(storage, 8);
    expect(loaded?.highestLevel).toBe(4);
    expect(loaded?.stars.get(2)).toEqual(TWO);
  });

  it('empty progress (Level 1, no Stars) removes the key', () => {
    const { storage, items } = fakeStorage({ [PROGRESS_KEY]: serializeProgress({ highestLevel: 5, stars: new Map() }) });
    const empty: Progress = { highestLevel: 1, stars: new Map() };
    expect(isEmptyProgress(empty)).toBe(true);
    saveProgress(storage, empty);
    expect(items.has(PROGRESS_KEY)).toBe(false);
  });

  it('nothing saved gives null', () => {
    expect(loadProgress(fakeStorage().storage, 8)).toBeNull();
  });

  it.each([
    ['not JSON', '{oops'],
    ['an array', '[1,2]'],
    ['null', 'null'],
    ['a number', '3'],
    ['a wrong version', JSON.stringify({ v: 2, highestLevel: 2, stars: {} })],
    ['no version', JSON.stringify({ highestLevel: 2, stars: {} })],
    ['Level 0', JSON.stringify({ v: 1, highestLevel: 0, stars: {} })],
    ['a Level past the last', JSON.stringify({ v: 1, highestLevel: 9, stars: {} })],
    ['a fractional Level', JSON.stringify({ v: 1, highestLevel: 2.5, stars: {} })],
    ['a Level as text', JSON.stringify({ v: 1, highestLevel: '3', stars: {} })],
    ['no stars field', JSON.stringify({ v: 1, highestLevel: 2 })],
    ['stars as an array', JSON.stringify({ v: 1, highestLevel: 2, stars: [THREE] })],
    ['a star key out of range', JSON.stringify({ v: 1, highestLevel: 2, stars: { '8': THREE } })],
    ['a negative star key', JSON.stringify({ v: 1, highestLevel: 2, stars: { '-1': THREE } })],
    ['a star key that is not a number', JSON.stringify({ v: 1, highestLevel: 2, stars: { a: THREE } })],
    ['a star count that does not match', JSON.stringify({ v: 1, highestLevel: 2, stars: { '0': { ...THREE, stars: 2 } } })],
    ['four stars', JSON.stringify({ v: 1, highestLevel: 2, stars: { '0': { ...THREE, stars: 4 } } })],
    ['negative seconds', JSON.stringify({ v: 1, highestLevel: 2, stars: { '0': { ...THREE, seconds: -1 } } })],
    ['a missing flag', JSON.stringify({ v: 1, highestLevel: 2, stars: { '0': { stars: 1, solved: true, seconds: 3 } } })],
    ['an unsolved star', JSON.stringify({ v: 1, highestLevel: 2, stars: { '0': { ...THREE, solved: false } } })],
  ])('bad data (%s) is ignored and the game starts fresh', (_name, raw) => {
    const { storage } = fakeStorage({ [PROGRESS_KEY]: raw });
    expect(loadProgress(storage, 8)).toBeNull();
  });

  it('a storage that throws, or no storage at all, never throws', () => {
    expect(loadProgress(throwing, 8)).toBeNull();
    expect(() => saveProgress(throwing, { highestLevel: 3, stars: new Map() })).not.toThrow();
    expect(() => saveProgress(throwing, { highestLevel: 1, stars: new Map() })).not.toThrow();
    expect(loadProgress(null, 8)).toBeNull();
    expect(() => saveProgress(null, { highestLevel: 3, stars: new Map() })).not.toThrow();
  });

  it('parseProgress takes anything and never throws', () => {
    expect(parseProgress(null, 8)).toBeNull();
    expect(parseProgress(undefined as unknown as string, 8)).toBeNull();
    expect(parseProgress('', 8)).toBeNull();
  });
});
