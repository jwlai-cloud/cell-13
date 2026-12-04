import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MENU_CONFIRM_CARD, TITLE_CARD } from '../../../../src/auditor/uiCopy';
import { CONFIRM_CARD_CSS, createConfirmCard } from '../../../../src/ui/cards/confirmCard';
import { createTitleCard } from '../../../../src/ui/cards/titleCard';
import ledgerSource from '../../../../src/ui/ledger/Ledger.ts?raw';
import mainSource from '../../../../src/main.ts?raw';

// A tiny fake DOM element (the vitest environment is node). It records focus, inert and key handlers.
class FakeElement {
  className = '';
  textContent: string | null = '';
  type = '';
  id = '';
  hidden = false;
  disabled = false;
  inert = false;
  focused = 0;
  scrollTop = 0;
  scrollLeft = 0;
  tag: string;
  children: FakeElement[] = [];
  parentElement: FakeElement | null = null;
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
    for (const n of nodes) this.appendChild(n);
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
  focus(): void {
    this.focused += 1;
    lastFocused = this;
  }
  remove(): void {}
  descendants(): FakeElement[] {
    return this.children.flatMap((c) => [c, ...c.descendants()]);
  }
}

let lastFocused: FakeElement | null = null;
/** The fake document: the card listens for keys here while it is open. */
let doc: FakeElement & { body: FakeElement; keyListeners(): number };

