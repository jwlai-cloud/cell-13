// HTML Ledger: a paper grid with a visible selection, edit mode, flashes and red-ink stamps.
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
  /** The Hint_Button and Restart_Button in the footer. */
  readonly hintButton: HTMLButtonElement;
  readonly restartButton: HTMLButtonElement;
  dispose(): void;
};

/** Cell height in pixels: at least 40 at 1280 by 720 (Charm visual review), shorter in the 6 by 6 sandbox. */
export const CELL_HEIGHT_PX = 48;
export const CELL_HEIGHT_SANDBOX_PX = 36;

const LEDGER_CSS = `
.c13-ledger { position: absolute; inset: 0; box-sizing: border-box; padding: 20px 18px; background: #e8dcc0;
  border-right: 4px solid #b58a51; color: #2a2118; display: flex; flex-direction: column; gap: 10px; }
.c13-ledger h1 { margin: 0; font: 400 26px "IM Fell English", serif; letter-spacing: 0.04em; }
.c13-ledger .c13-level { font: italic 400 14px "IM Fell English", serif; opacity: 0.8; }
.c13-grid { display: grid; gap: 0; outline: none; font: 400 18px "JetBrains Mono", monospace; }
.c13-grid:focus-visible { outline: 3px dotted #2a2118; outline-offset: 5px; }
.c13-grid:focus-visible .c13-cell[aria-selected="true"] { box-shadow: inset 0 0 0 6px #fbf5e2, inset 0 0 0 7px #2a2118; }
.c13-live { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden;
  clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.c13-head { text-align: center; padding: 3px 0; background: #d3c4a1; border: 1px solid #a89468; font-size: 15px;
  font-weight: 700; display: flex; align-items: center; justify-content: center; }
.c13-cell { position: relative; box-sizing: border-box; min-width: 0; height: var(--c13-cell-h, ${CELL_HEIGHT_PX}px); padding: 4px 6px; overflow: hidden;
  background: #f1e8d0; border: 1px solid #a89468; cursor: cell; white-space: nowrap; display: flex; align-items: center; }
.c13-cell .c13-value { margin-left: auto; padding-left: 4px; font-size: 14px; opacity: 0.75; }
.c13-cell[aria-selected="true"] { outline: 3px solid #2a2118; outline-offset: -3px; background: #fbf5e2; }
.c13-cell[aria-selected="true"]::after { content: ""; position: absolute; right: 0; bottom: 0; width: 8px; height: 8px;
  background: #2a2118; }
.c13-cell.c13-editing { background: #fff; }
.c13-cell.c13-editing .c13-draft::after { content: "\\258C"; animation: c13-caret 1s steps(1) infinite; }
.c13-cell.c13-flash { animation: c13-flash 0.7s ease-out both; animation-delay: var(--c13-delay, 0ms); }
.c13-cell.c13-shake { animation: c13-shake 0.4s ease-in-out both; }
.c13-ledger.c13-reduced .c13-cell.c13-shake { animation: none; }
.c13-stamp { position: absolute; right: 2px; top: 2px; transform: rotate(-8deg); padding: 0 3px; pointer-events: none;
  font: 700 8px "JetBrains Mono", monospace; letter-spacing: 0.08em; color: #8c1c13; border: 2px double #8c1c13;
  background: rgba(241, 232, 208, 0.9); }
.c13-stamp-note { margin: 0; font: 400 20px "Caveat", cursive; color: #8c1c13; }
.c13-stamp-note:empty { display: none; }
.c13-stamp-note b { font: 700 11px "JetBrains Mono", monospace; letter-spacing: 0.08em; border: 2px double #8c1c13;
  padding: 0 4px; margin-right: 6px; }
.c13-margin { flex: none; width: 100%; box-sizing: border-box; margin-top: 6px; font: 400 22px/1.25 "Caveat", cursive;
  color: #8c1c13; white-space: normal; overflow-wrap: break-word; overflow: visible; }
.c13-margin .c13-ink { display: block; }
.c13-ledger[data-haunted] .c13-margin { color: ${HAUNT_INK}; font-weight: 700; }
.c13-margin .c13-ink.c13-write { animation: c13-write 0.9s ease-out both; }
.c13-footer { display: flex; gap: 10px; flex-wrap: wrap; }
.c13-footer button { min-width: 44px; min-height: 44px; padding: 6px 16px; font: 700 16px "JetBrains Mono", monospace;
  background: #ffd966; color: #2a2118; border: 3px solid #2a2118; border-radius: 12px; cursor: pointer; }
.c13-footer button:disabled { opacity: 0.5; cursor: not-allowed; background: #e8dcc0; }
.c13-cell[data-target="true"] { outline: 4px solid #ff8a3d; outline-offset: -4px; background: #ffe9a8;
  animation: c13-target-pulse 1.2s ease-in-out infinite; }
.c13-ledger.c13-reduced .c13-cell[data-target="true"] { animation: none; }
.c13-cell[data-hover="true"] { outline: 3px dashed #ff4fa3; outline-offset: -3px; background: #ffe3f1; }
.c13-cell[data-cycle="true"] { box-shadow: 0 0 0 2px #d0213a, 0 0 12px 3px rgba(224, 33, 58, 0.75); }
.c13-cell[data-hover="true"]::before { content: ""; position: absolute; left: 3px; top: 2px; width: 9px; height: 9px;
  border-radius: 50% 50% 50% 0; transform: rotate(-45deg); background: #ff4fa3; border: 2px solid #2a2118;
  box-sizing: border-box; }
@keyframes c13-target-pulse { 0%, 100% { background: #ffe9a8; outline-color: #ff8a3d; } 50% { background: #fff6d6; outline-color: #ffc14d; } }
@keyframes c13-write { from { opacity: 0; filter: blur(2px); transform: translateX(-4px); } to { opacity: 1; filter: none; transform: none; } }
@keyframes c13-shake { 0%, 100% { transform: translateX(0); } 15% { transform: translateX(-6px); } 35% { transform: translateX(6px); } 55% { transform: translateX(-4px); } 75% { transform: translateX(3px); } }
@keyframes c13-flash { 0% { background: #e9b949; } 100% { background: #f1e8d0; } }
@keyframes c13-caret { 50% { opacity: 0; } }
${GOAL_BAR_CSS}
${FORMULA_BAR_CSS}`;

