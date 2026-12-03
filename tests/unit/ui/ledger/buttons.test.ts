import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buttonLabel, BUTTONS_CSS, createFormulaButtons, isDenseKeypad } from '../../../../src/ui/ledger/buttons';
import { visibleButtons } from '../../../../src/guide/draftEdit';
import { ENTER_LABEL } from '../../../../src/auditor/uiCopy';

// A tiny fake DOM element (the vitest environment is node).
class FakeElement {
  className = '';
  textContent: string | null = '';
  type = '';
  dataset: Record<string, string> = {};
  children: FakeElement[] = [];
  private attrs = new Map<string, string>();
  private listeners = new Map<string, Array<(e: unknown) => void>>();
  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }
  appendChild(node: FakeElement): FakeElement {
    this.children.push(node);
    return node;
  }
  replaceChildren(): void {
    this.children = [];
  }
  addEventListener(type: string, fn: (e: unknown) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  fire(type: string, event: object = {}): void {
    for (const fn of this.listeners.get(type) ?? []) fn(event);
  }
}

beforeEach(() => {
  vi.stubGlobal('document', { createElement: () => new FakeElement() });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function make(level: Parameters<typeof visibleButtons>[0]) {
  const calls: string[] = [];
  const keys = createFormulaButtons({
    onText: (t) => calls.push(`text:${t}`),
    onBackspace: () => calls.push('back'),
    onEnter: () => calls.push('enter'),
  });
  keys.render(visibleButtons(level));
  const root = keys.element as unknown as FakeElement;
  const buttons = root.children.flatMap((row) => row.children);
  return { root, buttons, calls, keys };
}

describe('Formula_Buttons', () => {
  it('shows the Level 1 keypad in two rows of five, then ⌫ and the green Enter', () => {
    const { root, buttons } = make({ mode: 'steps', buttons: ['digits'] });
    expect(root.children).toHaveLength(3);
    expect(root.children[0]!.children.map((b) => b.textContent)).toEqual(['0', '1', '2', '3', '4']);
    expect(root.children[1]!.children.map((b) => b.textContent)).toEqual(['5', '6', '7', '8', '9']);
    expect(buttons.map((b) => b.textContent).slice(-2)).toEqual(['⌫', ENTER_LABEL]);
    expect(buttons.at(-1)!.className).toBe('c13-key-enter');
  });

  it('digits plus formula symbols (Level 4, Sandbox) go in one dense wrapping row so the Ledger fits 720 px', () => {
    const l4 = make({ mode: 'nudge', buttons: ['digits', '='] });
    expect(l4.root.dataset['dense']).toBe('true');
    expect(l4.root.children).toHaveLength(1);
    expect(l4.buttons.map((b) => b.textContent)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '=', '⌫', ENTER_LABEL]);
    expect(make({ mode: 'steps', buttons: ['digits'] }).root.dataset['dense']).toBeUndefined();
    expect(make({ mode: 'steps', buttons: ['=', 'SUM(', ')'] }).root.dataset['dense']).toBeUndefined();
    expect(isDenseKeypad(visibleButtons(undefined))).toBe(true);
    expect(isDenseKeypad(visibleButtons({ mode: 'steps', buttons: ['digits'] }))).toBe(false);
    // The dense row keeps 44 px keys and the 352 px content width of the 384 px column.
    expect(BUTTONS_CSS).toContain('.c13-keys[data-dense] .c13-keyrow { gap: 5px; max-width: 352px; }');
    expect(BUTTONS_CSS).toMatch(/min-width: 44px; min-height: 44px/);
  });

  it('shows only = for Level 2 and = SUM( ) for Level 3, plus ⌫ and Enter', () => {
    expect(make({ mode: 'steps', buttons: ['='] }).buttons.map((b) => b.textContent)).toEqual(['=', '⌫', ENTER_LABEL]);
    expect(make({ mode: 'steps', buttons: ['=', 'SUM(', ')'] }).buttons.map((b) => b.textContent)).toEqual(['=', 'SUM(', ')', '⌫', ENTER_LABEL]);
  });

  it('gives every button a real button type and an accessible name', () => {
    const { buttons, root } = make(undefined);
    expect(root.getAttribute('role')).toBe('group');
    for (const b of buttons) {
      expect(b.type).toBe('button');
      expect((b.getAttribute('aria-label') ?? '').length).toBeGreaterThan(0);
    }
    expect(buttonLabel({ kind: 'digit', digit: 4 }).name).toBe('Type 4');
  });

  it('never blurs the Formula_Bar: mousedown is prevented on every key', () => {
    const { buttons } = make(undefined);
    for (const b of buttons) {
      const prevent = vi.fn();
      b.fire('mousedown', { preventDefault: prevent });
      expect(prevent).toHaveBeenCalledOnce();
    }
  });

  it('a click inserts its text, erases, or enters', () => {
    const { buttons, calls } = make(undefined);
    const byKey = (k: string) => buttons.find((b) => b.dataset['key'] === k)!;
    byKey('7').fire('click');
    byKey('=').fire('click');
    byKey('SUM(').fire('click');
    byKey(')').fire('click');
    byKey('backspace').fire('click');
    byKey('enter').fire('click');
    expect(calls).toEqual(['text:7', 'text:=', 'text:SUM(', 'text:)', 'back', 'enter']);
  });

  it('rebuilds only when the button list changes', () => {
    const { keys, root } = make({ mode: 'steps', buttons: ['='] });
    const first = root.children[0];
    keys.render(visibleButtons({ mode: 'steps', buttons: ['='] }));
    expect(root.children[0]).toBe(first);
    keys.render(visibleButtons({ mode: 'steps', buttons: ['digits'] }));
    expect(root.children).toHaveLength(3);
  });
});
