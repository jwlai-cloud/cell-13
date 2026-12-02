import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import type { CellAddress } from '../../../src/evaluator/types';
import {
  changedCells,
  createLedgerModel,
  flashOrder,
  MAX_CELL_CHARS,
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
  it('arrows move the selection by one Cell', () => {
    const t = setup();
    t.press('ArrowRight');
    expect(t.selection()).toBe('C2');
    t.press('ArrowUp');
    expect(t.selection()).toBe('C1');
    t.press('ArrowLeft');
    expect(t.selection()).toBe('B1');
    t.press('ArrowDown');
    expect(t.selection()).toBe('B2');
  });

  it('arrows stop at the Grid edge', () => {
    const t = setup();
    t.press('ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp');
    expect(t.selection()).toBe('A1');
    t.press('ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown');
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
