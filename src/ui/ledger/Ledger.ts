// HTML Ledger, drawn as the hotel's reception desk (handovers/15): a luggage tag of goals, the ghost line,
// a key rack of room tiles laid out like the building, the guest book line and an icon row.
// It keeps a visible selection, edit mode, flashes and red-ink stamps.
// It reads evaluated state from the Snapshot it is handed and raw text only through `getCellText`.
// It never parses or evaluates anything. Errors show as stamps in the page, never as pop-ups.
import type { CellAddress } from '../../evaluator/types';
import type { Snapshot } from '../../state/gameState';
import {
  addressOf,
  applyCycle,
  applyHover,
  cellAriaLabel,
  changedCells,
  createLedgerModel,
  FLASH_STEP_MS,
  flashOrder,
  gridAddresses,
  isPlainNumber,
  rackRows,
  SHAKE_MS,
  shakeTargets,
  stampFor,
  type LedgerGrid,
} from './cell';
import { createFormulaBar, FORMULA_BAR_CSS } from './formulaBar';
import { createGoalBar, GOAL_BAR_CSS } from './goalBar';
import { createLiveRegion } from './liveRegion';
import { BUTTON_LABELS, HAUNT_ENDED_ANNOUNCEMENT, HAUNT_INK } from '../../auditor/uiCopy';
import { hauntEndAnnouncement, shouldFocusOnLevelStart } from './levelStart';
import { BUTTONS_CSS, createFormulaButtons } from './buttons';
import { backspaceAt, dragRange } from '../../guide/draftEdit';
import { keyAction, slotAction } from './insert';
import { instructionFor, type Instruction } from '../../guide/instruction';
import { tutorialLine, type TutorialAnchor } from '../../guide/tutorial';
import { INSTRUCTION_COPY, TUTORIAL_LINES } from '../../auditor/uiCopy';
import { DISPLAY_FONT, LEDGER_THEME, NUMBER_FONT, TILE_HEIGHT_PX, TILE_HEIGHT_SANDBOX_PX } from './theme';

export type LedgerDeps = {
  getCellText: (address: CellAddress) => string;
  select: (address: CellAddress) => void;
  commit: (address: CellAddress, text: string) => void;
  /** The Player started typing in this Cell (first draft). */
  touch: (address: CellAddress) => void;
  /** The Hint_Button: show the Level's hint note at once. */
  onHint: () => void;
  /** The Restart_Button: reset the Level (no dialog). */
  onRestart: () => void;
  /** The Menu button (handover 19): main.ts opens the confirm card. Optional so older callers need not pass it. */
  onMenu?: () => void;
  /** A room click with no `=` Draft: select the Cell (and tell the Tutorial). */
  clickCell: (address: CellAddress) => void;
  /** The Draft changed (null: no edit open). Drives the preview; changes no Cell. */
  setDraft: (address: CellAddress, text: string | null) => void;
  /** An insert would pass 64 characters: the Guest shrugs. */
  shrug: (address: CellAddress) => void;
};

export type Ledger = {
  /** Root element to mount in the Ledger slot. */
  readonly element: HTMLElement;
  /** Margin area for the Night Auditor's notes. */
  readonly margin: HTMLElement;
  render(snapshot: Snapshot): void;
  /** Write a Night Auditor note in the margin: red ink stroke animation (at most 1.5 s), or none when reduced. */
  writeNote(text: string, reducedMotion: boolean): void;
  /** Announce text (the Night Auditor's full note) through the polite Live_Region. */
  announce(text: string): void;
  focus(): void;
  /** Highlight the Cell under the pointer in the Hotel (dashed pink outline and a pin), or clear it with null. */
  setHoverCell(address: CellAddress | null): void;
  /** The icon row at the bottom of the desk; main.ts mounts the sound and motion controls here. */
  readonly toolbar: HTMLElement;
  /** The Formula_Buttons between the guest book line and the icon row. */
  readonly keysSlot: HTMLElement;
  /** A click on a room in the Hotel: insert its address into an `=` Draft, else select it. */
  slotClicked(cell: CellAddress): void;
  /** A drag between rooms in the Hotel: insert the range into an `=` Draft, else a click on the press Cell. */
  slotDragged(from: CellAddress, to: CellAddress): void;
  /** The Instruction_Line showing right now. */
  readonly instruction: Instruction | null;
  /** Screen rectangle of a Tutorial anchor in page pixels, or null when it is not on show. */
  anchorRect(name: TutorialAnchor): { x: number; y: number; width: number; height: number } | null;
  /** The Hint_Button and Restart_Button in the footer. */
  readonly hintButton: HTMLButtonElement;
  readonly restartButton: HTMLButtonElement;
  /** The Menu button next to Restart: back to the main menu, after the confirm card. */
  readonly menuButton: HTMLButtonElement;
  dispose(): void;
};

/** Tile height in pixels: the 3 by 3 key rack has big tiles, the 6 by 6 sandbox shrinks them (handovers/15). */
export const CELL_HEIGHT_PX = TILE_HEIGHT_PX;
export const CELL_HEIGHT_SANDBOX_PX = TILE_HEIGHT_SANDBOX_PX;

const T = LEDGER_THEME;

