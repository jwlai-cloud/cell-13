import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clampDraft,
  createFormulaBar,
  FORMULA_BAR_CSS,
  FORMULA_BAR_FONT_PX,
  FORMULA_BAR_HEIGHT_PX,
  formulaBarLabel,
} from '../../../src/ui/ledger/formulaBar';
import { createLedgerModel, MAX_CELL_CHARS } from '../../../src/ui/ledger/cell';

// A tiny fake DOM element (the vitest environment is node).
class FakeElement {
  className = '';
  textContent: string | null = '';
  type = '';
  value = '';
  maxLength = -1;
  autocomplete = '';
  spellcheck = true;
  children: FakeElement[] = [];
  focused = 0;
  private attrs = new Map<string, string>();
  private listeners = new Map<string, Array<(e: never) => void>>();
  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }
  append(...nodes: FakeElement[]): void {
    this.children.push(...nodes);
  }
  addEventListener(type: string, fn: (e: never) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  fire(type: string, event: object = {}): void {
    for (const fn of this.listeners.get(type) ?? []) fn(event as never);
  }
  focus(): void {
    this.focused += 1;
    active = this;
  }
}
let active: FakeElement | null = null;

beforeEach(() => {
  active = null;
  vi.stubGlobal('document', {
    createElement: () => new FakeElement(),
    get activeElement() {
      return active;
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function makeBar() {
  const log: string[] = [];
  const bar = createFormulaBar({
    onInput: (t) => log.push(`input:${t}`),
    onEnter: () => log.push('enter'),
    onEscape: () => log.push('escape'),
    onBlur: () => log.push('blur'),
  });
  return { bar, input: bar.input as unknown as FakeElement, chip: (bar.element as unknown as FakeElement).children[0]!, log };
}

describe('Formula_Bar input', () => {
  it('is a real text input with the required attributes', () => {
    const { input } = makeBar();
    expect(input.type).toBe('text');
    expect(input.maxLength).toBe(64);
    expect(input.autocomplete).toBe('off');
    expect(input.spellcheck).toBe(false);
    expect(input.getAttribute('autocapitalize')).toBe('off');
  });

  it('is at least 36 px tall with text of at least 16 px', () => {
    expect(FORMULA_BAR_HEIGHT_PX).toBeGreaterThanOrEqual(36);
    expect(FORMULA_BAR_FONT_PX).toBeGreaterThanOrEqual(16);
    expect(FORMULA_BAR_CSS).toContain(`height: ${FORMULA_BAR_HEIGHT_PX}px`);
    expect(FORMULA_BAR_CSS).toContain(`${FORMULA_BAR_FONT_PX}px`);
  });

  it('shows the address chip and an accessible name that names the Cell', () => {
    const { bar, input, chip } = makeBar();
    bar.show('C3', '=A1');
    expect(chip.textContent).toBe('C3');
    expect(input.getAttribute('aria-label')).toBe(formulaBarLabel('C3'));
    expect(input.getAttribute('aria-label')).toContain('C3');
    expect(input.value).toBe('=A1');
    bar.show('A2', '');
    expect(input.getAttribute('aria-label')).toContain('A2');
    expect(input.value).toBe('');
  });

  it('reports typing, Enter and Escape and prevents their default action', () => {
    const { input, log } = makeBar();
    input.value = '=A1';
    input.fire('input');
    let prevented = 0;
    input.fire('keydown', { key: 'Enter', preventDefault: () => (prevented += 1) });
    input.fire('keydown', { key: 'Escape', preventDefault: () => (prevented += 1) });
    input.fire('keydown', { key: 'ArrowLeft', preventDefault: () => (prevented += 1) });
    input.fire('blur');
    expect(log).toEqual(['input:=A1', 'enter', 'escape', 'blur']);
    expect(prevented).toBe(2);
  });

  it('truncates pasted text to 64 characters and writes it back', () => {
    const { input, log } = makeBar();
    input.value = '9'.repeat(90);
    input.fire('input');
    expect(input.value).toHaveLength(MAX_CELL_CHARS);
    expect(log).toEqual([`input:${'9'.repeat(64)}`]);
  });

  it('keeps pasted formula text as plain text, never interpreting it', () => {
    const text = '=SUM(A1:B2)+alert(1)';
    expect(clampDraft(text)).toBe(text);
    expect(clampDraft('x'.repeat(65))).toHaveLength(64);
  });

  it('focus moves to the input and hasFocus follows it', () => {
    const { bar, input } = makeBar();
    expect(bar.hasFocus()).toBe(false);
    bar.focus();
    expect(input.focused).toBe(1);
    expect(bar.hasFocus()).toBe(true);
  });
});

describe('Ledger model with the Formula_Bar', () => {
  const GRID = { columns: 3, rows: 3 };
  function setup() {
    let selection = 'B2';
    const commits: Array<[string, string]> = [];
    const model = createLedgerModel({
      grid: () => GRID,
      getText: () => '',
      getSelection: () => selection,
      select: (a) => {
        selection = a;
      },
      commit: (a, t) => void commits.push([a, t]),
    });
    return { model, commits };
  }

  it('setDraft starts an edit and mirrors the text', () => {
    const { model } = setup();
    model.setDraft('=A');
    expect(model.getState()).toEqual({ editing: true, draft: '=A' });
    model.setDraft('=A1');
    expect(model.getState().draft).toBe('=A1');
  });

  it('setDraft truncates a paste to 64 characters', () => {
    const { model } = setup();
    model.setDraft('7'.repeat(100));
    expect(model.getState().draft).toHaveLength(MAX_CELL_CHARS);
  });

  it('Enter commits the bar draft once and Escape restores', () => {
    const { model, commits } = setup();
    model.setDraft('5');
    model.handleKey({ key: 'Enter' });
    expect(commits).toEqual([['B2', '5']]);
    model.setDraft('6');
    model.handleKey({ key: 'Escape' });
    expect(commits).toHaveLength(1);
    expect(model.getState().editing).toBe(false);
  });
});
