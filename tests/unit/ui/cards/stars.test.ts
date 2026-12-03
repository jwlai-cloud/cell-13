import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { missingStarReasons, renderStars, renderStarTotal } from '../../../../src/ui/cards/stars';
import { COMPLETE_CARD, STAR_COPY } from '../../../../src/auditor/uiCopy';
import { createCompleteCard } from '../../../../src/ui/cards/completeCard';
import type { StarResult } from '../../../../src/guide/stars';
import { FakeEl, fakeDocument } from '../fakeDom';

beforeEach(() => vi.stubGlobal('document', fakeDocument()));
afterEach(() => vi.unstubAllGlobals());

const two: StarResult = { stars: 2, solved: true, noHint: false, fast: true, seconds: 21 };
const one: StarResult = { stars: 1, solved: true, noHint: false, fast: false, seconds: 75 };
const three: StarResult = { stars: 3, solved: true, noHint: true, fast: true, seconds: 9 };

describe('Stars on the cards', () => {
  it('renderStarTotal draws only the total line, "n of 24 stars", for the End_Card', () => {
    const block = renderStarTotal({ stars: 17, max: 24 }, STAR_COPY) as unknown as FakeEl;
    expect(block.descendants().filter((d) => d.tag === 'svg')).toHaveLength(0);
    expect(block.descendants().map((d) => d.textContent)).toContain('17 of 24 stars');
  });

  it('draws three star shapes, filled or hollow, with "n of 3 stars"', () => {
    const block = renderStars(two, STAR_COPY, { reducedMotion: false }) as unknown as FakeEl;
    const svgs = block.descendants().filter((d) => d.tag === 'svg');
    expect(svgs.map((s) => s.getAttribute('class'))).toEqual(['c13-star-filled', 'c13-star-filled', 'c13-star-hollow']);
    expect(block.descendants().map((d) => d.textContent)).toContain('2 of 3 stars');
    const row = block.descendants().find((d) => d.getAttribute('role') === 'img');
    expect(row?.getAttribute('aria-label')).toBe('Stars: 2 of 3 stars');
  });

  it('names each missing Star in plain words', () => {
    expect(missingStarReasons(three, STAR_COPY)).toEqual([]);
    expect(missingStarReasons(two, STAR_COPY)).toEqual(['You used a hint.']);
    expect(missingStarReasons(one, STAR_COPY)).toEqual(['You used a hint.', 'Took 75 s. Try under a minute.']);
    const texts = (renderStars(one, STAR_COPY, { reducedMotion: false }) as unknown as FakeEl).descendants().map((d) => d.textContent);
    expect(texts).toContain('Took 75 s. Try under a minute.');
  });

  it('the End_Card block adds the total', () => {
    const block = renderStars(three, STAR_COPY, { reducedMotion: false, total: { stars: 11, max: 15 } }) as unknown as FakeEl;
    expect(block.descendants().map((d) => d.textContent)).toContain('11 of 15 stars');
  });

  it('pops in only without reduced motion', () => {
    expect((renderStars(three, STAR_COPY, { reducedMotion: false }) as unknown as FakeEl).className).toContain('c13-pop');
    expect((renderStars(three, STAR_COPY, { reducedMotion: true }) as unknown as FakeEl).className).not.toContain('c13-pop');
  });

  it('the Complete_Card puts the Stars between its heading and notes.solved, and clears them', () => {
    const parent = new FakeEl('div');
    const card = createCompleteCard(parent as unknown as HTMLElement, COMPLETE_CARD, () => {});
    const root = card.element as unknown as FakeEl;
    card.setBody('Nobody tipped him.');
    card.setExtra(renderStars(two, STAR_COPY, { reducedMotion: true }));
    const order = root.children.map((c) => c.tag);
    expect(order).toEqual(['h2', 'div', 'p', 'button']);
    const extra = root.children[1]!;
    expect(extra.descendants().map((d) => d.textContent)).toContain('2 of 3 stars');
    expect(root.children[2]!.textContent).toBe('Nobody tipped him.');
    card.setExtra(null);
    expect(extra.children).toHaveLength(0);
  });
});
