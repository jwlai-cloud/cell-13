// Mansion task 6: every text colour the reception desk draws is readable on its background.
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../../../../src/ui/hotel/palette';
import { LEDGER_CONTRAST_PAIRS, LEDGER_THEME } from '../../../../src/ui/ledger/theme';

const hex = (css: string): number => Number.parseInt(css.slice(1), 16);

describe('Ledger theme (Requirements 12.1, 20.2)', () => {
  it('uses the design colours for velvet, parchment, ink, gold and the cell tints', () => {
    expect(LEDGER_THEME.velvetBg).toBe('#4a0e1a');
    expect(LEDGER_THEME.velvetFold).toBe('#6a1626');
    expect(LEDGER_THEME.parchment).toBe('#f2e4c0');
    expect(LEDGER_THEME.parchmentEdge).toBe('#c9ab72');
    expect(LEDGER_THEME.ink).toBe('#2a1a10');
    expect(LEDGER_THEME.inkRed).toBe('#8c1c13');
    expect(LEDGER_THEME.gold).toBe('#e8c26a');
    expect(LEDGER_THEME.cyanCell).toBe('#d6f8fb');
    expect(LEDGER_THEME.enterGreen).toBe('#237a34');
  });

  it('lists every pair with colours from the theme', () => {
    expect(LEDGER_CONTRAST_PAIRS.length).toBeGreaterThanOrEqual(10);
    for (const pair of LEDGER_CONTRAST_PAIRS) {
      expect(LEDGER_THEME[pair.text]).toMatch(/^#[0-9a-f]{6}$/);
      expect(LEDGER_THEME[pair.on]).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it.each(LEDGER_CONTRAST_PAIRS.map((p) => [p.text, p.on, p.use] as const))(
    '%s on %s (%s) is at least 4.5:1',
    (text, on) => {
      expect(contrastRatio(hex(LEDGER_THEME[text]), hex(LEDGER_THEME[on]))).toBeGreaterThanOrEqual(4.5);
    },
  );
});
