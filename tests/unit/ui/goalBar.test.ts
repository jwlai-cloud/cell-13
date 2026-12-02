import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createGoalBar,
  goalBarTitle,
  GOAL_BAR_CSS,
  TICK_DONE,
  TICK_SECONDS,
  TICK_TODO,
} from '../../../src/ui/ledger/goalBar';
import type { GoalList } from '../../../src/level/goals';

// A tiny fake DOM element (the vitest environment is node).
class FakeElement {
  className = '';
  textContent = '';
  children: FakeElement[] = [];
  private attrs = new Map<string, string>();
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
  replaceChildren(...nodes: FakeElement[]): void {
    this.children = [...nodes];
  }
}

beforeEach(() => {
  vi.stubGlobal('document', { createElement: () => new FakeElement() });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function goals(done: boolean[], levelNumber: number | null = 2, levelName = 'The Corridor'): GoalList {
  const items = done.map((d, i) => ({ id: `goal-${i}`, text: `Goal ${i}`, done: d }));
  return { levelNumber, levelCount: 3, levelName, items, allDone: items.length > 0 && items.every((i) => i.done) };
}

function make() {
  const announced: string[] = [];
  const bar = createGoalBar({ announce: (t) => void announced.push(t) });
  const el = bar.element as unknown as FakeElement;
  const title = el.children[0]!;
  const rows = () => el.children[1]!.children;
  return { bar, announced, title, rows };
}

describe('goalBarTitle (Requirements 3.1, 3.9)', () => {
  it('reads "Level N of M — Name"', () => {
    expect(goalBarTitle(goals([false]))).toBe('Level 2 of 3 \u2014 The Corridor');
  });
  it('reads "Free play" when the Level has no number', () => {
    expect(goalBarTitle(goals([], null, 'Sandbox'))).toBe('Free play');
  });
});

describe('goal bar (Requirements 3.2, 3.5, 3.6, 3.7)', () => {
  it('shows the title and one row per goal with a tick glyph', () => {
    const { bar, title, rows } = make();
    bar.render(goals([true, false]), false);
    expect(title.textContent).toBe('Level 2 of 3 \u2014 The Corridor');
    expect(rows()).toHaveLength(2);
    expect(rows()[0]!.children[0]!.textContent).toBe(TICK_DONE);
    expect(rows()[1]!.children[0]!.textContent).toBe(TICK_TODO);
    expect(rows()[0]!.children[1]!.textContent).toBe('Goal 0');
  });

  it('shows no goal rows in free play', () => {
    const { bar, title, rows } = make();
    bar.render(goals([], null, 'Sandbox'), false);
    expect(title.textContent).toBe('Free play');
    expect(rows()).toHaveLength(0);
  });

  it('animates and announces a newly done row', () => {
    const { bar, announced, rows } = make();
    bar.render(goals([false, false]), false);
    bar.render(goals([false, true]), false);
    expect(rows()[1]!.className).toContain('c13-tick-anim');
    expect(rows()[0]!.className).not.toContain('c13-tick-anim');
    expect(announced).toEqual(['Goal 1, done']);
  });

  it('keeps the animation under 0.5 s', () => {
    expect(TICK_SECONDS).toBeLessThanOrEqual(0.5);
    expect(GOAL_BAR_CSS).toContain(`${TICK_SECONDS}s`);
  });

  it('ticks without animation under reduced motion but still announces', () => {
    const { bar, announced, rows } = make();
    bar.render(goals([false]), true);
    bar.render(goals([true]), true);
    expect(rows()[0]!.className).not.toContain('c13-tick-anim');
    expect(rows()[0]!.children[0]!.textContent).toBe(TICK_DONE);
    expect(announced).toEqual(['Goal 0, done']);
  });

  it('unticks without animation and without announcing', () => {
    const { bar, announced, rows } = make();
    bar.render(goals([false]), false);
    bar.render(goals([true]), false);
    announced.length = 0;
    bar.render(goals([false]), false);
    expect(rows()[0]!.children[0]!.textContent).toBe(TICK_TODO);
    expect(rows()[0]!.className).not.toContain('c13-tick-anim');
    expect(announced).toEqual([]);
  });

  it('does not animate or announce goals already done when a Level starts', () => {
    const { bar, announced, rows } = make();
    bar.render(goals([false], 1, 'Lights On'), false);
    bar.render(goals([true, false], 2), false);
    expect(rows()[0]!.className).not.toContain('c13-tick-anim');
    expect(announced).toEqual([]);
  });

  it('does not re-announce a row that stays done', () => {
    const { bar, announced } = make();
    bar.render(goals([false]), false);
    bar.render(goals([true]), false);
    bar.render(goals([true]), false);
    expect(announced).toEqual(['Goal 0, done']);
  });
});

describe('goal bar size (Requirement 3.8)', () => {
  it('is at least 44 px tall with 16 px text', () => {
    expect(GOAL_BAR_CSS).toContain('min-height: 44px');
    expect(GOAL_BAR_CSS).toContain('400 16px');
  });
});
