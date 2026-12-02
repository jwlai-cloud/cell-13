// Palette from visual-design.md. Colour is never the only signal; shapes and text carry the same state.
export const PALETTE = {
  midnightBlue: 0x101923,
  brass: 0xb58a51,
  ghostCyan: 0x68d9cb,
  loopMagenta: 0xe25cac,
  oxbloodRed: 0x5a1a1a,
  warmAmber: 0xffa94d,
} as const;

/** Fixed camera elevation above the horizontal, in degrees ("about 40 degrees"). */
export const CAMERA_ELEVATION_DEG = 40;
export const CAMERA_FOV_DEG = 30;
export const CAMERA_DISTANCE = 14;
