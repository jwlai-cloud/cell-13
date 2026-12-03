import { describe, expect, it } from 'vitest';
import {
  LARGE_SURFACE_COLORS,
  PALETTE,
  contrastRatio,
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
    // `brass` came back on purpose in Mansion task 2 (the Mansion trim); the Spec 1 colours stay out.
    for (const old of ['midnightBlue', 'loopMagenta', 'oxbloodRed', 'warmAmber']) {
      expect(keys).not.toContain(old);
    }
  });

  it('has the Mansion shell entries from the Mansion design (wine, slate, woodDark, brass, amber)', () => {
    expect(PALETTE.wine).toBe(0x6e1a2c);
    expect(PALETTE.slate).toBe(0x2e3444);
    expect(PALETTE.woodDark).toBe(0x5c3a24);
    expect(PALETTE.brass).toBe(0xc9a24b);
    expect(PALETTE.amber).toBe(0xffb347);
    // The walls and the roof cover large areas, so they keep the luminance floor.
    for (const c of [PALETTE.wine, PALETTE.slate, PALETTE.woodDark]) {
      expect(relativeLuminance(c), cssHex(c)).toBeGreaterThanOrEqual(0.03);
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

  it('has the haunted entries from the design table', () => {
    expect(PALETTE.hauntSkyTop).toBe(0x24060f);
    expect(PALETTE.hauntSkyBottom).toBe(0x5a1020);
    expect(PALETTE.shadowFigure).toBe(0x12040a);
    expect(PALETTE.shadowEyes).toBe(0xffffff);
    expect(PALETTE.redEyes).toBe(0xff3b30);
    expect(PALETTE.hauntInk).toBe(0xc4161c);
    expect(PALETTE.brassPlate).toBe(0xc9a24b);
  });

  it('only the Haunt sky and the Shadow figure fall below the luminance floor', () => {
    const below = Object.entries(PALETTE)
      .filter(([, c]) => relativeLuminance(c) < 0.03)
      .map(([k]) => k)
      .sort();
    // Outline is a thin line colour and never a large surface (Charm 9.1).
    expect(below.filter((k) => k !== 'outline')).toEqual(['hauntSkyBottom', 'hauntSkyTop', 'shadowFigure']);
  });

  it('keeps the Room, ghost and Red_Eyes colours at luminance 0.03 or more', () => {
    for (const c of [PALETTE.redEyes, PALETTE.ghostMint, PALETTE.ghostCyan, PALETTE.wallPlum, PALETTE.wallTeal, PALETTE.unlitDusk]) {
      expect(relativeLuminance(c), cssHex(c)).toBeGreaterThanOrEqual(0.03);
    }
  });

  it('gives the haunt ink a contrast of at least 4.5 on the paper', () => {
    expect(contrastRatio(PALETTE.hauntInk, PALETTE.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(0, 0xffffff)).toBeCloseTo(21, 6);
  });
});
