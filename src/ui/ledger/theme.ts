// Ledger theme: the reception desk at night (handovers/15 replaces the spreadsheet look of Mansion task 6).
// Red velvet behind, a walnut key rack, brass plates, parchment paper, amber for values, cyan for the
// selection and red for a loop. Colours only; every text pair the desk draws is listed in
// LEDGER_CONTRAST_PAIRS and checked by a unit test (at least 4.5:1).

export const LEDGER_THEME = {
  velvetBg: '#4a0e1a',
  velvetFold: '#6a1626',
  walnut: '#1e120b',
  walnutEdge: '#3b2516',
  brass: '#c9a24a',
  brassLight: '#f0d68a',
  gold: '#e8c26a',
  parchment: '#f2e4c0',
  parchmentEdge: '#c9ab72',
  ink: '#2a1a10',
  inkRed: '#8c1c13',
  hauntInk: '#c4161c',
  amber: '#ffc15e',
  dimText: '#bfa77e',
  formulaText: '#e9d8b4',
  cyan: '#5ff3ff',
  cyanCell: '#d6f8fb',
  cycleTile: '#3a0a0e',
  cycleText: '#ffb3ab',
  enterGreen: '#237a34',
  white: '#ffffff',
} as const;

export type LedgerColor = keyof typeof LEDGER_THEME;

/** Text colour on background colour, for every text the desk draws. */
export const LEDGER_CONTRAST_PAIRS: ReadonlyArray<{ text: LedgerColor; on: LedgerColor; use: string }> = [
  { text: 'parchment', on: 'velvetBg', use: 'captions on the velvet' },
  { text: 'gold', on: 'velvetBg', use: 'icon button labels on the velvet' },
  { text: 'ink', on: 'parchment', use: 'goal tag, ghost line and guest book text' },
  { text: 'inkRed', on: 'parchment', use: 'stamps and the Night Auditor ink' },
  { text: 'hauntInk', on: 'parchment', use: 'the alarm-red note while haunted' },
  { text: 'ink', on: 'parchmentEdge', use: 'the room plate in the guest book' },
  { text: 'ink', on: 'brass', use: 'brass room plates on the key rack' },
  { text: 'amber', on: 'walnut', use: 'the glowing value of a lit room' },
  { text: 'dimText', on: 'walnut', use: 'the value of an empty room' },
  { text: 'formulaText', on: 'walnut', use: 'the small formula under a value' },
  { text: 'ink', on: 'cyanCell', use: 'text inside the cyan selection' },
  { text: 'cycleText', on: 'cycleTile', use: 'a room tile caught in a loop' },
  { text: 'white', on: 'enterGreen', use: 'the Enter bell' },
];

/** Key rack tile size in pixels: big tiles for 3 by 3 Levels, shrunk for the 6 by 6 sandbox. */
export const TILE_MIN_WIDTH_PX = 96;
export const TILE_HEIGHT_PX = 84;
export const TILE_HEIGHT_SANDBOX_PX = 44;

/** The face used for numbers and formulas: a clean sans, never monospace (handovers/15). */
export const NUMBER_FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
/** The display serif for plates and headings. */
export const DISPLAY_FONT = '"IM Fell English", Georgia, serif';
