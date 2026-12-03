// Card theme (Mansion design N, Requirement 19.3, 19.4): the Title_Card, Complete_Card and End_Card are
// Parchment sheets in an ornate Gold_Frame, drawn with CSS gradients, borders and pseudo-elements only
// (no image file). Every text pair a card draws is listed in CARD_CONTRAST_PAIRS and checked by a unit
// test (at least 4.5:1). The colours are the Ledger's, so the cards match the reception desk.
import { LEDGER_THEME } from '../ledger/theme';

export const CARD_THEME = {
  parchment: LEDGER_THEME.parchment,
  parchmentLight: '#f8eed6',
  parchmentEdge: LEDGER_THEME.parchmentEdge,
  ink: LEDGER_THEME.ink,
  inkRed: LEDGER_THEME.inkRed,
  gold: LEDGER_THEME.gold,
  goldLight: LEDGER_THEME.brassLight,
  goldDark: '#8a6420',
  frameLine: '#5a3c12',
  velvetBg: LEDGER_THEME.velvetBg,
  velvetFold: LEDGER_THEME.velvetFold,
} as const;

export type CardColor = keyof typeof CARD_THEME;

/** Text colour on background colour, for every text the cards draw. */
export const CARD_CONTRAST_PAIRS: ReadonlyArray<{ text: CardColor; on: CardColor; use: string }> = [
  { text: 'inkRed', on: 'parchment', use: 'card headings' },
  { text: 'ink', on: 'parchment', use: 'card lines, star text, the loading line and the Free play link' },
  { text: 'ink', on: 'parchmentEdge', use: 'text near the aged edge of the sheet' },
  { text: 'ink', on: 'parchmentLight', use: 'the Title_Card picture captions' },
  { text: 'parchment', on: 'velvetBg', use: 'the Start, Next room and Play again button labels' },
  { text: 'parchment', on: 'velvetFold', use: 'a button label while hovered' },
];

/** Width of the Gold_Frame border in pixels. */
export const GOLD_FRAME_PX = 10;

/**
 * The Parchment and Gold_Frame rules for one card selector: aged paper inside a gold gradient border,
 * a thin dark line inside and outside the gold, and four corner flourishes as radial gradients on
 * `::before`. The card keeps its own size, padding and position rules.
 */
export function parchmentCardCss(sel: string): string {
  const t = CARD_THEME;
  return `
${sel} { pointer-events: auto; color: ${t.ink}; border: ${GOLD_FRAME_PX}px solid transparent; border-radius: 16px;
  background:
    radial-gradient(ellipse at 50% 40%, ${t.parchmentLight} 0%, ${t.parchment} 55%, ${t.parchmentEdge} 130%) padding-box,
    linear-gradient(135deg, ${t.goldLight} 0%, ${t.goldDark} 22%, ${t.gold} 45%, ${t.goldLight} 55%, ${t.goldDark} 78%, ${t.gold} 100%) border-box;
  box-shadow: 0 0 0 2px ${t.frameLine}, inset 0 0 0 2px ${t.frameLine}, inset 0 0 40px rgba(138, 100, 32, 0.35),
    0 18px 44px rgba(5, 10, 25, 0.6); }
${sel}::before { content: ""; position: absolute; inset: -${GOLD_FRAME_PX + 8}px; pointer-events: none; border-radius: 22px;
  background:
    radial-gradient(circle at 12px 12px, ${t.goldLight} 0 5px, ${t.goldDark} 6px 9px, transparent 10px),
    radial-gradient(circle at calc(100% - 12px) 12px, ${t.goldLight} 0 5px, ${t.goldDark} 6px 9px, transparent 10px),
    radial-gradient(circle at 12px calc(100% - 12px), ${t.goldLight} 0 5px, ${t.goldDark} 6px 9px, transparent 10px),
    radial-gradient(circle at calc(100% - 12px) calc(100% - 12px), ${t.goldLight} 0 5px, ${t.goldDark} 6px 9px, transparent 10px); }
${sel} h2 { color: ${t.inkRed}; }
${sel} button { color: ${t.parchment}; background: ${t.velvetBg}; border: 3px solid ${t.gold}; border-radius: 999px;
  box-shadow: 0 5px 0 ${t.goldDark}; }
${sel} button:hover { background: ${t.velvetFold}; }
${sel} button:active { transform: translateY(4px); box-shadow: 0 1px 0 ${t.goldDark}; }
${sel} button:focus-visible { outline: 4px dotted ${t.ink}; outline-offset: 4px; }
`;
}
