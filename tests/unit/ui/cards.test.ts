import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TITLE_CARD } from '../../../src/auditor/uiCopy';
import {
  createTitleCard,
  START_BUTTON_MIN_PX,
  TITLE_CARD_CSS,
  TITLE_CARD_MIN_FONT_PX,
} from '../../../src/ui/cards/titleCard';

// A tiny fake DOM element (the vitest environment is node).
class FakeElement {
  className = '';
  textContent: string | null = '';
  type = '';
  hidden = false;
  inert = false;
  focused = 0;
  tag: string;
  children: FakeElement[] = [];
  private attrs = new Map<string, string>();
  private listeners = new Map<string, Array<(e: never) => void>>();
  constructor(tag: string) {
    this.tag = tag;
  }
  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }
  append(...nodes: FakeElement[]): void {
    this.children.push(...nodes);
  }
  appendChild(node: FakeElement): void {
    this.children.push(node);
  }
  addEventListener(type: string, fn: (e: never) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  fire(type: string, event: object = {}): void {
    for (const fn of this.listeners.get(type) ?? []) fn(event as never);
  }
  focus(): void {
    this.focused += 1;
  }
  remove(): void {
    this.removed = true;
  }
  removed = false;
  descendants(): FakeElement[] {
    return this.children.flatMap((c) => [c, ...c.descendants()]);
  }
}

beforeEach(() => {
  vi.stubGlobal('document', {
    createElement: (tag: string) => new FakeElement(tag),
    createElementNS: (_ns: string, tag: string) => new FakeElement(tag),
    head: new FakeElement('head'),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function makeCard() {
  const parent = new FakeElement('div');
  const ledger = new FakeElement('section');
  const starts: number[] = [];
  const card = createTitleCard(parent as unknown as HTMLElement, TITLE_CARD, { onStart: () => starts.push(1) }, ledger as unknown as HTMLElement);
  return { card, parent, ledger, starts, root: card.element as unknown as FakeElement, button: card.button as unknown as FakeElement };
}

describe('Title_Card copy and markup', () => {
  it('shows the name, the one line and the three captions from the copy module', () => {
    const { root } = makeCard();
    const texts = root.descendants().map((d) => d.textContent);
    expect(texts).toContain('Cell 13');
    expect(texts).toContain('Write formulas. Build a haunted hotel.');
    expect(texts).toContain('1. Click a cell.');
    expect(texts).toContain('2. Type a number or a formula.');
    expect(texts).toContain('3. Press Enter and watch the hotel.');
  });

  it('is an inline region with an accessible name, never a dialog', () => {
    const { root } = makeCard();
    expect(root.getAttribute('role')).toBe('region');
    expect(root.getAttribute('aria-label')).toBe(TITLE_CARD.regionLabel);
    for (const el of [root, ...root.descendants()]) {
      expect(el.getAttribute('role')).not.toBe('dialog');
      expect(el.getAttribute('aria-modal')).toBeNull();
    }
    expect(root.tag).toBe('section');
  });

  it('draws three pictures in code as inline SVG, with no image element', () => {
    const { root } = makeCard();
    const all = root.descendants();
    expect(all.filter((d) => d.tag === 'svg')).toHaveLength(3);
    expect(all.some((d) => d.tag === 'img' || d.tag === 'image')).toBe(false);
    expect(TITLE_CARD_CSS).not.toMatch(/url\(/);
  });

  it('has a Start button of at least 44 by 44 px and text of at least 16 px', () => {
    const { button } = makeCard();
    expect(button.tag).toBe('button');
    expect(button.textContent).toBe(TITLE_CARD.startLabel);
    expect(START_BUTTON_MIN_PX).toBeGreaterThanOrEqual(44);
    expect(TITLE_CARD_CSS).toMatch(/min-width: (\d+)px; min-height: (\d+)px/);
    const m = /min-width: (\d+)px; min-height: (\d+)px/.exec(TITLE_CARD_CSS)!;
    expect(Number(m[1])).toBeGreaterThanOrEqual(44);
    expect(Number(m[2])).toBeGreaterThanOrEqual(44);
    expect(TITLE_CARD_MIN_FONT_PX).toBeGreaterThanOrEqual(16);
    const sizes = [...TITLE_CARD_CSS.matchAll(/font: (?:\d+ )?(\d+)px/g)].map((x) => Number(x[1]));
    expect(sizes.length).toBeGreaterThan(0);
    for (const px of sizes) expect(px).toBeGreaterThanOrEqual(16);
  });
});

describe('Title_Card behaviour', () => {
  it('is hidden until shown; show focuses Start and makes the Ledger inert', () => {
    const { card, root, button, ledger } = makeCard();
    expect(root.hidden).toBe(true);
    expect(ledger.inert).toBe(false);
    card.show();
    expect(root.hidden).toBe(false);
    expect(button.focused).toBe(1);
    expect(ledger.inert).toBe(true);
  });

  it('hide restores the Ledger', () => {
    const { card, root, ledger } = makeCard();
    card.show();
    card.hide();
    expect(root.hidden).toBe(true);
    expect(ledger.inert).toBe(false);
  });

  it('Start works by click', () => {
    const { card, button, starts } = makeCard();
    card.show();
    button.fire('click');
    expect(starts).toHaveLength(1);
  });

  it.each(['Enter', ' '])('Start works by the %j key and does not fire twice', (key) => {
    const { card, button, starts } = makeCard();
    card.show();
    let prevented = 0;
    button.fire('keydown', { key, preventDefault: () => (prevented += 1) });
    button.fire('click');
    expect(prevented).toBe(1);
    expect(starts).toHaveLength(1);
  });

  it('ignores other keys', () => {
    const { card, button, starts } = makeCard();
    card.show();
    button.fire('keydown', { key: 'a', preventDefault: () => {} });
    expect(starts).toHaveLength(0);
  });

  it('dispose removes the card and releases the Ledger', () => {
    const { card, root, ledger } = makeCard();
    card.show();
    card.dispose();
    expect(root.removed).toBe(true);
    expect(ledger.inert).toBe(false);
  });
});