export function createLedger(deps: LedgerDeps): Ledger {
  const style = document.createElement('style');
  style.textContent = LEDGER_CSS;
  document.head.appendChild(style);

  const root = document.createElement('section');
  root.className = 'c13-ledger';
  const heading = document.createElement('h1');
  heading.textContent = 'The Ledger';
  const levelName = document.createElement('div');
  levelName.className = 'c13-level';
  const gridEl = document.createElement('div');
  gridEl.className = 'c13-grid';
  gridEl.tabIndex = 0;
  gridEl.setAttribute('role', 'grid');
  const stampNote = document.createElement('p');
  stampNote.className = 'c13-stamp-note';
  const margin = document.createElement('div');
  margin.className = 'c13-margin';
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
  const hintButton = document.createElement('button');
  hintButton.type = 'button';
  hintButton.textContent = BUTTON_LABELS.hint;
  hintButton.setAttribute('aria-label', 'Hint');
  hintButton.addEventListener('click', () => deps.onHint());
  const restartButton = document.createElement('button');
  restartButton.type = 'button';
  restartButton.textContent = BUTTON_LABELS.restart;
  restartButton.setAttribute('aria-label', 'Restart level');
  restartButton.addEventListener('click', () => deps.onRestart());
  footer.append(hintButton, restartButton);
  root.append(heading, goalBar.element, bar.element, gridEl, stampNote, margin, footer, liveEl);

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

  const currentSelection = (): CellAddress => snapshot?.selection ?? 'B2';

  const model = createLedgerModel({
    grid: () => snapshot?.level.grid ?? { columns: 0, rows: 0 },
    getText: deps.getCellText,
    getSelection: () => snapshot?.selection ?? 'B2',
    select: deps.select,
    commit: deps.commit,
  });

  function build(grid: LedgerGrid): void {
    gridEl.replaceChildren();
    cellEls.clear();
    gridEl.style.gridTemplateColumns = `32px repeat(${grid.columns}, 1fr)`;
    // Big Cells for the 3 by 3 Levels; the 6 by 6 sandbox uses a shorter row so the grid still fits.
    gridEl.style.setProperty('--c13-cell-h', `${grid.rows > 3 ? CELL_HEIGHT_SANDBOX_PX : CELL_HEIGHT_PX}px`);
    const corner = document.createElement('div');
    corner.className = 'c13-head';
    gridEl.appendChild(corner);
    for (let c = 0; c < grid.columns; c += 1) {
      const head = document.createElement('div');
      head.className = 'c13-head';
      head.textContent = String.fromCharCode(65 + c);
      gridEl.appendChild(head);
    }
    for (let r = 1; r <= grid.rows; r += 1) {
      const head = document.createElement('div');
      head.className = 'c13-head';
      head.textContent = String(r);
      gridEl.appendChild(head);
      for (let c = 0; c < grid.columns; c += 1) {
        const address = addressOf(c, r);
        const cell = document.createElement('div');
        cell.className = 'c13-cell';
        cell.setAttribute('role', 'gridcell');
        cell.dataset['address'] = address;
        cell.id = `c13-cell-${address}`;
        cell.addEventListener('mousedown', (event) => {
          event.preventDefault();
          model.click(address);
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
    const { level, result, selection } = snapshot;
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
      const text = document.createElement('span');
      if (isEditing) text.className = 'c13-draft';
      text.textContent = isEditing ? edit.draft : raw;
      el.appendChild(text);
      if (!isEditing && raw.startsWith('=')) {
        const value = document.createElement('span');
        value.className = 'c13-value';
        value.textContent = `${result.values.get(address) ?? 0}`;
        el.appendChild(value);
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
    levelName.textContent = level.name;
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
      draw();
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
    hintButton,
    restartButton,
    dispose() {
      root.remove();
      style.remove();
    },
  };
}
