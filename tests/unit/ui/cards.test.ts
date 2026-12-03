import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COMPLETE_CARD, END_CARD, TITLE_CARD } from '../../../src/auditor/uiCopy';
import { ACTION_CARD_CSS, CARD_MIN_FONT_PX, CARD_SLIDE_SECONDS } from '../../../src/ui/cards/actionCard';
import { createCompleteCard } from '../../../src/ui/cards/completeCard';
import { createEndCard } from '../../../src/ui/cards/endCard';
import {
  createTitleCard,
  loadingText,
  START_BUTTON_MIN_PX,
  TITLE_CARD_CSS,
  TITLE_CARD_MIN_FONT_PX,
} from '../../../src/ui/cards/titleCard';

// A tiny fake DOM element (the vitest environment is node).
class FakeElement {
  className = '';
  textContent: string | null = '';
  type = '';
  id = '';
  hidden = false;
  disabled = false;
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
  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }
  append(...nodes: FakeElement[]): void {
    this.children.push(...nodes);
  }
  appendChild(node: FakeElement): void {
    this.children.push(node);
    node.parentElement = this;
  }
  addEventListener(type: string, fn: (e: never) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  fire(type: string, event: object = {}): void {
    for (const fn of this.listeners.get(type) ?? []) fn(event as never);
  }
  focus(options?: FocusOptions): void {
    this.focused += 1;
    this.focusOptions.push(options);
  }
  focusOptions: Array<FocusOptions | undefined> = [];
  scrollTop = 0;
  scrollLeft = 0;
  parentElement: FakeElement | null = null;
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
    expect(texts).toContain('1. Click a room.');
    expect(texts).toContain('2. Press the brass keys.');
    expect(texts).toContain('3. Watch the hotel.');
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

describe('Title_Card model loading line (Mansion 6.2)', () => {
  it('has a loading line template with the done and total counts', () => {
    expect(TITLE_CARD.loadingLine).toBe('Setting the tables… {done} of {total}');
    expect(loadingText(TITLE_CARD.loadingLine, 12, 24)).toBe('Setting the tables… 12 of 24');
  });

  it('starts enabled with the line hidden before any progress arrives', () => {
    const { card, button } = makeCard();
    const loading = card.loading as unknown as FakeElement;
    expect(button.disabled).toBe(false);
    expect(loading.hidden).toBe(true);
    expect(loading.getAttribute('role')).toBe('status');
  });

  it('keeps Start disabled with the loading line while models load', () => {
    const { card, button, starts } = makeCard();
    const loading = card.loading as unknown as FakeElement;
    card.setLoading(0, 23);
    card.show();
    expect(button.disabled).toBe(true);
    expect(button.focused).toBe(0);
    expect(loading.hidden).toBe(false);
    expect(loading.textContent).toBe('Setting the tables… 0 of 23');
    expect(button.getAttribute('aria-describedby')).toBe(loading.id);
    card.setLoading(12, 23);
    expect(loading.textContent).toBe('Setting the tables… 12 of 23');
    expect(button.disabled).toBe(true);
    // A click or key on the disabled button does nothing.
    button.fire('click');
    button.fire('keydown', { key: 'Enter', preventDefault: () => {} });
    expect(starts).toHaveLength(0);
  });

  it('enables and focuses Start once every role has loaded or failed', () => {
    const { card, button, starts } = makeCard();
    const loading = card.loading as unknown as FakeElement;
    card.setLoading(0, 23);
    card.show();
    card.setLoading(23, 23);
    expect(button.disabled).toBe(false);
    expect(loading.hidden).toBe(true);
    expect(button.getAttribute('aria-describedby')).toBeNull();
    expect(button.focused).toBe(1);
    button.fire('click');
    expect(starts).toHaveLength(1);
  });

  it('does not take focus when loading ends while the card is hidden', () => {
    const { card, button } = makeCard();
    card.setLoading(3, 23);
    card.setLoading(23, 23);
    expect(button.disabled).toBe(false);
    expect(button.focused).toBe(0);
  });

  it('enables at once for an empty manifest', () => {
    const { card, button } = makeCard();
    card.setLoading(0, 0);
    expect(button.disabled).toBe(false);
    card.show();
    expect(button.focused).toBe(1);
  });

  it('styles the loading line at 16 px or more', () => {
    expect(TITLE_CARD_CSS).toMatch(/\.c13-title-loading \{[^}]*font: 400 16px/);
  });
});

function makeActionCard(kind: 'complete' | 'end') {
  const parent = new FakeElement('div');
  const ledger = new FakeElement('section');
  const actions: number[] = [];
  const make = kind === 'complete' ? createCompleteCard : createEndCard;
  const copy = (kind === 'complete' ? COMPLETE_CARD : END_CARD) as never;
  const card = make(parent as unknown as HTMLElement, copy, () => actions.push(1), ledger as unknown as HTMLElement);
  return { card, ledger, actions, parent, root: card.element as unknown as FakeElement, button: card.button as unknown as FakeElement };
}

// Play-test 16, item 1: focusing a card button that starts below the pane for its slide-in scrolled the
// Hotel slot (overflow: hidden still scrolls programmatically) and pushed the canvas out of view.
describe('Cards never scroll the pane they open in', () => {
  it.each(['complete', 'end'] as const)('the %s card focuses with preventScroll and resets its parent scroll', (kind) => {
    const { card, parent, button } = makeActionCard(kind);
    parent.scrollTop = 480;
    parent.scrollLeft = 12;
    card.show(false);
    expect(button.focusOptions).toEqual([{ preventScroll: true }]);
    expect(parent.scrollTop).toBe(0);
    expect(parent.scrollLeft).toBe(0);
  });

  it('the title card focuses with preventScroll and resets its parent scroll, also when loading ends', () => {
    const { card, parent, button } = makeCard();
    card.setLoading(0, 3);
    parent.scrollTop = 300;
    card.show();
    expect(parent.scrollTop).toBe(0);
    parent.scrollTop = 300;
    card.setLoading(3, 3);
    expect(button.focusOptions).toEqual([{ preventScroll: true }]);
    expect(parent.scrollTop).toBe(0);
  });
});

describe('Title_Card Free play link (handover 18)', () => {
  function makeWithFreePlay() {
    const parent = new FakeElement('div');
    const starts: number[] = [];
    const frees: number[] = [];
    const card = createTitleCard(parent as unknown as HTMLElement, TITLE_CARD, {
      onStart: () => starts.push(1),
      onFreePlay: () => frees.push(1),
    });
    return { card, starts, frees, root: card.element as unknown as FakeElement };
  }

  it('puts a small "Free play" text link right under Start', () => {
    const { card, root } = makeWithFreePlay();
    const link = card.freePlay as unknown as FakeElement;
    expect(link).not.toBeNull();
    expect(link.textContent).toBe('Free play');
    expect(TITLE_CARD.freePlayLabel).toBe('Free play');
    const kids = root.children;
    expect(kids.indexOf(link)).toBe(kids.indexOf(card.button as unknown as FakeElement) + 1);
    expect(TITLE_CARD_CSS).toMatch(/\.c13-title-freeplay \{[^}]*text-decoration: underline/);
    expect(TITLE_CARD_CSS).toMatch(/\.c13-title-freeplay \{[^}]*min-height: 44px/);
  });

  it('opens free play once per show and never also fires Start', () => {
    const { card, starts, frees } = makeWithFreePlay();
    card.show();
    const link = card.freePlay as unknown as FakeElement;
    link.fire('click');
    link.fire('click');
    (card.button as unknown as FakeElement).fire('click');
    expect(frees).toHaveLength(1);
    expect(starts).toHaveLength(0);
  });

  it('is left out when no handler is given', () => {
    const { card } = makeCard();
    expect(card.freePlay).toBeNull();
  });
});

describe('Complete_Card', () => {
  it('shows "Level complete", the Next room button and the solved note', () => {
    const { card, root, button } = makeActionCard('complete');
    card.setBody('The porter has arrived.');
    const texts = root.descendants().map((d) => d.textContent);
    expect(texts).toContain('Level complete');
    expect(texts).toContain('The porter has arrived.');
    expect(button.textContent).toBe('Next room');
  });

  it('is an inline region, never a dialog', () => {
    const { root } = makeActionCard('complete');
    expect(root.getAttribute('role')).toBe('region');
    expect(root.getAttribute('aria-label')).toBe(COMPLETE_CARD.regionLabel);
    for (const el of [root, ...root.descendants()]) expect(el.getAttribute('role')).not.toBe('dialog');
  });

  it('is hidden until shown; show focuses Next room and makes the Ledger inert; hide releases it', () => {
    const { card, root, button, ledger } = makeActionCard('complete');
    expect(root.hidden).toBe(true);
    card.show(false);
    expect(root.hidden).toBe(false);
    expect(button.focused).toBe(1);
    expect(ledger.inert).toBe(true);
    card.hide();
    expect(root.hidden).toBe(true);
    expect(ledger.inert).toBe(false);
  });

  it('slides in over 0.4 s, and not at all under reduced motion', () => {
    const { card, root } = makeActionCard('complete');
    expect(CARD_SLIDE_SECONDS).toBe(0.4);
    expect(ACTION_CARD_CSS).toContain('animation: c13-card-slide 0.4s');
    card.show(false);
    expect(root.className).toContain('c13-slide');
    card.hide();
    card.show(true);
    expect(root.className).not.toContain('c13-slide');
  });

  it('Next room works by click, Enter and Space, and fires once per show', () => {
    const { card, button, actions } = makeActionCard('complete');
    card.show(true);
    button.fire('click');
    expect(actions).toHaveLength(1);
    card.show(true);
    let prevented = 0;
    button.fire('keydown', { key: 'Enter', preventDefault: () => (prevented += 1) });
    button.fire('click');
    expect(prevented).toBe(1);
    expect(actions).toHaveLength(2);
    card.show(true);
    button.fire('keydown', { key: ' ', preventDefault: () => {} });
    expect(actions).toHaveLength(3);
  });

  it('ignores other keys', () => {
    const { card, button, actions } = makeActionCard('complete');
    card.show(true);
    button.fire('keydown', { key: 'a', preventDefault: () => {} });
    expect(actions).toHaveLength(0);
  });

  it('uses a button of at least 44 by 44 px and text of at least 16 px', () => {
    const m = /button \{ min-width: (\d+)px; min-height: (\d+)px/.exec(ACTION_CARD_CSS)!;
    expect(Number(m[1])).toBeGreaterThanOrEqual(44);
    expect(Number(m[2])).toBeGreaterThanOrEqual(44);
    expect(CARD_MIN_FONT_PX).toBeGreaterThanOrEqual(16);
    const sizes = [...ACTION_CARD_CSS.matchAll(/font: (?:\d+ )?(\d+)px/g)].map((x) => Number(x[1]));
    for (const px of sizes) expect(px).toBeGreaterThanOrEqual(16);
  });
});

describe('End_Card', () => {
  it('shows "Cell 13 is open. You built the hotel." and one main button, "Play again", with no sandbox button', () => {
    const { root, button } = makeActionCard('end');
    const texts = root.descendants().map((d) => d.textContent);
    expect(texts).toContain('Cell 13 is open. You built the hotel.');
    expect(END_CARD.title).toBe('Cell 13 is open. You built the hotel.');
    expect(button.textContent).toBe('Play again');
    expect(root.descendants().filter((d) => d.tag === 'button')).toHaveLength(1);
    expect(texts.some((t) => /sandbox/i.test(t ?? ''))).toBe(false);
    expect(root.getAttribute('role')).toBe('region');
    for (const el of [root, ...root.descendants()]) {
      expect(el.getAttribute('role')).not.toBe('dialog');
      expect(el.getAttribute('aria-modal')).toBeNull();
    }
  });

  it('focuses its button, makes the Ledger inert and fires the Play again handler', () => {
    const { card, button, ledger, actions } = makeActionCard('end');
    card.show(false);
    expect(button.focused).toBe(1);
    expect(ledger.inert).toBe(true);
    button.fire('click');
    expect(actions).toHaveLength(1);
  });

  it('dispose removes the card and releases the Ledger', () => {
    const { card, root, ledger } = makeActionCard('end');
    card.show(true);
    card.dispose();
    expect(root.removed).toBe(true);
    expect(ledger.inert).toBe(false);
  });
});
