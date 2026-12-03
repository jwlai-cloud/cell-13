import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import type { CellAddress } from '../../../src/evaluator/types';
import ledgerSource from '../../../src/ui/ledger/Ledger.ts?raw';
import { createLiveRegion } from '../../../src/ui/ledger/liveRegion';
import { TILE_HEIGHT_PX, TILE_HEIGHT_SANDBOX_PX } from '../../../src/ui/ledger/theme';
import {
  cellAriaLabel,
  changedCells,
  createLedgerModel,
  flashOrder,
  MAX_CELL_CHARS,
  SHAKE_MS,
  shakeTargets,
  stampFor,
  type KeyInfo,
  type LedgerModel,
} from '../../../src/ui/ledger/cell';

const GRID = { columns: 3, rows: 3 };

function setup(initial: Record<string, string> = {}) {
  const texts = new Map<CellAddress, string>(Object.entries(initial));
  let selection: CellAddress = 'B2';
  const commits: Array<[CellAddress, string]> = [];
  const model: LedgerModel = createLedgerModel({
    grid: () => GRID,
    getText: (a) => texts.get(a) ?? '',
    getSelection: () => selection,
    select: (a) => {
      selection = a;
    },
    commit: (a, t) => {
      commits.push([a, t]);
      if (t === '') texts.delete(a);
      else texts.set(a, t);
    },
  });
  const press = (...keys: string[]): void => {
    for (const key of keys) model.handleKey({ key } as KeyInfo);
  };
  const type = (s: string): void => press(...s.split(''));
  return { model, press, type, commits, texts, selection: () => selection };
}

describe('Ledger editing', () => {
  it('typing enters edit mode and shows the draft', () => {
    const t = setup();
    t.type('=A1');
    expect(t.model.getState()).toEqual({ editing: true, draft: '=A1' });
    expect(t.commits).toEqual([]);
  });

  it('Enter commits once and leaves edit mode', () => {
    const t = setup();
    t.type('7');
    t.press('Enter');
    expect(t.commits).toEqual([['B2', '7']]);
    expect(t.model.getState()).toEqual({ editing: false, draft: '' });
  });

  it('Escape discards the draft and keeps the previous content', () => {
    const t = setup({ B2: '5' });
    t.type('99');
    t.press('Escape');
    expect(t.commits).toEqual([]);
    expect(t.texts.get('B2')).toBe('5');
    expect(t.model.getState()).toEqual({ editing: false, draft: '' });
  });

  it('Enter on a resting Cell opens it with its current text', () => {
    const t = setup({ B2: '5' });
    t.press('Enter');
    expect(t.model.getState()).toEqual({ editing: true, draft: '5' });
  });

  it('Backspace edits the draft', () => {
    const t = setup();
    t.type('123');
    t.press('Backspace');
    expect(t.model.getState().draft).toBe('12');
  });

  it('caps input at 64 characters', () => {
    const t = setup();
    t.type('1'.repeat(80));
    expect(t.model.getState().draft).toHaveLength(MAX_CELL_CHARS);
  });

  it('ignores shortcuts with modifier keys', () => {
    const t = setup();
    expect(t.model.handleKey({ key: 'c', metaKey: true })).toBe(false);
    expect(t.model.getState().editing).toBe(false);
  });
});

describe('Ledger arrows and clicks', () => {
  // Mansion task 6 (handovers/15): the key rack shows row 1 at the bottom, so ArrowUp goes one floor up.
  it('arrows move the selection by one Cell, ArrowUp one floor up', () => {
    const t = setup();
    t.press('ArrowRight');
    expect(t.selection()).toBe('C2');
    t.press('ArrowUp');
    expect(t.selection()).toBe('C3');
    t.press('ArrowLeft');
    expect(t.selection()).toBe('B3');
    t.press('ArrowDown');
    expect(t.selection()).toBe('B2');
  });

  it('arrows stop at the Grid edge', () => {
    const t = setup();
    t.press('ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowDown');
    expect(t.selection()).toBe('A1');
    t.press('ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp');
    expect(t.selection()).toBe('C3');
  });

  it('arrows do nothing while a Cell is in edit mode', () => {
    const t = setup();
    t.type('4');
    t.press('ArrowRight');
    expect(t.selection()).toBe('B2');
    expect(t.model.getState().draft).toBe('4');
  });

  it('a click selects that Cell and discards an unfinished edit', () => {
    const t = setup();
    t.type('4');
    t.model.click('A3');
    expect(t.selection()).toBe('A3');
    expect(t.model.getState().editing).toBe(false);
  });

  it('a click outside the Grid is ignored', () => {
    const t = setup();
    t.model.click('Z9');
    expect(t.selection()).toBe('B2');
  });
});

