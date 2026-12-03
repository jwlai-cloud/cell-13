// Mansion task 9: the Title_Backdrop shows only in the `title` Phase, hides on an image error and is
// decoration only (Requirements 19.2, 19.5).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACKDROP_SCRIM, createTitleBackdrop, TITLE_BACKDROP_CSS } from '../../../../src/ui/cards/titleBackdrop';

class FakeElement {
  className = '';
  textContent: string | null = '';
  hidden = false;
  alt = 'unset';
  src = '';
  decoding = '';
  draggable = true;
  tag: string;
  children: FakeElement[] = [];
  parent: FakeElement | null = null;
  removed = false;
  private attrs = new Map<string, string>();
  private listeners = new Map<string, Array<() => void>>();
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
    for (const n of nodes) n.parent = this;
    this.children.push(...nodes);
  }
  appendChild(node: FakeElement): void {
    this.append(node);
  }
  prepend(node: FakeElement): void {
    node.parent = this;
    this.children.unshift(node);
  }
  addEventListener(type: string, fn: () => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  fire(type: string): void {
    for (const fn of this.listeners.get(type) ?? []) fn();
  }
  remove(): void {
    this.removed = true;
  }
}

beforeEach(() => {
  vi.stubGlobal('document', {
    createElement: (tag: string) => new FakeElement(tag),
    head: new FakeElement('head'),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function make(onFail?: () => void) {
  const parent = new FakeElement('div');
  const coach = new FakeElement('div');
  parent.appendChild(coach);
  const backdrop = createTitleBackdrop(parent as unknown as HTMLElement, '/cell-13/concept-art.jpg', onFail);
  return {
    backdrop,
    parent,
    root: backdrop.element as unknown as FakeElement,
    image: backdrop.image as unknown as FakeElement,
  };
}

describe('Title_Backdrop', () => {
  it('mounts as the first child of the overlay, so cards and the Coach_Mark sit above it', () => {
    const { parent, root } = make();
    expect(parent.children[0]).toBe(root);
    expect(parent.children).toHaveLength(2);
  });

  it('is decoration only: aria-hidden with an empty alt', () => {
    const { root, image } = make();
    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect(image.tag).toBe('img');
    expect(image.alt).toBe('');
    expect(root.getAttribute('role')).toBeNull();
  });

  it('shows only while the Phase is title', () => {
    const { backdrop, root } = make();
    expect(root.hidden).toBe(true);
    backdrop.update('title');
    expect(root.hidden).toBe(false);
    for (const phase of ['playing', 'complete', 'end', 'sandbox']) {
      backdrop.update(phase);
      expect(root.hidden, phase).toBe(true);
    }
  });

  it('requests the image only on the first show', () => {
    const { backdrop, image } = make();
    backdrop.update('playing');
    expect(image.src).toBe('');
    backdrop.update('title');
    expect(image.src).toBe('/cell-13/concept-art.jpg');
  });

  it('hides for good on an image error and calls onFail once', () => {
    const fails: number[] = [];
    const { backdrop, root, image } = make(() => fails.push(1));
    backdrop.update('title');
    image.fire('error');
    image.fire('error');
    expect(root.hidden).toBe(true);
    expect(backdrop.failed).toBe(true);
    expect(fails).toHaveLength(1);
    backdrop.update('title');
    expect(root.hidden).toBe(true);
  });

  it('covers the whole frame with object-fit cover and the navy scrim', () => {
    expect(TITLE_BACKDROP_CSS).toMatch(/\.c13-title-backdrop \{ position: absolute; inset: 0;/);
    expect(TITLE_BACKDROP_CSS).toContain('object-fit: cover');
    expect(BACKDROP_SCRIM).toBe('rgba(15, 29, 56, 0.55)');
    expect(TITLE_BACKDROP_CSS).toContain(BACKDROP_SCRIM);
  });

  it('dispose removes the element', () => {
    const { backdrop, root } = make();
    backdrop.dispose();
    expect(root.removed).toBe(true);
  });
});
