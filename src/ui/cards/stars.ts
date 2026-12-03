// Stars on the Complete_Card and the End_Card (Mansion design N, Requirement 18.4, 18.5): three star
// shapes, filled gold or hollow, the text "n of 3 stars" and one plain line per missing Star. The shapes
// carry the meaning as well as the colour, and the text says it in words. Stars pop in one by one unless
// reduced motion is on.
import type { StarResult } from '../../guide/stars';

export type StarCopy = {
  readonly count: string;
  readonly total: string;
  readonly usedHint: string;
  readonly slow: string;
  readonly groupName: string;
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const STAR_POINTS = '12,1 15,9 23,9 16.5,14 19,22 12,17 5,22 7.5,14 1,9 9,9';

export const STARS_CSS = `
.c13-stars { margin: 10px 0 0; }
.c13-stars .c13-star-row { display: flex; gap: 10px; justify-content: center; }
.c13-stars svg { width: 44px; height: 44px; }
.c13-stars .c13-star-filled polygon { fill: #e8c26a; stroke: #6b4a17; stroke-width: 1.5; }
.c13-stars .c13-star-hollow polygon { fill: none; stroke: #6b4a17; stroke-width: 1.5; stroke-dasharray: 2 1.5; }
.c13-stars.c13-pop svg { animation: c13-star-pop 0.35s cubic-bezier(0.2, 1.6, 0.4, 1) both; }
.c13-stars .c13-star-text { margin: 6px 0 0; font-weight: 700; }
.c13-stars .c13-star-why { margin: 2px 0 0; font-size: 16px; }
@keyframes c13-star-pop { from { transform: scale(0); opacity: 0; } to { transform: scale(1); opacity: 1; } }
`;

const fill = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));

/** The plain-words reasons for each missing Star. */
export function missingStarReasons(result: StarResult, copy: StarCopy): string[] {
  const out: string[] = [];
  if (!result.noHint) out.push(copy.usedHint);
  if (!result.fast) out.push(fill(copy.slow, { seconds: result.seconds }));
  return out;
}

/** A block with the three star shapes, "n of 3 stars", the reasons and (optionally) the total line. */
export function renderStars(
  result: StarResult,
  copy: StarCopy,
  opts: { reducedMotion: boolean; total?: { stars: number; max: number } },
): HTMLElement {
  const block = document.createElement('div');
  block.className = opts.reducedMotion ? 'c13-stars' : 'c13-stars c13-pop';
  const row = document.createElement('div');
  row.className = 'c13-star-row';
  row.setAttribute('role', 'img');
  const countText = fill(copy.count, { n: result.stars });
  row.setAttribute('aria-label', `${copy.groupName}: ${countText}`);
  for (let i = 0; i < 3; i += 1) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', i < result.stars ? 'c13-star-filled' : 'c13-star-hollow');
    svg.style.animationDelay = `${i * 0.25}s`;
    const poly = document.createElementNS(SVG_NS, 'polygon');
    poly.setAttribute('points', STAR_POINTS);
    svg.appendChild(poly);
    row.appendChild(svg);
  }
  const text = document.createElement('p');
  text.className = 'c13-star-text';
  text.textContent = countText;
  block.append(row, text);
  for (const reason of missingStarReasons(result, copy)) {
    const why = document.createElement('p');
    why.className = 'c13-star-why';
    why.textContent = reason;
    block.appendChild(why);
  }
  if (opts.total) block.appendChild(totalLine(opts.total, copy));
  return block;
}

function totalLine(total: { stars: number; max: number }, copy: StarCopy): HTMLElement {
  const line = document.createElement('p');
  line.className = 'c13-star-text c13-star-total';
  line.textContent = fill(copy.total, total);
  return line;
}

/** The End_Card's total on its own ("n of 24 stars"), for a run whose last Level gave no Stars (debug start). */
export function renderStarTotal(total: { stars: number; max: number }, copy: StarCopy): HTMLElement {
  const block = document.createElement('div');
  block.className = 'c13-stars';
  block.appendChild(totalLine(total, copy));
  return block;
}