/** Inline SVG as a CSS url, so icons need no image file. */
function svgUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const KEY_SVG = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 40"><path d="M12 0v6" stroke="${T.brass}" stroke-width="1.5"/><circle cx="12" cy="11" r="5" fill="none" stroke="${T.brass}" stroke-width="2.5"/><path d="M12 16v18h5M12 28h4" fill="none" stroke="${T.brass}" stroke-width="2.5"/></svg>`);
const SKULL_SVG = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2a9 9 0 0 0-9 9c0 3 1.5 5 3 6v3h12v-3c1.5-1 3-3 3-6a9 9 0 0 0-9-9z" fill="#f2e4c0"/><circle cx="8.5" cy="11" r="2.3" fill="#3a0a0e"/><circle cx="15.5" cy="11" r="2.3" fill="#3a0a0e"/><path d="M10 20v-2M12 20v-2M14 20v-2" stroke="#3a0a0e" stroke-width="1.2"/></svg>`);
const QUILL_SVG = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M21 2C12 4 7 10 5 19l2 1c1-3 2-5 4-7 5-1 8-5 10-11z" fill="${T.ink}"/><path d="M3 22l3-4" stroke="${T.ink}" stroke-width="1.6"/></svg>`);
const GHOST_SVG = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 36"><path d="M16 2C9 2 4 7 4 14v20l4-3 4 3 4-3 4 3 4-3 4 3V14C28 7 23 2 16 2z" fill="#f8f4ff" stroke="${T.ink}" stroke-width="1.5"/><circle cx="12" cy="15" r="2.4" fill="${T.ink}"/><circle cx="20" cy="15" r="2.4" fill="${T.ink}"/><ellipse cx="16" cy="22" rx="2.5" ry="2" fill="${T.ink}"/></svg>`);
const COBWEB_SVG = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" fill="none" stroke="rgba(242,228,192,0.45)" stroke-width="0.8"><path d="M0 0L60 60M0 0L60 25M0 0L25 60M0 0L60 0M0 0L0 60"/><path d="M0 14Q8 8 14 0M0 28Q16 18 28 0M0 42Q24 26 42 0M0 56Q32 34 56 0"/></svg>`);
const CANDLE_SVG = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2c-2 3-2 5 0 6 2-1 2-3 0-6z" fill="#ffc15e"/><rect x="9" y="9" width="6" height="11" rx="1" fill="${T.parchment}"/><path d="M6 21h12" stroke="${T.gold}" stroke-width="2"/></svg>`);
const DOOR_SVG = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${T.gold}" stroke-width="2"><path d="M5 21V4a1 1 0 0 1 1-1h9v18"/><path d="M15 3l4 2v16h-4"/><circle cx="12" cy="12.5" r="1.1" fill="${T.gold}"/><path d="M3 21h18"/></svg>`);
const HOURGLASS_SVG = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${T.gold}" stroke-width="2"><path d="M6 2h12M6 22h12M7 2c0 6 10 6 10 10S7 16 7 22M17 2c0 6-10 6-10 10s10 4 10 10"/></svg>`);