describe('Ledger with the Formula_Bar', () => {
  it('setDraft opens an edit that the Cell mirrors', () => {
    const t = setup();
    t.model.setDraft('=A1');
    expect(t.model.getState()).toEqual({ editing: true, draft: '=A1' });
  });

  it('a pasted draft is cut to 64 characters', () => {
    const t = setup();
    t.model.setDraft('8'.repeat(200));
    expect(t.model.getState().draft).toHaveLength(MAX_CELL_CHARS);
  });

  it('Enter after a bar draft commits once; Escape after a bar draft commits nothing', () => {
    const t = setup({ B2: '5' });
    t.model.setDraft('6');
    t.press('Enter');
    expect(t.commits).toEqual([['B2', '6']]);
    t.model.setDraft('7');
    t.press('Escape');
    expect(t.commits).toHaveLength(1);
    expect(t.texts.get('B2')).toBe('6');
  });

  it('a printable key on the grid seeds the draft that the bar then shows', () => {
    const t = setup();
    t.press('=');
    expect(t.model.getState()).toEqual({ editing: true, draft: '=' });
  });

  it('Backspace and Delete on a resting Cell open an empty edit', () => {
    const t = setup({ B2: '5' });
    t.press('Delete');
    expect(t.model.getState()).toEqual({ editing: true, draft: '' });
  });

  it('arrows move the selection when no draft is in progress and not during one', () => {
    const t = setup();
    t.press('ArrowRight');
    expect(t.selection()).toBe('C2');
    t.model.setDraft('1');
    t.press('ArrowLeft');
    expect(t.selection()).toBe('C2');
    t.model.click('A1');
    t.press('ArrowUp');
    expect(t.selection()).toBe('A2');
  });

  it('a click ends any draft so focus can move to the bar with the committed text', () => {
    const t = setup({ A3: '9' });
    t.model.setDraft('4');
    t.model.click('A3');
    expect(t.model.getState().editing).toBe(false);
    expect(t.texts.get('A3')).toBe('9');
  });
});

describe('Ledger flash order', () => {
  it('flashes the changed Cell, then readers in dependency order', () => {
    const result = evaluate(new Map([['A1', '7'], ['B1', '=A1'], ['C1', '=B1']]), GRID);
    const order = flashOrder(['A1'], result.dependencies, GRID);
    expect(order).toEqual([
      { address: 'A1', step: 0 },
      { address: 'B1', step: 1 },
      { address: 'C1', step: 2 },
    ]);
  });

  it('flashes only the changed Cell when nothing reads it', () => {
    const result = evaluate(new Map([['A1', '7']]), GRID);
    expect(flashOrder(['A1'], result.dependencies, GRID)).toEqual([{ address: 'A1', step: 0 }]);
  });

  it('visits each Cell once even in a cycle', () => {
    const result = evaluate(new Map([['A1', '=B1'], ['B1', '=A1']]), GRID);
    const order = flashOrder(['A1'], result.dependencies, GRID);
    expect(order.map((o) => o.address)).toEqual(['A1', 'B1']);
  });

  it('finds changed Cells by comparing texts', () => {
    const before = new Map([['A1', '7']]);
    const after = new Map([['A1', '7'], ['B1', '=A1']]);
    expect(changedCells(before, after, GRID)).toEqual(['B1']);
  });
});

describe('Ledger accessible names', () => {
  const label = (texts: Record<string, string>, address: string): string => {
    const map = new Map(Object.entries(texts));
    const result = evaluate(map, GRID);
    return cellAriaLabel(address, map.get(address) ?? '', result.values.get(address) ?? 0, result.diagnostics);
  };

  it('names an empty Cell', () => {
    expect(label({}, 'B2')).toBe('B2, empty');
  });

  it('names a number Cell with its value', () => {
    expect(label({ B2: '5' }, 'B2')).toBe('B2, 5');
  });

  it('names a formula Cell with its text and value', () => {
    expect(label({ A1: '5', B2: '=A1' }, 'B2')).toBe('B2, formula =A1, value 5');
  });

  it('speaks the diagnostic reason for a rejected Cell', () => {
    const name = label({ B2: '-4' }, 'B2');
    const stamp = stampFor('B2', evaluate(new Map([['B2', '-4']]), GRID).diagnostics)!;
    expect(name).toBe(`B2, -4, rejected: ${stamp.reason}`);
  });

  it('speaks the cycle reason for a looping formula', () => {
    const name = label({ A1: '=B1', B1: '=A1' }, 'A1');
    expect(name.startsWith('A1, formula =B1, value 0, loop: ')).toBe(true);
  });
});

describe('Live_Region', () => {
  const fake = () => {
    const attrs = new Map<string, string>();
    return { attrs, textContent: '' as string | null, setAttribute: (n: string, v: string) => void attrs.set(n, v) };
  };

  it('is polite and atomic', () => {
    const el = fake();
    createLiveRegion(el);
    expect(el.attrs.get('aria-live')).toBe('polite');
    expect(el.attrs.get('aria-atomic')).toBe('true');
  });

  it('puts the full note text in the region', () => {
    const el = fake();
    const live = createLiveRegion(el);
    live.announce('The lobby is dark. Try typing 7 into B2.');
    expect(el.textContent).toBe('The lobby is dark. Try typing 7 into B2.');
    expect(live.current()).toBe(el.textContent);
  });

  it('ignores a repeat of the same text', () => {
    const el = fake();
    const live = createLiveRegion(el);
    live.announce('One.');
    el.textContent = 'changed by test';
    live.announce('One.');
    expect(el.textContent).toBe('changed by test');
  });
});

