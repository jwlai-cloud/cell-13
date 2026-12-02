import { describe, expect, it } from 'vitest';
import {
  LARGE_SURFACE_COLORS,
  PALETTE,
  cssHex,
  relativeLuminance,
} from '../../../../src/ui/hotel/palette';

describe('Hotel palette (Charm 9.1, 9.2, 9.3)', () => {
  it('matches the design Palette table', () => {
    expect(PALETTE.skyTop).toBe(0x3b1e7a);
    expect(PALETTE.skyBottom).toBe(0x2b3a9c);
    expect(PALETTE.moonCream).toBe(0xfff3c4);
    expect(PALETTE.wallPlum).toBe(0x8a4a9e);
    expect(PALETTE.wallTeal).toBe(0x2fb5a8);
    expect(PALETTE.trimGold).toBe(0xf2c14e);
    expect(PALETTE.litOrange).toBe(0xff9f43);
    expect(PALETTE.litPink).toBe(0xff7eb6);
    expect(PALETTE.unlitDusk).toBe(0x5b5aa6);
    expect(PALETTE.ghostMint).toBe(0xe6fff5);
    expect(PALETTE.ghostCyan).toBe(0x5ff0ff);
    expect(PALETTE.candyPink).toBe(0xff5fa2);
    expect(PALETTE.lime).toBe(0xb6f24a);
    expect(PALETTE.outline).toBe(0x3b1d5a);
    expect(PALETTE.paper).toBe(0xf6ecd2);
    expect(PALETTE.inkRed).toBe(0x8c1c13);
  });

  it('no longer holds midnight blue, loop magenta or oxblood', () => {
    const keys = Object.keys(PALETTE);
    for (const old of ['midnightBlue', 'loopMagenta', 'oxbloodRed', 'brass', 'warmAmber']) {
      expect(keys).not.toContain(old);
    }
  });

  it('keeps every large-surface colour at relative luminance 0.03 or more', () => {
    expect(LARGE_SURFACE_COLORS.length).toBeGreaterThanOrEqual(5);
    for (const color of LARGE_SURFACE_COLORS) {
      expect(relativeLuminance(color), cssHex(color)).toBeGreaterThanOrEqual(0.03);
    }
  });

  it('computes luminance at the extremes and formats hex', () => {
    expect(relativeLuminance(0x000000)).toBe(0);
    expect(relativeLuminance(0xffffff)).toBeCloseTo(1, 6);
    expect(cssHex(0x00ff0a)).toBe('#00ff0a');
  });
});