const LEDGER_CSS = `
.c13-ledger { position: absolute; inset: 0; box-sizing: border-box; padding: 14px 16px 10px; color: ${T.parchment};
  background: radial-gradient(ellipse at 50% 40%, ${T.velvetFold} 0%, ${T.velvetBg} 55%, #26060d 100%),
    repeating-linear-gradient(90deg, rgba(0,0,0,0.12) 0 3px, rgba(255,255,255,0.02) 3px 9px);
  background-blend-mode: normal; box-shadow: inset 0 0 70px 20px rgba(0,0,0,0.55), inset -3px 0 0 ${T.brass};
  display: flex; flex-direction: column; gap: 8px; font-family: ${DISPLAY_FONT}; --c13-quill: ${QUILL_SVG}; }
.c13-ledger::before { content: ""; position: absolute; left: 0; top: 0; width: 64px; height: 64px; pointer-events: none;
  background: ${COBWEB_SVG} no-repeat; }
.c13-ledger[data-haunted]::after { content: ""; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(ellipse at 50% 50%, rgba(200, 20, 30, 0.10), rgba(160, 0, 10, 0.28)); }
.c13-live { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden;
  clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.c13-rack { position: relative; padding: 12px; border-radius: 14px;
  background: linear-gradient(180deg, #2a1a10, ${T.walnut} 60%, #150c07); border: 3px solid ${T.walnutEdge};
  box-shadow: inset 0 0 0 1px ${T.brass}, 0 6px 14px rgba(0,0,0,0.5); }
.c13-grid { display: grid; gap: 8px; outline: none; }
.c13-grid:focus-visible { outline: 3px dotted ${T.gold}; outline-offset: 6px; }
.c13-cell { position: relative; box-sizing: border-box; min-width: 0; height: var(--c13-cell-h, ${TILE_HEIGHT_PX}px);
  padding: 4px 6px 4px; overflow: hidden; border-radius: 12px; cursor: pointer; white-space: nowrap;
  background: linear-gradient(180deg, #2c1b11, ${T.walnut}); border: 2px solid ${T.walnutEdge};
  display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 1px;
  transition: transform 0.15s ease-out, box-shadow 0.15s ease-out; }
.c13-cell:hover { transform: translateY(-2px); box-shadow: 0 4px 10px rgba(0,0,0,0.55); }
.c13-ledger.c13-reduced .c13-cell { transition: none; }
.c13-ledger.c13-reduced .c13-cell:hover { transform: none; }
.c13-cell .c13-plate { flex: none; padding: 0 8px; border-radius: 6px; font: 400 15px/1.25 ${DISPLAY_FONT};
  color: ${T.ink}; background: linear-gradient(180deg, ${T.brassLight}, ${T.brass}); box-shadow: 0 1px 0 rgba(0,0,0,0.6); }
.c13-cell .c13-val { font: 700 28px/1.1 ${NUMBER_FONT}; color: ${T.dimText}; }
.c13-cell .c13-num { font: 700 28px/1.1 "Caveat", cursive; color: ${T.dimText}; }
.c13-cell[data-lit="true"] { border-color: #7a5320; background: radial-gradient(ellipse at 50% 60%, #4a2d12, ${T.walnut} 75%);
  box-shadow: 0 0 14px 2px rgba(255, 170, 60, 0.35); }
.c13-cell[data-lit="true"] .c13-num, .c13-cell[data-lit="true"] .c13-val { color: ${T.amber};
  text-shadow: 0 0 8px rgba(255, 170, 60, 0.8); }
.c13-cell .c13-formula { max-width: 100%; overflow: hidden; text-overflow: ellipsis; font: 400 13px ${NUMBER_FONT};
  color: ${T.formulaText}; }
.c13-cell .c13-key, .c13-cell .c13-skull { position: absolute; right: 8px; top: 22px; width: 14px; height: 24px;
  background: ${KEY_SVG} no-repeat center / contain; transform-origin: 50% 0; pointer-events: none; }
.c13-cell .c13-skull { display: none; background-image: ${SKULL_SVG}; width: 20px; height: 20px; }
.c13-cell[data-lit="true"] .c13-key { display: none; }
.c13-cell .c13-eyes { position: absolute; left: 10px; bottom: 8px; width: 18px; height: 5px; pointer-events: none;
  background: radial-gradient(circle at 3px 50%, #ffe27a 2px, transparent 2.6px),
    radial-gradient(circle at 15px 50%, #ffe27a 2px, transparent 2.6px); opacity: 0;
  animation: c13-eyes 29s linear infinite; animation-delay: var(--c13-eyes-delay, 0s); }
.c13-cell[data-lit="true"] .c13-eyes, .c13-ledger.c13-reduced .c13-cell .c13-eyes { display: none; }
.c13-cell[aria-selected="true"] { outline: 3px solid ${T.cyan}; outline-offset: 1px; border-color: ${T.cyan};
  box-shadow: 0 0 0 4px rgba(95, 243, 255, 0.25), 0 0 18px 4px rgba(95, 243, 255, 0.55);
  animation: c13-sel-pulse 1.8s ease-in-out infinite; }
.c13-cell[aria-selected="true"]::after { content: ""; position: absolute; right: 0; bottom: 0; width: 9px; height: 9px;
  background: ${T.cyan}; border-top-left-radius: 3px; }
.c13-cell[aria-selected="true"] .c13-key { animation: c13-key-swing 0.9s ease-out 1; }
.c13-ledger.c13-reduced .c13-cell[aria-selected="true"], .c13-ledger.c13-reduced .c13-cell[aria-selected="true"] .c13-key { animation: none; }
.c13-grid:focus-visible .c13-cell[aria-selected="true"] { outline-style: double; outline-width: 5px; }
.c13-cell.c13-editing .c13-draft::after { content: "\\258C"; color: ${T.cyan}; animation: c13-caret 1s steps(1) infinite; }
.c13-cell.c13-flash { animation: c13-flash 0.7s ease-out both; animation-delay: var(--c13-delay, 0ms); }
.c13-cell.c13-shake { animation: c13-shake 0.4s ease-in-out both; }
.c13-ledger.c13-reduced .c13-cell.c13-shake { animation: none; }
.c13-stamp { position: absolute; left: 4px; top: 26px; transform: rotate(-8deg); padding: 0 3px; pointer-events: none;
  font: 700 9px ${NUMBER_FONT}; letter-spacing: 0.08em; color: ${T.inkRed}; border: 2px double ${T.inkRed};
  background: ${T.parchment}; }
.c13-stamp-note { margin: 0; padding: 2px 10px; font: 400 18px "Caveat", cursive; color: ${T.parchment}; }
.c13-stamp-note:empty { display: none; }
.c13-stamp-note b { font: 700 11px ${NUMBER_FONT}; letter-spacing: 0.08em; color: ${T.inkRed}; background: ${T.parchment};
  border: 2px double ${T.inkRed}; padding: 0 4px; margin-right: 6px; }
.c13-margin { position: relative; flex: none; box-sizing: border-box; min-height: 52px; margin: 0 0 0 46px;
  padding: 6px 12px; border-radius: 16px; background: ${T.parchment}; color: ${T.ink};
  box-shadow: 0 3px 8px rgba(0,0,0,0.45); font: 400 22px/1.2 "Caveat", cursive; white-space: normal; overflow-wrap: break-word; }
.c13-margin::before { content: ""; position: absolute; left: -46px; top: 4px; width: 38px; height: 42px;
  background: ${GHOST_SVG} no-repeat center / contain; }
.c13-margin::after { content: ""; position: absolute; left: -9px; top: 18px; border: 6px solid transparent;
  border-right: 9px solid ${T.parchment}; border-left: 0; }
.c13-margin:empty { visibility: hidden; }
.c13-margin .c13-ink { display: block; }
.c13-ledger[data-haunted] .c13-margin[data-kind="alert"] { color: ${HAUNT_INK}; font-weight: 700; }
.c13-margin .c13-ink.c13-write { animation: c13-write 0.9s ease-out both; }
.c13-keys:empty { display: none; }
.c13-footer { margin-top: auto; display: flex; gap: 0; align-items: flex-start; justify-content: space-between; }
.c13-footer button, .c13-icon { box-sizing: border-box; min-width: 48px; min-height: 44px; padding: 26px 2px 2px;
  background: transparent no-repeat center 2px / 22px 22px; border: 0; border-radius: 10px; cursor: pointer;
  color: ${T.gold}; font: 400 11px/1.1 ${DISPLAY_FONT}; white-space: normal; max-width: 64px; }
.c13-footer button:hover, .c13-footer button:focus-visible { background-color: rgba(232, 194, 106, 0.14); }
.c13-footer button:focus-visible { outline: 2px solid ${T.gold}; outline-offset: 1px; }
.c13-footer button:disabled { opacity: 0.45; cursor: not-allowed; }
.c13-footer .c13-hint { background-image: ${CANDLE_SVG}; animation: c13-candle 3.2s ease-in-out infinite; }
.c13-ledger.c13-reduced .c13-footer .c13-hint { animation: none; }
.c13-footer .c13-hint[data-pulse] { position: relative; box-shadow: 0 0 0 3px ${T.cyan}, 0 0 14px 4px ${T.cyan};
  animation: c13-hint-pulse 1.1s ease-in-out infinite; }
.c13-footer .c13-hint[data-pulse]::after { content: ""; position: absolute; right: -4px; top: -4px; width: 16px; height: 16px;
  background: ${CANDLE_SVG} no-repeat center / contain; }
.c13-ledger.c13-reduced .c13-footer .c13-hint[data-pulse] { animation: none; }
@keyframes c13-hint-pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.14); } }
.c13-footer .c13-restart { background-image: ${HOURGLASS_SVG}; }
.c13-footer .c13-menu { background-image: ${DOOR_SVG}; }
.c13-cell[data-target="true"] { border-color: ${T.amber}; animation: c13-target-pulse 1.2s ease-in-out infinite; }
.c13-ledger.c13-reduced .c13-cell[data-target="true"] { animation: none; box-shadow: 0 0 0 3px ${T.amber}; }
.c13-cell[data-hover="true"] { outline: 3px dashed #ff4fa3; outline-offset: 1px; }
.c13-cell[data-cycle="true"] { box-shadow: 0 0 0 2px #d0213a, 0 0 14px 4px rgba(224, 33, 58, 0.75);
  background: ${T.cycleTile}; border-color: #d0213a; animation: c13-rattle 0.5s ease-in-out infinite; }
.c13-ledger.c13-reduced .c13-cell[data-cycle="true"] { animation: none; }
.c13-cell[data-cycle="true"] .c13-num, .c13-cell[data-cycle="true"] .c13-val, .c13-cell[data-cycle="true"] .c13-formula { color: ${T.cycleText}; text-shadow: none; }
.c13-cell[data-cycle="true"] .c13-key, .c13-cell[data-cycle="true"] .c13-eyes { display: none; }
.c13-cell[data-cycle="true"] .c13-skull { display: block; }
.c13-rack-small { padding: 8px; }
.c13-rack-small .c13-grid { gap: 5px; }
.c13-rack-small .c13-cell { padding: 2px; border-radius: 8px; gap: 0; }
.c13-rack-small .c13-cell .c13-plate { font-size: 10px; padding: 0 3px; }
.c13-rack-small .c13-cell .c13-num, .c13-rack-small .c13-cell .c13-val { font-size: 16px; }
.c13-rack-small .c13-cell .c13-formula, .c13-rack-small .c13-cell .c13-key, .c13-rack-small .c13-cell .c13-eyes,
.c13-rack-small .c13-cell .c13-stamp { display: none; }
.c13-rack-small .c13-cell .c13-skull { top: 2px; right: 2px; width: 12px; height: 12px; }
.c13-cell[data-hover="true"]::before { content: ""; position: absolute; left: 4px; top: 4px; width: 9px; height: 9px;
  border-radius: 50% 50% 50% 0; transform: rotate(-45deg); background: #ff4fa3; border: 2px solid ${T.ink};
  box-sizing: border-box; }
@keyframes c13-target-pulse { 0%, 100% { box-shadow: 0 0 0 2px ${T.amber}; } 50% { box-shadow: 0 0 0 4px ${T.amber}, 0 0 16px 4px rgba(255,193,94,0.6); } }
@keyframes c13-sel-pulse { 0%, 100% { box-shadow: 0 0 0 4px rgba(95,243,255,0.25), 0 0 14px 3px rgba(95,243,255,0.45); }
  50% { box-shadow: 0 0 0 4px rgba(95,243,255,0.35), 0 0 22px 6px rgba(95,243,255,0.7); } }
@keyframes c13-key-swing { 0% { transform: rotate(0); } 30% { transform: rotate(18deg); } 60% { transform: rotate(-10deg); } 100% { transform: rotate(0); } }
@keyframes c13-rattle { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-1.5deg); } 75% { transform: rotate(1.5deg); } }
@keyframes c13-eyes { 0%, 93% { opacity: 0; } 94%, 97.5% { opacity: 1; } 96% { transform: scaleY(0.1); } 96.5%, 100% { transform: none; } 98.5% { opacity: 0; } }
@keyframes c13-candle { 0%, 100% { filter: brightness(1); } 40% { filter: brightness(1.25); } 70% { filter: brightness(0.9); } }
@keyframes c13-write { from { opacity: 0; filter: blur(2px); transform: translateX(-4px); } to { opacity: 1; filter: none; transform: none; } }
@keyframes c13-shake { 0%, 100% { transform: translateX(0); } 15% { transform: translateX(-6px); } 35% { transform: translateX(6px); } 55% { transform: translateX(-4px); } 75% { transform: translateX(3px); } }
@keyframes c13-flash { 0% { box-shadow: 0 0 0 3px ${T.amber}, 0 0 24px 8px rgba(255,193,94,0.9); } 100% { box-shadow: none; } }
@keyframes c13-caret { 50% { opacity: 0; } }
.c13-margin.c13-instruction { font-size: 26px; }
.c13-margin.c13-instruction[data-long] { font-size: 22px; }
.c13-margin .c13-lamp { display: inline-block; width: 20px; height: 20px; margin-right: 4px; vertical-align: -3px;
  background: ${CANDLE_SVG} no-repeat center / contain; }
${GOAL_BAR_CSS}
${FORMULA_BAR_CSS}
${BUTTONS_CSS}`;

