// Night palette (Mansion design, Palette table): a navy-to-teal sky, wine walls, slate roof, dark wood,
// brass and amber light, teal-blue unlit rooms and white ghosts. Colour is never the only signal; shapes
// and text carry the same state. The Outline colour is thin only and never a large surface.
export const PALETTE = {
  nightTop: 0x0f1d38,
  nightHorizon: 0x1f4e5f,
  cloud: 0x5a6b84,
  moon: 0xe8ecf0,
  castle: 0x1a2840,
  wine: 0x6e1a2c,
  wineLit: 0x8e2a3a,
  velvet: 0x8c1c2e,
  slate: 0x2e3444,
  woodDark: 0x5c3a24,
  brass: 0xc9a24b,
  gold: 0xe8c26a,
  amber: 0xffb347,
  amberDeep: 0xe8892b,
  unlitTeal: 0x2f5a6e,
  rimBlue: 0x8fb8ff,
  ghost: 0xf4fbff,
  ghostGlow: 0xbff6ff,
  neonCyan: 0x4ff3ff,
  loopPink: 0xff3fa4,
  fog: 0x8fa3b8,
  outline: 0x1c1626,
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
} as const;

/** Palette colours that cover large surfaces. Each must keep a relative luminance of at least 0.03. */
export const LARGE_SURFACE_COLORS: readonly number[] = [
  PALETTE.nightHorizon,
  PALETTE.wine,
  PALETTE.wineLit,
  PALETTE.slate,
  PALETTE.unlitTeal,
];

/** Sky floors: the sky top may go down to 0.012, the horizon stays at 0.06 or more (Mansion 2.7). */
export const SKY_TOP_MIN_LUMINANCE = 0.012;
export const SKY_HORIZON_MIN_LUMINANCE = 0.06;

/**
 * How far an unlit surface is pulled toward `unlitTeal` (0 keeps its own colour, 1 is pure
 * unlit teal). High enough that dark rooms read clearly cooler and dimmer than lit ones.
 */
export const DUSK_MIX = 0.72;
/** How far a lit surface is warmed toward amber. */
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
