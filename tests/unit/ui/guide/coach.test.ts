import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COACH_CSS, COACH_DIM_OPACITY, createCoach, type CoachRect } from '../../../../src/ui/guide/coach';
import { SKIP_TUTORIAL_LABEL } from '../../../../src/auditor/uiCopy';
import { FakeEl, fakeDocument } from '../fakeDom';

beforeEach(() => vi.stubGlobal('document', fakeDocument()));
afterEach(() => vi.unstubAllGlobals());

function make(rects: CoachRect[]) {
  const parent = new FakeEl('div');
  const skips: number[] = [];
  const coach = createCoach(parent as unknown as HTMLElement, {
    skipLabel: SKIP_TUTORIAL_LABEL,
    onSkip: () => skips.push(1),
    getRects: () => rects,
  });
  const root = coach.element as unknown as FakeEl;
  return { coach, root, skips, parent };
}

describe('Coach_Mark overlay', () => {
  it('dims the frame with black at 45% (at most 55% brightness)', () => {
    const { root } = make([]);
    const dim = root.descendants().find((d) => d.getAttribute('class') === 'c13-coach-dim');
    expect(COACH_DIM_OPACITY).toBe(0.45);
    expect(dim?.getAttribute('opacity')).toBe('0.45');
    expect(dim?.getAttribute('fill')).toBe('black');
    expect(dim?.getAttribute('mask')).toMatch(/^url\(#c13-coach-mask-\d+\)$/);
  });

  it('cuts one hole and draws one ring per target, and points the hand at the first', () => {
    const rects = [
      { x: 500, y: 300, width: 100, height: 80 },
      { x: 40, y: 200, width: 60, height: 60 },
    ];
    const { coach, root } = make(rects);
    coach.setActive(true, false);
    coach.tick();
    const mask = root.descendants().find((d) => d.tag === 'mask')!;
    const holes = mask.descendants().filter((d) => d.tag === 'rect' && d.getAttribute('fill') === 'black');
    expect(holes).toHaveLength(2);
    const rings = root.descendants().filter((d) => d.getAttribute('class') === 'c13-coach-ring');
    expect(rings).toHaveLength(2);
    const hand = root.descendants().find((d) => d.getAttribute('class') === 'c13-coach-hand');
    expect(hand).toBeDefined();
    const handGroup = root.descendants().find((d) => d.children.includes(hand!))!;
    expect(handGroup.getAttribute('transform')).toBe('translate(575, 360)');
  });

  it('the overlay takes no clicks; the Skip_Link is a real button that ends the Tutorial', () => {
    const { root, skips } = make([]);
    expect(COACH_CSS).toMatch(/\.c13-coach \{[^}]*pointer-events: none/);
    expect(COACH_CSS).toMatch(/\.c13-coach \.c13-skip \{[^}]*pointer-events: auto/);
    const skip = root.descendants().find((d) => d.tag === 'button')!;
    expect(skip.type).toBe('button');
    expect(skip.textContent).toBe('Skip tutorial');
    skip.fire('click');
    expect(skips).toEqual([1]);
  });

  it('has no dialog role and no modal flag', () => {
    const { root } = make([]);
    for (const el of [root, ...root.descendants()]) {
      expect(el.getAttribute('role')).not.toBe('dialog');
      expect(el.getAttribute('aria-modal')).toBeNull();
    }
  });

  it('shows only while active and holds the hand and ring still under reduced motion', () => {
    const { coach, root } = make([]);
    expect(root.hidden).toBe(true);
    coach.setActive(true, true);
    expect(root.hidden).toBe(false);
    expect(root.className).toContain('c13-still');
    expect(COACH_CSS).toMatch(/\.c13-coach\.c13-still \.c13-coach-ring, \.c13-coach\.c13-still \.c13-coach-hand \{ animation: none; \}/);
    coach.setActive(false, false);
    expect(root.hidden).toBe(true);
  });

  it('converts page pixels to frame pixels when the frame is scaled', () => {
    const { coach, root } = make([{ x: 150, y: 100, width: 50, height: 50 }]);
    root.rect = { left: 50, top: 0, width: 640, height: 360 }; // scale 0.5
    coach.setActive(true, false);
    coach.tick();
    const ring = root.descendants().find((d) => d.getAttribute('class') === 'c13-coach-ring')!;
    expect(Number(ring.getAttribute('x'))).toBe(200 - 8);
    expect(Number(ring.getAttribute('width'))).toBe(100 + 16);
  });
});
