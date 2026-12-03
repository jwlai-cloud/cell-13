// A tiny fake DOM for UI tests in the node environment (the vitest environment has no DOM).
export class FakeEl {
  className = '';
  textContent: string | null = '';
  type = '';
  hidden = false;
  offsetWidth = 1280;
  tag: string;
  children: FakeEl[] = [];
  style: Record<string, string> = {};
  rect = { left: 0, top: 0, width: 1280, height: 720 };
  private attrs = new Map<string, string>();
  private listeners = new Map<string, Array<(e: never) => void>>();
  constructor(tag: string) {
    this.tag = tag;
  }
  classList = {
    toggle: (name: string, on?: boolean) => {
      const set = new Set(this.className.split(' ').filter(Boolean));
      const want = on ?? !set.has(name);
      if (want) set.add(name);
      else set.delete(name);
      this.className = [...set].join(' ');
    },
    contains: (name: string) => this.className.split(' ').includes(name),
  };
  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }
  append(...nodes: FakeEl[]): void {
    this.children.push(...nodes);
  }
  appendChild(node: FakeEl): void {
    this.children.push(node);
  }
  replaceChildren(...nodes: FakeEl[]): void {
    this.children = [...nodes];
  }
  addEventListener(type: string, fn: (e: never) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  fire(type: string, event: object = {}): void {
    for (const fn of this.listeners.get(type) ?? []) fn(event as never);
  }
  getBoundingClientRect() {
    return this.rect;
  }
  remove(): void {}
  descendants(): FakeEl[] {
    return this.children.flatMap((c) => [c, ...c.descendants()]);
  }
}

export function fakeDocument() {
  return {
    createElement: (tag: string) => new FakeEl(tag),
    createElementNS: (_ns: string, tag: string) => new FakeEl(tag),
    head: new FakeEl('head'),
  };
}
