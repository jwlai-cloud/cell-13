import { describe, expect, it } from 'vitest';
import {
  LARGE_SURFACE_COLORS,
  PALETTE,
  SKY_HORIZON_MIN_LUMINANCE,
  SKY_TOP_MIN_LUMINANCE,
  contrastRatio,
  cssHex,
  relativeLuminance,
} from '../../../../src/ui/hotel/palette';

describe('Hotel palette (Mansion 2.1, 2.7, 2.9; Charm 9.1)', () => {
  it('matches the Mansion night Palette table (changed in Mansion task 3: the candy colours are gone)', () => {
    expect(PALETTE.nightTop).toBe(0x0f1d38);
    expect(PALETTE.nightHorizon).toBe(0x1f4e5f);
    expect(PALETTE.cloud).toBe(0x5a6b84);
    expect(PALETTE.moon).toBe(0xe8ecf0);
    expect(PALETTE.castle).toBe(0x1a2840);
    expect(PALETTE.wine).toBe(0x6e1a2c);
    expect(PALETTE.wineLit).toBe(0x8e2a3a);
    expect(PALETTE.velvet).toBe(0x8c1c2e);
    expect(PALETTE.gold).toBe(0xe8c26a);
    expect(PALETTE.amberDeep).toBe(0xe8892b);
    expect(PALETTE.unlitTeal).toBe(0x2f5a6e);
    expect(PALETTE.rimBlue).toBe(0x8fb8ff);
    expect(PALETTE.ghost).toBe(0xf4fbff);
    expect(PALETTE.ghostGlow).toBe(0xbff6ff);
    expect(PALETTE.neonCyan).toBe(0x4ff3ff);
    expect(PALETTE.loopPink).toBe(0xff3fa4);
    expect(PALETTE.fog).toBe(0x8fa3b8);
    expect(PALETTE.paper).toBe(0xf6ecd2);
    expect(PALETTE.inkRed).toBe(0x8c1c13);
  });

  it('no longer holds the candy purple, plum, pink and lime (Mansion 2.1)', () => {
    const keys = Object.keys(PALETTE);
    for (const old of ['skyTop', 'skyBottom', 'moonCream', 'wallPlum', 'wallTeal', 'trimGold', 'litOrange', 'litPink', 'unlitDusk', 'ghostMint', 'ghostCyan', 'candyPink', 'lime']) {
      expect(keys).not.toContain(old);
    }
    expect(Object.values(PALETTE)).not.toContain(0x8a4a9e);
    expect(Object.values(PALETTE)).not.toContain(0xff5fa2);
    expect(Object.values(PALETTE)).not.toContain(0xb6f24a);
  });

  it('keeps the sky above its floors: top at least 0.012, horizon at least 0.06, never black (Mansion 2.7)', () => {
    expect(SKY_TOP_MIN_LUMINANCE).toBe(0.012);
    expect(SKY_HORIZON_MIN_LUMINANCE).toBe(0.06);
    expect(relativeLuminance(PALETTE.nightTop)).toBeGreaterThanOrEqual(SKY_TOP_MIN_LUMINANCE);
    expect(relativeLuminance(PALETTE.nightHorizon)).toBeGreaterThanOrEqual(SKY_HORIZON_MIN_LUMINANCE);
    // Not grey-black: the sky keeps a clear blue cast.
    for (const c of [PALETTE.nightTop, PALETTE.nightHorizon]) {
      expect(c & 0xff).toBeGreaterThan((c >> 16) & 0xff);
    }
  });

  it('points the large-surface list at the night colours (Mansion design)', () => {
    expect(LARGE_SURFACE_COLORS).toEqual([PALETTE.nightHorizon, PALETTE.wine, PALETTE.wineLit, PALETTE.slate, PALETTE.unlitTeal]);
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

  it('only the night sky top, the thin Far_Castles, the Haunt sky and the Shadow figure fall below the floor', () => {
    const below = Object.entries(PALETTE)
      .filter(([, c]) => relativeLuminance(c) < 0.03)
      .map(([k]) => k)
      .sort();
    // Outline is a thin line colour and never a large surface (Charm 9.1).
    expect(below.filter((k) => k !== 'outline')).toEqual(['castle', 'hauntSkyBottom', 'hauntSkyTop', 'nightTop', 'shadowFigure']);
  });

  it('keeps the Room, ghost and Red_Eyes colours at luminance 0.03 or more', () => {
    for (const c of [PALETTE.redEyes, PALETTE.ghost, PALETTE.ghostGlow, PALETTE.wine, PALETTE.velvet, PALETTE.unlitTeal]) {
      expect(relativeLuminance(c), cssHex(c)).toBeGreaterThanOrEqual(0.03);
    }
  });

  it('gives the haunt ink a contrast of at least 4.5 on the paper', () => {
    expect(contrastRatio(PALETTE.hauntInk, PALETTE.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(0, 0xffffff)).toBeCloseTo(21, 6);
  });
});