describe('Ledger red-ink stamp', () => {
  it('stamps a rejected Cell with a label and the reason', () => {
    const result = evaluate(new Map([['B2', '-4']]), GRID);
    const stamp = stampFor('B2', result.diagnostics);
    expect(stamp).not.toBeNull();
    expect(stamp!.label).toBe('REJECTED');
    expect(stamp!.reason.length).toBeGreaterThan(0);
  });

  it('stamps a cycle as LOOP', () => {
    const result = evaluate(new Map([['A1', '=B1'], ['B1', '=A1']]), GRID);
    expect(stampFor('A1', result.diagnostics)?.label).toBe('LOOP');
  });

  it('stamps a reference outside the Grid as OUT OF GRID', () => {
    const result = evaluate(new Map([['A1', '=Z9']]), GRID);
    expect(stampFor('A1', result.diagnostics)?.label).toBe('OUT OF GRID');
  });

  it('gives no stamp to a healthy Cell', () => {
    const result = evaluate(new Map([['A1', '7']]), GRID);
    expect(stampFor('A1', result.diagnostics)).toBeNull();
  });
});

describe('Ledger shake (Charm 13.4, 13.6, 13.7)', () => {
  const parse = { address: 'B2', kind: 'parse' as const, reason: 'not a number' };
  const range = { address: 'A1', kind: 'range' as const, reason: 'outside the grid' };
  const cycle = { address: 'C3', kind: 'cycle' as const, reason: 'loops' };

  it('shakes a Cell that gets a new parse or range diagnostic', () => {
    const out = shakeTargets(new Set(), [parse, range], false, 'C1');
    expect(out.cells).toEqual(['B2', 'A1']);
    expect(out.keys.size).toBe(2);
  });

  it('does not shake a diagnostic that was already there, nor a cycle', () => {
    const first = shakeTargets(new Set(), [parse, cycle], false, 'C1');
    expect(shakeTargets(first.keys, [parse, cycle], false, 'C1').cells).toEqual([]);
    expect(first.cells).toEqual(['B2']);
  });

  it('shakes the selected Cell again when the invalid tick rose with the same diagnostic', () => {
    const first = shakeTargets(new Set(), [parse], false, 'B2');
    expect(shakeTargets(first.keys, [parse], true, 'B2').cells).toEqual(['B2']);
    expect(shakeTargets(first.keys, [parse], true, 'A1').cells).toEqual([]);
  });

  it('forgets a diagnostic once it is fixed, so the same mistake shakes again later', () => {
    const first = shakeTargets(new Set(), [parse], false, 'B2');
    const fixed = shakeTargets(first.keys, [], false, 'B2');
    expect(fixed.keys.size).toBe(0);
    expect(shakeTargets(fixed.keys, [parse], false, 'B2').cells).toEqual(['B2']);
  });

  it('lasts at most 0.4 s, is switched off under reduced motion and keeps the red-ink stamp', () => {
    expect(SHAKE_MS).toBeLessThanOrEqual(400);
    expect(ledgerSource).toContain('.c13-cell.c13-shake { animation: c13-shake 0.4s');
    expect(ledgerSource).toContain('.c13-ledger.c13-reduced .c13-cell.c13-shake { animation: none; }');
    expect(ledgerSource).toContain('if (sameLevel && !next.reducedMotion) shake(targets.cells)');
    expect(ledgerSource).toContain("mark.className = 'c13-stamp'");
  });
});

describe('Ledger size at 1280 by 720 (Charm visual review)', () => {
  // Mansion task 6: the key rack tiles replace the grid; numbers are Caveat 28 px in `.c13-num`.
  it('uses tiles at least 40 px high with a number font of at least 16 px', () => {
    expect(TILE_HEIGHT_PX).toBeGreaterThanOrEqual(84);
    expect(TILE_HEIGHT_SANDBOX_PX).toBeGreaterThanOrEqual(40);
    expect(ledgerSource).toContain('export const CELL_HEIGHT_PX = TILE_HEIGHT_PX;');
    const font = /\.c13-cell \.c13-num \{ font: 700 (\d+)px\/1\.1 "Caveat"/.exec(ledgerSource);
    expect(Number(font?.[1])).toBe(28);
  });

  it('never clips the Auditor note: the write animation fades in instead of cropping', () => {
    const keyframes = /@keyframes c13-write \{[^\n]*\n/.exec(ledgerSource)?.[0] ?? '';
    expect(keyframes).not.toContain('clip-path');
    expect(ledgerSource).toContain('white-space: normal; overflow-wrap: break-word; }');
  });
});