export function createLedger(deps: LedgerDeps): Ledger {
  const style = document.createElement('style');
  style.textContent = LEDGER_CSS;
  document.head.appendChild(style);

  const root = document.createElement('section');
  root.className = 'c13-ledger';
  root.setAttribute('aria-label', 'Reception desk');
  const rack = document.createElement('div');
  rack.className = 'c13-rack';
  const gridEl = document.createElement('div');
  gridEl.className = 'c13-grid';
  gridEl.tabIndex = 0;
  gridEl.setAttribute('role', 'grid');
  const stampNote = document.createElement('p');
  stampNote.className = 'c13-stamp-note';
  const margin = document.createElement('div');
  margin.className = 'c13-margin c13-instruction';
  gridEl.setAttribute('aria-label', 'Ledger grid. Arrow keys move, type to edit, Enter commits, Escape cancels.');
  const liveEl = document.createElement('div');
  liveEl.className = 'c13-live';
  const live = createLiveRegion(liveEl);
  const goalBar = createGoalBar({ announce: (text) => live.announce(text) });
  const bar = createFormulaBar({
    onInput(text) {
      const wasEditing = model.getState().editing;
      model.setDraft(text);
      if (!wasEditing) deps.touch(currentSelection());
      draw();
    },
    onEnter() {
      if (model.getState().editing) model.handleKey({ key: 'Enter' });
      gridEl.focus();
      draw();
    },
    onEscape() {
      model.handleKey({ key: 'Escape' });
      draw();
    },
    onBlur() {
      // Leaving the bar abandons an unfinished edit, like Escape.
      if (!model.getState().editing) return;
      model.handleKey({ key: 'Escape' });
      draw();
    },
  });
  const footer = document.createElement('div');
  footer.className = 'c13-footer';
  const keys = createFormulaButtons({
    onText: (text) => typeText(text),
    onBackspace: () => {
      const st = model.getState();
      if (!st.editing) {
        // No edit open: start one from the committed text with the cursor at its end, then erase.
        const committed = deps.getCellText(currentSelection());
        const edit = backspaceAt(committed, committed.length, committed.length);
        bar.write(edit.draft, edit.cursor);
        return;
      }
      const sel = bar.selection();
      const edit = backspaceAt(st.draft, sel.start, sel.end);
      bar.write(edit.draft, edit.cursor);
    },
    onEnter: () => {
      if (model.getState().editing) model.handleKey({ key: 'Enter' });
      draw();
    },
  });
  const keysSlot = keys.element;
  const hintButton = document.createElement('button');
  hintButton.type = 'button';
  hintButton.className = 'c13-hint';
  hintButton.title = BUTTON_LABELS.hint;
  hintButton.textContent = BUTTON_LABELS.hint;
  hintButton.setAttribute('aria-label', 'Hint');
  hintButton.addEventListener('click', () => deps.onHint());
  const restartButton = document.createElement('button');
  restartButton.type = 'button';
  restartButton.className = 'c13-restart';
  restartButton.title = BUTTON_LABELS.restart;
  restartButton.textContent = BUTTON_LABELS.restart;
  restartButton.setAttribute('aria-label', 'Restart level');
  restartButton.addEventListener('click', () => deps.onRestart());
  const menuButton = document.createElement('button');
  menuButton.type = 'button';
  menuButton.className = 'c13-menu';
  menuButton.title = BUTTON_LABELS.menu;
  menuButton.textContent = BUTTON_LABELS.menu;
  menuButton.setAttribute('aria-label', BUTTON_LABELS.menuName);
  menuButton.addEventListener('click', () => deps.onMenu?.());
  footer.append(hintButton, restartButton, menuButton);
  rack.appendChild(gridEl);
  // Top to bottom: luggage tag, ghost line, key rack, stamp line, guest book line, the keys slot, icon row.
  root.append(goalBar.element, margin, rack, stampNote, bar.element, keysSlot, footer, liveEl);

  let snapshot: Snapshot | null = null;
  let builtFor = '';
  const cellEls = new Map<CellAddress, HTMLElement>();
  let lastTexts = new Map<CellAddress, string>();
  let lastLevelId = '';
  let problemKeys = new Set<string>();
  let lastInvalidTick = 0;
  let hoverCell: CellAddress | null = null;
  let lastStartTick: number | null = null;
  let lastEndTick: number | null = null;
  let lastRendered: Snapshot | null = null;
  let lastAnnounced = '';

  const currentSelection = (): CellAddress => snapshot?.selection ?? 'B2';

  const model = createLedgerModel({
    grid: () => snapshot?.level.grid ?? { columns: 0, rows: 0 },
    getText: deps.getCellText,
    getSelection: () => snapshot?.selection ?? 'B2',
    select: deps.select,
    commit: deps.commit,
  });

  /** A key with text: insert at the cursor of the open Draft, or start a new Draft holding only the text. */
  function typeText(text: string): void {
    if (!bar.hasFocus()) bar.focus();
    const action = keyAction(model.getState(), bar.selection(), text);
    if (action.kind === 'shrug') deps.shrug(currentSelection());
    else bar.write(action.edit.draft, action.edit.cursor);
  }

  /** Insert a Cell address or range into an open `=` Draft. False when there is no such Draft. */
  function insertReference(text: string, cell: CellAddress): boolean {
    const action = slotAction(model.getState(), bar.selection(), text);
    if (action.kind === 'select') return false;
    if (!bar.hasFocus()) bar.focus();
    if (action.kind === 'shrug') deps.shrug(cell);
    else bar.write(action.edit.draft, action.edit.cursor);
    return true;
  }

  /** Hand the open Draft (or none) to the store for the preview. The store ignores repeats. */
  function syncDraft(): void {
    if (!snapshot) return;
    const st = model.getState();
    deps.setDraft(snapshot.selection, st.editing ? st.draft : null);
  }

  /** The element a Tutorial anchor rings: the selected tile, the Formula_Bar, the digit keys or Enter. */
  function anchorElement(name: TutorialAnchor): Element | null {
    if (name === 'cell') return cellEls.get(snapshot?.selection ?? 'B2') ?? null;
    if (name === 'formulaBar') return bar.element;
    if (name === 'digits') return keysSlot.querySelector('.c13-keyrow');
    return keysSlot.querySelector('[data-key="enter"]');
  }

  let instruction: Instruction | null = null;
  function drawInstruction(): void {
    if (!snapshot) return;
    const st = model.getState();
    const next = instructionFor({
      mode: snapshot.guide.mode,
      level: snapshot.level,
      objectives: snapshot.objectives,
      goalLabels: snapshot.goals.items.map((i) => i.text),
      selection: snapshot.selection,
      draft: st.editing ? st.draft : null,
      committedText: deps.getCellText(snapshot.selection),
      tutorialLine: tutorialLine(snapshot.guide.tutorialStep, TUTORIAL_LINES),
      alert: snapshot.guide.alert,
      hint: snapshot.guide.hint,
      copy: INSTRUCTION_COPY,
    });
    if (instruction && instruction.text === next.text && instruction.kind === next.kind) return;
    instruction = next;
    margin.dataset['kind'] = next.kind;
    if (next.text.length > 60) margin.dataset['long'] = 'true';
    else delete margin.dataset['long'];
    margin.style.color = '';
    const ink = document.createElement('span');
    ink.className = snapshot.reducedMotion ? 'c13-ink' : 'c13-ink c13-write';
    if (next.kind === 'hint') {
      const lamp = document.createElement('span');
      lamp.className = 'c13-lamp';
      lamp.setAttribute('aria-hidden', 'true');
      ink.appendChild(lamp);
    }
    ink.append(next.text);
    margin.replaceChildren(ink);
  }

  function build(grid: LedgerGrid): void {
    gridEl.replaceChildren();
    cellEls.clear();
    // No row or column headers and no grid lines: the brass room plate is the only label (handovers/15).
    gridEl.style.gridTemplateColumns = `repeat(${grid.columns}, minmax(0, 1fr))`;
    // Big tiles for the 3 by 3 Levels; the 6 by 6 sandbox shrinks them so the rack still fits.
    const small = grid.rows > 3 || grid.columns > 3;
    gridEl.style.setProperty('--c13-cell-h', `${small ? CELL_HEIGHT_SANDBOX_PX : CELL_HEIGHT_PX}px`);
    rack.classList.toggle('c13-rack-small', small);
    let empties = 0;
    for (const r of rackRows(grid)) {
      for (let c = 0; c < grid.columns; c += 1) {
        const address = addressOf(c, r);
        const cell = document.createElement('div');
        cell.className = 'c13-cell';
        cell.setAttribute('role', 'gridcell');
        cell.dataset['address'] = address;
        cell.id = `c13-cell-${address}`;
        // Spread the blinking eyes over the tiles so they never all blink at once (cosmetic only).
        cell.style.setProperty('--c13-eyes-delay', `${-((empties * 11) % 29)}s`);
        empties += 1;
        cell.addEventListener('mousedown', (event) => {
          event.preventDefault();
          // With an `=` Draft open, a tile click writes its address into the formula instead of selecting.
          if (insertReference(address, address)) return;
          model.click(address);
          // A click on the selected tile still counts as a click (the Tutorial hears it).
          deps.clickCell(address);
          bar.focus();
          draw();
        });
        gridEl.appendChild(cell);
        cellEls.set(address, cell);
      }
    }
  }

  function draw(): void {
    if (!snapshot) return;
    const { result, selection } = snapshot;
    const edit = model.getState();
    bar.show(selection, edit.editing ? edit.draft : deps.getCellText(selection));
    for (const [address, el] of cellEls) {
      const selected = address === selection;
      const isEditing = selected && edit.editing;
      el.setAttribute('aria-selected', String(selected));
      el.classList.toggle('c13-editing', isEditing);
      if (address === snapshot.targetCell) el.dataset['target'] = 'true';
      else delete el.dataset['target'];
      el.replaceChildren();
      const raw = deps.getCellText(address);
      const label = cellAriaLabel(address, raw, result.values.get(address) ?? 0, result.diagnostics);
      el.setAttribute('aria-label', isEditing ? `${address}, editing, draft ${edit.draft || 'empty'}` : label);
      if (selected) gridEl.setAttribute('aria-activedescendant', el.id);
      const value = result.values.get(address) ?? 0;
      if (value > 0) el.dataset['lit'] = 'true';
      else delete el.dataset['lit'];
      const plate = document.createElement('span');
      plate.className = 'c13-plate';
      plate.textContent = address;
      el.appendChild(plate);
      if (isEditing) {
        const text = document.createElement('span');
        text.className = 'c13-formula c13-draft';
        text.textContent = edit.draft;
        el.appendChild(text);
      } else if (isPlainNumber(raw)) {
        const num = document.createElement('span');
        num.className = 'c13-num';
        num.textContent = raw;
        el.appendChild(num);
      } else {
        const shown = document.createElement('span');
        shown.className = 'c13-val';
        shown.textContent = raw === '' ? '' : `${value}`;
        el.appendChild(shown);
        if (raw !== '') {
          const formula = document.createElement('span');
          formula.className = 'c13-formula';
          formula.textContent = raw;
          el.appendChild(formula);
        }
      }
      for (const name of ['c13-key', 'c13-skull', 'c13-eyes']) {
        const mark = document.createElement('span');
        mark.className = name;
        mark.setAttribute('aria-hidden', 'true');
        el.appendChild(mark);
      }
      const stamp = stampFor(address, result.diagnostics);
      if (stamp && !isEditing) {
        const mark = document.createElement('span');
        mark.className = 'c13-stamp';
        mark.textContent = stamp.label;
        el.appendChild(mark);
      }
    }
    const selectedStamp = stampFor(selection, result.diagnostics);
    stampNote.replaceChildren();
    if (selectedStamp) {
      const label = document.createElement('b');
      label.textContent = selectedStamp.label;
      stampNote.append(label, `${selectedStamp.reason}.`);
    }
    drawInstruction();
    syncDraft();
  }

  function flash(order: Array<{ address: CellAddress; step: number }>, reduced: boolean): void {
    for (const el of cellEls.values()) el.classList.remove('c13-flash');
    if (reduced) return;
    // Force a restart so a repeated edit replays the animation.
    void root.offsetWidth;
    for (const { address, step } of order) {
      const el = cellEls.get(address);
      if (!el) continue;
      el.style.setProperty('--c13-delay', `${step * FLASH_STEP_MS}ms`);
      el.classList.add('c13-flash');
    }
  }

  /** Shake the Cells that just got a parse or range diagnostic (or were just re-committed invalid). */
  function shake(cells: readonly CellAddress[]): void {
    if (cells.length === 0) return;
    for (const el of cellEls.values()) el.classList.remove('c13-shake');
    // Force a restart so a repeated invalid commit replays the animation.
    void root.offsetWidth;
    for (const address of cells) {
      const el = cellEls.get(address);
      if (!el) continue;
      el.classList.add('c13-shake');
      window.setTimeout(() => el.classList.remove('c13-shake'), SHAKE_MS);
    }
  }

  function readTexts(grid: LedgerGrid): Map<CellAddress, string> {
    const texts = new Map<CellAddress, string>();
    for (const a of gridAddresses(grid)) {
      const t = deps.getCellText(a);
      if (t !== '') texts.set(a, t);
    }
    return texts;
  }

  gridEl.addEventListener('keydown', (event) => {
    const wasEditing = model.getState().editing;
    if (model.handleKey(event)) event.preventDefault();
    const editing = model.getState().editing;
    if (editing && !wasEditing) deps.touch(currentSelection());
    draw();
    // A printable key, Backspace or Enter on the grid opens an edit: hand it to the Formula_Bar.
    if (editing && !wasEditing) bar.focus();
  });

  return {
    element: root,
    margin,
    render(next) {
      const gridKey = `${next.level.id}:${next.level.grid.columns}x${next.level.grid.rows}`;
      snapshot = next;
      if (gridKey !== builtFor) {
        build(next.level.grid);
        builtFor = gridKey;
        applyHover(cellEls, hoverCell);
      }
      root.classList.toggle('c13-reduced', next.reducedMotion);
      // The haunted flag drives the alarm-red note ink. Colour is not the only signal: the note text and
      // the LOOP stamp say the same thing.
      if (next.scene.haunted.active) root.dataset['haunted'] = 'true';
      else delete root.dataset['haunted'];
      hintButton.disabled = next.phase === 'sandbox';
      // The Hint_Button pulse: a lamp glyph and a ring (shape and motion, not colour alone).
      if (next.guide.hintPulse && next.phase !== 'sandbox') hintButton.dataset['pulse'] = 'true';
      else delete hintButton.dataset['pulse'];
      keys.render(next.guide.buttons);
      const prev = lastRendered;
      draw();
      // Announce the Instruction_Line only when a commit, a hint or a new Level changed it, never on a keystroke.
      const reason =
        prev === null ||
        prev.result !== next.result ||
        prev.guide.hint !== next.guide.hint ||
        prev.levelStartTick !== next.levelStartTick ||
        prev.guide.tutorialStep !== next.guide.tutorialStep;
      // A new Failure_Line is announced with the line that follows it (Mansion 17.1).
      const said = next.guide.say !== null && next.guide.say.tick !== (prev?.guide.say?.tick ?? 0) && next.guide.say.text !== instruction?.text;
      if (instruction && (reason || said) && next.phase !== 'title') {
        const text = said ? `${next.guide.say!.text} ${instruction.text}` : instruction.text;
        if (text !== lastAnnounced) {
          lastAnnounced = text;
          live.announce(text);
        }
      }
      lastRendered = next;
      applyCycle(cellEls, next.result.cycleMembers, next.scene.haunted.active);
      goalBar.render(next.goals, next.reducedMotion);
      const texts = readTexts(next.level.grid);
      if (next.level.id === lastLevelId) {
        const changed = changedCells(lastTexts, texts, next.level.grid);
        if (changed.length > 0) {
          flash(flashOrder(changed, next.result.dependencies, next.level.grid), next.reducedMotion);
        }
      }
      // Invalid input: shake the Cell. The red-ink stamp stays, so the shake is never the only signal.
      const sameLevel = next.level.id === lastLevelId;
      const targets = shakeTargets(
        problemKeys,
        next.result.diagnostics,
        sameLevel && next.scene.invalid.tick > lastInvalidTick,
        next.selection,
      );
      problemKeys = targets.keys;
      lastInvalidTick = next.scene.invalid.tick;
      if (sameLevel && !next.reducedMotion) shake(targets.cells);
      lastTexts = texts;
      const hauntEnded = hauntEndAnnouncement(lastEndTick, next.scene.haunted.endTick, sameLevel, HAUNT_ENDED_ANNOUNCEMENT);
      if (hauntEnded !== null) live.announce(hauntEnded);
      lastEndTick = next.scene.haunted.endTick;
      lastLevelId = next.level.id;
      // A new Level starts with the Formula_Bar focused, but never while a card or the title shows.
      if (shouldFocusOnLevelStart(lastStartTick, next.levelStartTick, next.phase)) bar.focus();
      lastStartTick = next.levelStartTick;
    },
    writeNote(text, reducedMotion) {
      const ink = document.createElement('span');
      ink.className = reducedMotion ? 'c13-ink' : 'c13-ink c13-write';
      ink.textContent = text;
      margin.style.color = '';
      margin.replaceChildren(ink);
    },
    announce: (text) => live.announce(text),
    focus: () => bar.focus(),
    setHoverCell(address) {
      hoverCell = applyHover(cellEls, address);
    },
    toolbar: footer,
    keysSlot,
    slotClicked(cell) {
      // An inert Ledger (a card is open, such as the Menu confirm card) takes no room clicks (handover 19).
      if (root.inert) return;
      if (insertReference(cell, cell)) return;
      // No `=` Draft: an open plain Draft is dropped, then the Cell is selected.
      if (model.getState().editing) model.handleKey({ key: 'Escape' });
      deps.clickCell(cell);
      bar.focus();
      draw();
    },
    slotDragged(from, to) {
      if (root.inert) return;
      const grid = snapshot?.level.grid ?? { columns: 0, rows: 0 };
      if (insertReference(dragRange(from, to, grid), from)) return;
      if (model.getState().editing) model.handleKey({ key: 'Escape' });
      deps.clickCell(from);
      bar.focus();
      draw();
    },
    get instruction() {
      return instruction;
    },
    anchorRect(name) {
      const el = anchorElement(name);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    },
    hintButton,
    restartButton,
    menuButton,
    dispose() {
      root.remove();
      style.remove();
    },
  };
}
