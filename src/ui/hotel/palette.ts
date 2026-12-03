// Cosy-spooky palette (Charm design, Palette table). Colour is never the only signal; shapes and text
// carry the same state. The Outline colour is thin only and never a large surface.
export const PALETTE = {
  skyTop: 0x3b1e7a,
  skyBottom: 0x2b3a9c,
  moonCream: 0xfff3c4,
  wallPlum: 0x8a4a9e,
  wallTeal: 0x2fb5a8,
  trimGold: 0xf2c14e,
  litOrange: 0xff9f43,
  litPink: 0xff7eb6,
  unlitDusk: 0x5b5aa6,
  ghostMint: 0xe6fff5,
  ghostCyan: 0x5ff0ff,
  candyPink: 0xff5fa2,
  lime: 0xb6f24a,
  outline: 0x3b1d5a,
  paper: 0xf6ecd2,
  inkRed: 0x8c1c13,
  // Haunted state only (Haunting design, Palette additions).
  hauntSkyTop: 0x24060f,
  hauntSkyBottom: 0x5a1020,
  shadowFigure: 0x12040a,
  shadowEyes: 0xffffff,
  redEyes: 0xff3b30,
  hauntInk: 0xc4161c,
  brassPlate: 0xc9a24b,
  // Mansion shell (Mansion design, Palette): wine walls, slate roof, dark wood and brass trim, amber glass.
  wine: 0x6e1a2c,
  slate: 0x2e3444,
  woodDark: 0x5c3a24,
  brass: 0xc9a24b,
  amber: 0xffb347,
} as const;

/** Palette colours that cover large surfaces. Each must keep a relative luminance of at least 0.03. */
export const LARGE_SURFACE_COLORS: readonly number[] = [
  PALETTE.skyTop,
  PALETTE.skyBottom,
  PALETTE.wallPlum,
  PALETTE.wallTeal,
  PALETTE.unlitDusk,
];

/**
 * How far an unlit surface is pulled toward the unlit dusk colour (0 keeps its own colour, 1 is pure
 * dusk). High enough that dark rooms read clearly cooler and dimmer than lit ones.
 */
export const DUSK_MIX = 0.72;
/** How far a lit surface is warmed toward lit orange. */
export const WARM_MIX = 0.3;

/** WCAG contrast ratio of two 0xRRGGBB colours (1 to 21). */
export function contrastRatio(a: number, b: number): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** `#rrggbb` for CSS and canvas drawing. */
export function cssHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/** WCAG relative luminance of a 0xRRGGBB colour (0 is black, 1 is white). */
export function relativeLuminance(color: number): number {
  const channel = (v: number): number => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = channel((color >> 16) & 0xff);
  const g = channel((color >> 8) & 0xff);
  const b = channel(color & 0xff);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Vertical field of view of the Hotel camera, in degrees. The angles and the fit live in `camera.ts`. */
export const CAMERA_FOV_DEG = 24;