beforeEach(() => {
  lastFocused = null;
  const listeners = new Set<(e: never) => void>();
  doc = Object.assign(new FakeElement('document'), {
    body: new FakeElement('body'),
    keyListeners: () => listeners.size,
    createElement: (tag: string) => new FakeElement(tag),
    createElementNS: (_ns: string, tag: string) => new FakeElement(tag),
    head: new FakeElement('head'),
  });
  doc.addEventListener = (type: string, fn: (e: never) => void) => {
    if (type === 'keydown') listeners.add(fn);
  };
  (doc as unknown as { removeEventListener(type: string, fn: (e: never) => void): void }).removeEventListener = (type, fn) => {
    if (type === 'keydown') listeners.delete(fn);
  };
  doc.fire = (type: string, event: object = {}) => {
    if (type === 'keydown') for (const fn of [...listeners]) fn(event as never);
  };
  vi.stubGlobal('document', doc);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

/** A keydown as the card sees it: the key, the focused target and the default/propagation flags. */
function key(k: string, target: FakeElement, shiftKey = false) {
  const e = { key: k, target, shiftKey, prevented: false, stopped: false, preventDefault() { e.prevented = true; }, stopPropagation() { e.stopped = true; } };
  return e;
}

function makeConfirm() {
  const parent = new FakeElement('div');
  const ledger = new FakeElement('section');
  const menuButton = new FakeElement('button');
  const leaves: number[] = [];
  const card = createConfirmCard(parent as unknown as HTMLElement, MENU_CONFIRM_CARD, () => leaves.push(1), {
    inertTarget: ledger as unknown as HTMLElement,
    returnFocus: () => menuButton as unknown as HTMLElement,
  });
  return {
    card,
    ledger,
    menuButton,
    leaves,
    root: card.element as unknown as FakeElement,
    stay: card.stayButton as unknown as FakeElement,
    leave: card.leaveButton as unknown as FakeElement,
  };
}

describe('Menu confirm card (handover 19)', () => {
  it('reads the confirm line with Stay and Main menu, hidden until opened, never a dialog', () => {
    const { root, stay, leave } = makeConfirm();
    expect(root.hidden).toBe(true);
    expect(root.descendants().map((d) => d.textContent)).toContain('Leave this room and go back to the main menu?');
    expect(stay.textContent).toBe('Stay');
    expect(leave.textContent).toBe('Main menu');
    expect(root.getAttribute('role')).toBe('region');
    expect(root.getAttribute('aria-label')).toBe(MENU_CONFIRM_CARD.regionLabel);
    for (const el of [root, ...root.descendants()]) {
      expect(el.getAttribute('role')).not.toBe('dialog');
      expect(el.getAttribute('aria-modal')).toBeNull();
    }
    expect(CONFIRM_CARD_CSS).toContain('.c13-confirmcard');
    expect(CONFIRM_CARD_CSS).not.toMatch(/url\(/);
  });

  it('opening shows it, makes the Ledger inert and focuses Stay', () => {
    const { card, root, ledger, stay } = makeConfirm();
    card.open();
    expect(card.isOpen).toBe(true);
    expect(root.hidden).toBe(false);
    expect(ledger.inert).toBe(true);
    expect(lastFocused).toBe(stay);
  });

  it('Stay closes it, changes nothing and returns focus to the Menu button', () => {
    const { card, root, ledger, stay, menuButton, leaves } = makeConfirm();
    card.open();
    stay.fire('click');
    expect(card.isOpen).toBe(false);
    expect(root.hidden).toBe(true);
    expect(ledger.inert).toBe(false);
    expect(leaves).toEqual([]);
    expect(lastFocused).toBe(menuButton);
  });

  it('Escape closes it, changes nothing and returns focus to the Menu button', () => {
    const { card, root, ledger, stay, menuButton, leaves } = makeConfirm();
    card.open();
    const e = key('Escape', stay);
    doc.fire('keydown', e);
    expect(e.prevented).toBe(true);
    expect(e.stopped).toBe(true);
    expect(root.hidden).toBe(true);
    expect(ledger.inert).toBe(false);
    expect(leaves).toEqual([]);
    expect(lastFocused).toBe(menuButton);
  });

  it('Escape closes it when focus has moved to body (handover 21)', () => {
    const { card, root, ledger, menuButton, leaves } = makeConfirm();
    card.open();
    const e = key('Escape', doc.body);
    doc.fire('keydown', e);
    expect(e.prevented).toBe(true);
    expect(card.isOpen).toBe(false);
    expect(root.hidden).toBe(true);
    expect(ledger.inert).toBe(false);
    expect(leaves).toEqual([]);
    expect(lastFocused).toBe(menuButton);
  });

  it('Tab from body goes back into the card (handover 21)', () => {
    const { card, stay } = makeConfirm();
    card.open();
    lastFocused = null;
    const tab = key('Tab', doc.body);
    doc.fire('keydown', tab);
    expect(tab.prevented).toBe(true);
    expect(lastFocused).toBe(stay);
  });

  it('listens on the document only while open (handover 21)', () => {
    const { card, leave } = makeConfirm();
    expect(doc.keyListeners()).toBe(0);
    card.open();
    card.open();
    expect(doc.keyListeners()).toBe(1);
    card.close();
    expect(doc.keyListeners()).toBe(0);
    card.open();
    leave.fire('click');
    expect(doc.keyListeners()).toBe(0);
    card.open();
    card.dispose();
    expect(doc.keyListeners()).toBe(0);
  });

  it('Main menu closes it, releases the Ledger and leaves once', () => {
    const { card, root, ledger, leave, leaves, menuButton } = makeConfirm();
    card.open();
    leave.fire('click');
    leave.fire('click');
    expect(leaves).toEqual([1]);
    expect(root.hidden).toBe(true);
    expect(ledger.inert).toBe(false);
    expect(menuButton.focused).toBe(0);
    // It opens again for the next visit.
    card.open();
    leave.fire('click');
    expect(leaves).toEqual([1, 1]);
  });

  it('traps focus: Tab and Shift+Tab move between Stay and Main menu only', () => {
    const { card, stay, leave } = makeConfirm();
    card.open();
    const tab = key('Tab', stay);
    doc.fire('keydown', tab);
    expect(tab.prevented).toBe(true);
    expect(lastFocused).toBe(leave);
    doc.fire('keydown', key('Tab', leave));
    expect(lastFocused).toBe(stay);
    doc.fire('keydown', key('Tab', stay, true));
    expect(lastFocused).toBe(leave);
    doc.fire('keydown', key('Tab', leave, true));
    expect(lastFocused).toBe(stay);
  });

  it('Stay and Escape do nothing while the card is closed', () => {
    const { card, stay, menuButton } = makeConfirm();
    stay.fire('click');
    doc.fire('keydown', key('Escape', stay));
    card.close();
    expect(menuButton.focused).toBe(0);
  });
});

function makeTitle() {
  const parent = new FakeElement('div');
  const ledger = new FakeElement('section');
  const calls: string[] = [];
  const card = createTitleCard(
    parent as unknown as HTMLElement,
    TITLE_CARD,
    { onStart: () => calls.push('start'), onFreePlay: () => calls.push('free'), onStartOver: () => calls.push('over') },
    ledger as unknown as HTMLElement,
  );
  return {
    card,
    calls,
    button: card.button as unknown as FakeElement,
    startOver: card.startOver as unknown as FakeElement,
    freePlay: card.freePlay as unknown as FakeElement,
  };
}

describe('Title_Card with and without saved progress (handover 19)', () => {
  it('with no saved progress it is unchanged: Start and the Free play link, no Start over', () => {
    const { card, button, startOver, freePlay } = makeTitle();
    card.setProgress(null);
    expect(button.textContent).toBe('Start');
    expect(card.continueLevel).toBeNull();
    expect(startOver.hidden).toBe(true);
    expect(freePlay.hidden).toBe(false);
    card.setProgress(1);
    expect(button.textContent).toBe('Start');
    expect(startOver.hidden).toBe(true);
  });

  it('with progress past Level 1 the main button is Continue (Level N) and Start over shows', () => {
    const { card, button, startOver, freePlay, calls } = makeTitle();
    card.setProgress(4);
    expect(button.textContent).toBe('Continue (Level 4)');
    expect(card.continueLevel).toBe(4);
    expect(startOver.hidden).toBe(false);
    expect(startOver.textContent).toBe('Start over');
    expect(startOver.className).toBe('c13-title-startover');
    expect(freePlay.hidden).toBe(false);
    card.show();
    button.fire('click');
    expect(calls).toEqual(['start']);
  });

  it('Start over fires its own handler once per show, never with Start', () => {
    const { card, button, startOver, calls } = makeTitle();
    card.setProgress(3);
    card.show();
    startOver.fire('click');
    button.fire('click');
    startOver.fire('click');
    expect(calls).toEqual(['over']);
    card.show();
    startOver.fire('click');
    expect(calls).toEqual(['over', 'over']);
  });

  it('Start over waits for the models like Start does', () => {
    const { card, startOver, calls } = makeTitle();
    card.setProgress(2);
    card.setLoading(1, 4);
    expect(startOver.disabled).toBe(true);
    card.show();
    startOver.fire('click');
    expect(calls).toEqual([]);
    card.setLoading(4, 4);
    expect(startOver.disabled).toBe(false);
  });

  it('going back to plain progress hides Start over again', () => {
    const { card, button, startOver } = makeTitle();
    card.setProgress(5);
    card.setProgress(null);
    expect(button.textContent).toBe('Start');
    expect(startOver.hidden).toBe(true);
  });
});

describe('Menu button and wiring (handover 19)', () => {
  it('sits in the icon row next to Restart with the label Menu and the name Back to main menu', () => {
    expect(ledgerSource).toContain("menuButton.setAttribute('aria-label', BUTTON_LABELS.menuName);");
    expect(ledgerSource).toContain('menuButton.textContent = BUTTON_LABELS.menu;');
    expect(ledgerSource).toContain('footer.append(hintButton, restartButton, menuButton);');
  });

  it('an inert Ledger ignores room clicks and drags from the Hotel', () => {
    expect(ledgerSource).toMatch(/slotClicked\(cell\) \{[\s\S]*?if \(root\.inert\) return;/);
    expect(ledgerSource).toMatch(/slotDragged\(from, to\) \{\s*if \(root\.inert\) return;/);
  });

  it('main.ts opens the confirm card from Menu, returns focus to Menu and saves progress outside debug', () => {
    expect(mainSource).toContain('onMenu: () => menuConfirm.open(),');
    expect(mainSource).toContain('returnFocus: () => ledgerView.menuButton,');
    expect(mainSource).toContain('hasDebugParams(window.location.search) ? null : openStorage(window)');
    expect(mainSource).toContain('onProgress: (p) => saveProgress(storage, p),');
  });
});
