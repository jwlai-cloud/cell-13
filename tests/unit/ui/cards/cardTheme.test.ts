// Mansion task 9: the Title_Card, Complete_Card and End_Card are Parchment in a Gold_Frame and every
// text pair they draw is readable (Requirements 19.3, 19.4).
import { describe, expect, it } from 'vitest';
import { ACTION_CARD_CSS } from '../../../../src/ui/cards/actionCard';
import { CARD_CONTRAST_PAIRS, CARD_THEME, parchmentCardCss } from '../../../../src/ui/cards/cardTheme';
import { TITLE_CARD_CSS } from '../../../../src/ui/cards/titleCard';
import { contrastRatio } from '../../../../src/ui/hotel/palette';
import { LEDGER_THEME } from '../../../../src/ui/ledger/theme';

const hex = (css: string): number => Number.parseInt(css.slice(1), 16);

describe('card theme', () => {
  it('shares the Ledger parchment, ink, gold and velvet colours', () => {
    expect(CARD_THEME.parchment).toBe(LEDGER_THEME.parchment);
    expect(CARD_THEME.ink).toBe(LEDGER_THEME.ink);
    expect(CARD_THEME.gold).toBe(LEDGER_THEME.gold);
    expect(CARD_THEME.velvetBg).toBe(LEDGER_THEME.velvetBg);
    for (const value of Object.values(CARD_THEME)) expect(value).toMatch(/^#[0-9a-f]{6}$/);
  });

  it.each(CARD_CONTRAST_PAIRS.map((p) => [p.text, p.on, p.use] as const))('%s on %s (%s) is at least 4.5:1', (text, on) => {
    expect(contrastRatio(hex(CARD_THEME[text]), hex(CARD_THEME[on]))).toBeGreaterThanOrEqual(4.5);
  });

  it('covers headings, body text, captions and button labels', () => {
    const uses = CARD_CONTRAST_PAIRS.map((p) => `${p.text}/${p.on}`);
    expect(uses).toEqual(expect.arrayContaining(['inkRed/parchment', 'ink/parchment', 'ink/parchmentLight', 'parchment/velvetBg']));
  });

  it('draws the Parchment and Gold_Frame with CSS only, no image file', () => {
    const css = parchmentCardCss('.x');
    expect(css).toMatch(/linear-gradient\(135deg/);
    expect(css).toMatch(/radial-gradient/);
    expect(css).toContain('.x::before');
    expect(css).not.toMatch(/url\(/);
  });

  it('is used by the Title_Card and the action cards (Complete_Card and End_Card)', () => {
    expect(TITLE_CARD_CSS).toContain(parchmentCardCss('.c13-titlecard'));
    expect(ACTION_CARD_CSS).toContain(parchmentCardCss('.c13-actioncard'));
    expect(ACTION_CARD_CSS).not.toMatch(/url\(/);
  });

  it('draws text only in the theme colours', () => {
    for (const css of [TITLE_CARD_CSS, ACTION_CARD_CSS]) {
      const colours = [...css.matchAll(/(?:^|[ ;{])color: (#[0-9a-f]{6})/g)].map((m) => m[1]);
      expect(colours.length).toBeGreaterThan(0);
      for (const c of colours) expect([CARD_THEME.ink, CARD_THEME.inkRed, CARD_THEME.parchment]).toContain(c);
    }
  });
});
