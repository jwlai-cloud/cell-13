import { describe, expect, it } from 'vitest';
import level1 from '../../../levels/level-1.json?raw';
import level2 from '../../../levels/level-2.json?raw';
import level4 from '../../../levels/level-4.json?raw';
import { DEFAULT_DEBUG_QUERY, parseDebugQuery } from '../../../src/state/debugQuery';
import { createGameState, type Renderers } from '../../../src/state/gameState';

describe('parseDebugQuery', () => {
  it('reads valid values', () => {
    expect(parseDebugQuery('?level=2&solved=1&flash=1')).toEqual({ level: 2, solved: true, flash: true, title: true, haunted: false });
    expect(parseDebugQuery('level=1&solved=0&flash=0')).toEqual({ level: 1, solved: false, flash: false, title: true, haunted: false });
    expect(parseDebugQuery('?flash=1')).toEqual({ level: 1, solved: false, flash: true, title: true, haunted: false });
  });

  it('reads the title parameter: on by default, 0 skips the Title_Card', () => {
    expect(parseDebugQuery('').title).toBe(true);
    expect(parseDebugQuery('?title=1').title).toBe(true);
    expect(parseDebugQuery('?title=0').title).toBe(false);
    expect(parseDebugQuery('?title=0&level=2&solved=1')).toEqual({ level: 2, solved: true, flash: false, title: false, haunted: false });
    for (const q of ['?title=', '?title=no', '?title=2', '?title=false']) expect(parseDebugQuery(q).title).toBe(true);
  });

  it('reads every level from 1 to 8', () => {
    for (let n = 1; n <= 8; n += 1) expect(parseDebugQuery(`?level=${n}`).level).toBe(n);
    expect(parseDebugQuery('?level=5&solved=1&title=0')).toEqual({ level: 5, solved: true, flash: false, title: false, haunted: false });
    expect(parseDebugQuery('?level=8&solved=1&title=0')).toEqual({ level: 8, solved: true, flash: false, title: false, haunted: false });
  });

  it('reads the haunted flag: off by default, 1 turns it on', () => {
    expect(parseDebugQuery('').haunted).toBe(false);
    expect(parseDebugQuery('?haunted=0').haunted).toBe(false);
    expect(parseDebugQuery('?haunted=1').haunted).toBe(true);
    expect(parseDebugQuery('?level=2&haunted=1').level).toBe(2);
  });

  it('uses the defaults when parameters are missing', () => {
    expect(parseDebugQuery('')).toEqual(DEFAULT_DEBUG_QUERY);
    expect(parseDebugQuery('?')).toEqual(DEFAULT_DEBUG_QUERY);
    expect(parseDebugQuery('?other=1')).toEqual(DEFAULT_DEBUG_QUERY);
  });

  it('falls back to the defaults for invalid values without throwing', () => {
    for (const q of ['?level=9', '?level=10', '?level=08', '?level=0', '?haunted=2', '?haunted=true', '?level=constructor', '?level=__proto__', '?level=abc', '?level=', '?solved=2', '?solved=true', '?flash=yes', '?level=1.5', '?level=%E0%A4%A']) {
      expect(parseDebugQuery(q)).toEqual(DEFAULT_DEBUG_QUERY);
    }
    expect(parseDebugQuery('?level=9&solved=1&flash=x')).toEqual({ level: 1, solved: true, flash: false, title: true, haunted: false });
  });
});

describe('createGameState with debug options', () => {
  const noop = { render() {} };
  const renderers: Renderers = { ledger: noop, hotel: noop, audio: noop, auditor: noop };

  it('jumps to Level 2 and applies its Stored_Solution before the first render', () => {
    const created = createGameState([level1, level2], renderers, { startLevelIndex: 1, solved: true });
    if (!created.ok) throw new Error('rejected');
    const s = created.game.getSnapshot();
    expect(s.level.id).toBe('level-2');
    expect(s.levelIndex).toBe(1);
    expect(s.objectives.allMet).toBe(true);
  });

  it('reads level=3', () => {
    expect(parseDebugQuery('?level=3&solved=1&title=0')).toEqual({ level: 3, solved: true, flash: false, title: false, haunted: false });
  });

  it('jumps to Level 3 and applies its Stored_Solution (B2 = =SUM(A1:C1))', () => {
    const created = createGameState([level1, level2, level4], renderers, { startLevelIndex: 2, solved: true });
    if (!created.ok) throw new Error('rejected');
    const s = created.game.getSnapshot();
    expect(s.level.id).toBe('level-4');
    expect(s.levelCount).toBe(3);
    expect(s.objectives.allMet).toBe(true);
    expect(created.game.getCellText('B2')).toBe('=SUM(A1:C1)');
  });

  it('applies the Level 1 Stored_Solution and leaves it unsolved by default', () => {
    const solved = createGameState([level1, level2], renderers, { solved: true });
    const plain = createGameState([level1, level2], renderers);
    if (!solved.ok || !plain.ok) throw new Error('rejected');
    expect(solved.game.getSnapshot().objectives.allMet).toBe(true);
    expect(plain.game.getSnapshot().objectives.allMet).toBe(false);
  });

  it('falls back to Level 1 for an out-of-range start index', () => {
    const created = createGameState([level1, level2], renderers, { startLevelIndex: 7 });
    if (!created.ok) throw new Error('rejected');
    expect(created.game.getSnapshot().levelIndex).toBe(0);
  });
});
