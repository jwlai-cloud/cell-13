// Game state store and evaluation pipeline (design "Data flow per Player action").
// Wiring code: value imports from evaluator, level and scene are allowed here. It owns cell text,
// selection, the level index and the reduced-motion and mute flags. Renderers never see cell text:
// they receive a Snapshot of evaluated and derived state.
//
//   commit -> evaluate -> checkObjectives -> deriveSceneState -> Ledger / Hotel / Audio / Auditor
import { evaluate } from '../evaluator/evaluate';
import type { CellAddress, Evaluation_Result } from '../evaluator/types';
import { buildGoalList, nextTargetCell, startCell, type GoalList } from '../level/goals';
import { checkObjectives, type ObjectiveReport } from '../level/objectives';
import type { LevelFailure, LevelSchema } from '../level/schema';
import { loadLevelFromJson } from '../level/validate';
import { deriveSceneState, selectionState, type SceneState } from '../scene/deriveSceneState';
import { selectNote } from '../auditor/selectNote';
import { EASTER_EGG_VALUE } from '../auditor/rules';
import { GOAL_DEFAULTS } from '../auditor/uiCopy';
import { nextPhase, type Phase } from './flow';
import { previewScene } from '../scene/preview';
import { visibleButtons, type FormulaButton } from '../guide/draftEdit';
import type { GuidanceMode } from '../level/schema';
import { createGuideState, type GuideSay } from './guideState';
import type { StarResult } from '../guide/stars';
import type { TutorialStep } from '../guide/tutorial';
import { serializeProgress, type Progress } from './progress';

export type { Phase } from './flow';

/** The Cell selected when a Level starts. */
export const START_SELECTION: CellAddress = 'B2';

/** Evaluated and derived state handed to every renderer. It carries no raw cell text. */
export type Snapshot = {
  level: LevelSchema;
  levelIndex: number;
  selection: CellAddress;
  result: Evaluation_Result;
  objectives: ObjectiveReport;
  /** Goal bar content: one item per objective, ticked from the objective report. */
  goals: GoalList;
  /** Number of numbered Levels (the sandbox is not counted). */
  levelCount: number;
  /** Game phase: `title` until Start, then `playing`. */
  phase: Phase;
  /** Rises by one on every Level load, restart, Next and Start. The Ledger focuses the Formula_Bar when it changes. */
  levelStartTick: number;
  /** Cells the Player has typed in during this Level (reset when a Level loads). */
  touched: ReadonlySet<CellAddress>;
  /** The Cell to pulse in the Ledger: the next Cell to type in, or null once typed in or nothing is left. */
  targetCell: CellAddress | null;
  scene: SceneState;
  /** The Night Auditor's note currently showing. */
  note: string;
  reducedMotion: boolean;
  muted: boolean;
  /** Background music on or off. */
  musicOn: boolean;
  /** Volume from 0 to 100. */
  volume: number;
  /** Play help for the Instruction_Line and the Formula_Buttons (Mansion design E). */
  guide: SnapshotGuide;
};

export type SnapshotGuide = {
  mode: GuidanceMode;
  buttons: FormulaButton[];
  /** The open hint until the next commit, or null. */
  hint: string | null;
  /** The cycle note while a commit left the hotel haunted, or the Easter egg note, until the next commit. */
  alert: string | null;
  /** The open Draft and its Cell, or null while no edit is open. */
  draft: { cell: CellAddress; text: string } | null;
  /** The Tutorial step, or null when the Level has no Tutorial or it is done (Mansion 16). */
  tutorialStep: TutorialStep | null;
  /** The Hint_Button pulses (two Wrong_Tries or the idle timer) while no hint is open. */
  hintPulse: boolean;
  wrongTries: number;
  /** The ghost's latest Failure_Line or Tutorial line; `tick` rises with each new line. */
  say: GuideSay | null;
  /** The Stars of the Level just solved, or null. */
  lastStars: StarResult | null;
  /** Best Stars over the numbered Levels. */
  total: { stars: number; max: number };
};

/** Anything that reacts to a new Snapshot. Ledger, Hotel, Audio and Auditor adapters implement it. */
export type Renderer = { render(snapshot: Snapshot): void };

export type Renderers = {
  ledger: Renderer;
  hotel: Renderer;
  audio: Renderer;
  auditor: Renderer;
};

export type GameState = {
  getSnapshot(): Snapshot;
  /** Cell text for the Ledger's edit box. The only read access to raw text. */
  getCellText(address: CellAddress): string;
  /**
   * Commit text to a Cell: trim it, evaluate once, then notify all renderers. Invalid addresses are ignored.
   * Text that is empty after trimming empties the Cell.
   */
  commit(address: CellAddress, text: string): void;
  select(address: CellAddress): void;
  /** Record that the Player typed in this Cell during this Level. Repeats and invalid addresses are ignored. */
  touch(address: CellAddress): void;
  setReducedMotion(on: boolean): void;
  setMuted(on: boolean): void;
  setMusic(on: boolean): void;
  /** Volume from 0 to 100; out-of-range values are clamped and non-numbers ignored. */
  setVolume(volume: number): void;
  /**
   * Move to the next Level with no menu: validate it, reset the cells to its `initialCells`, select
   * its start Cell and show its opening note. Returns `{ ok: false }` when already on the last Level (the
   * game stays on its solved state, there is no ending) or a failure naming the invalid field.
   */
  advance(): AdvanceResult;
  /** The Hint_Button: open the next text of the Hint_Ladder. The attempt counts as hinted. */
  showHint(): void;
  /** End the Tutorial at once (the Skip_Link). */
  skipTutorial(): void;
  /** The idle timer: pulse the Hint_Button. It opens no hint and does not count as one. */
  pulseHint(): void;
  /** Title -> playing: select B2 and notify. Does nothing in any other phase. */
  startPlaying(): void;
  /** Playing -> complete: the Guests have settled, so the Complete_Card may show. Nothing advances by itself. */
  completeLevel(): void;
  /**
   * The Next_Room_Button: from `complete`, load the next Level and go back to `playing`, or after the
   * last Level go to `end`. Any other phase, or an invalid next Level, leaves the game unchanged.
   */
  next(): AdvanceResult;
  /** The Title_Card's Free play link: load the sandbox (6 by 6, no objectives). Only from `title`. */
  startSandbox(): AdvanceResult;
  /**
   * The End_Card's Play again button: back to Level 1 in `playing`, with every Star forgotten (the total
   * starts again from 0). Only from `end`. The Tutorial still runs only once per page load.
   */
  playAgain(): AdvanceResult;
  /**
   * The Menu button, after the confirm card (handover 19): from `playing` or `sandbox` back to `title`.
   * The Cells of the unfinished Level are dropped (Level 1 loads fresh behind the title); the Stars and the
   * highest Level reached are kept.
   */
  goToMenu(): AdvanceResult;
  /** The Title_Card's Continue: from `title`, load the Level at this 0-based index fresh and play it. */
  startAt(levelIndex: number): AdvanceResult;
  /** The Title_Card's Start over: forget the Stars and the highest Level, then play Level 1. Only from `title`. */
  startOver(): AdvanceResult;
  /** The Stars and the highest Level reached, as kept in memory. */
  getProgress(): Progress;
  /** Reset the Cells to the Level's start, select B2, show the opening note. Playing and sandbox only. */
  restart(): void;
  /**
   * A click on a room in the Hotel (or on a tile) with no `=` Draft: select the Cell. Works on the selected
   * Cell too (it re-notifies, so the Tutorial in task 8 can hear it).
   */
  clickCell(address: CellAddress): void;
  /** The Draft changed: run the preview. Null clears it. No Cell, objective, note, tick or touch changes. */
  setDraft(address: CellAddress, text: string | null): void;
};

export type AdvanceResult =
  | { ok: true }
  | { ok: false; reason: 'last-level' | 'not-available' }
  | LevelFailure;

/** Hooks the wiring code supplies. `onSolved` fires once per Level, when its objectives are first met. */
export type GameHooks = {
  onSolved?: (snapshot: Snapshot) => void;
  /** The Stars or the highest Level reached changed (handover 19). The wiring code saves it. */
  onProgress?: (progress: Progress) => void;
};

/** Text of the red-ink stamp shown when a Level file is rejected. Names the exact field. */
export function levelStampText(fieldPath: string, reason: string): string {
  return `Level rejected at ${fieldPath || '(file)'}: ${reason}`;
}

/** Default volume on the 0 to 100 slider. */
export const DEFAULT_VOLUME = 60;

function clampVolume(v: number): number {
  if (!Number.isFinite(v)) return DEFAULT_VOLUME;
  return Math.min(100, Math.max(0, Math.round(v)));
}

export type CreateGameResult = { ok: true; game: GameState } | LevelFailure;

function inGrid(level: LevelSchema, address: CellAddress): boolean {
  const m = /^([A-Z])([1-9][0-9]*)$/.exec(address);
  if (!m) return false;
  const col = m[1]!.charCodeAt(0) - 'A'.charCodeAt(0);
  const row = Number(m[2]);
  return col < level.grid.columns && row >= 1 && row <= level.grid.rows;
}

/**
 * Build the store from Level JSON texts. Level 1 (index 0) is loaded through the validator;
 * an invalid Level comes back as a failure naming the exact field, never as an exception.
 */
export function createGameState(
  levelTexts: readonly string[],
  renderers: Renderers,
  options: {
    reducedMotion?: boolean;
    muted?: boolean;
    musicOn?: boolean;
    volume?: number;
    /** Debug entry: 0-based Level to start on. Out-of-range values fall back to 0. */
    startLevelIndex?: number;
    /** Debug entry: apply the Level's Stored_Solution before the first render. */
    solved?: boolean;
    /** First phase: `title` shows the Title_Card; the default `playing` skips it. */
    startPhase?: Phase;
    /** Debug entry: show the haunted state until the first commit. */
    forceHaunted?: boolean;
    /** Sandbox Level JSON text, loaded by `startSandbox()`. It is not counted in `levelCount`. */
    sandboxText?: string;
    hooks?: GameHooks;
    /** Saved progress to restore (handover 19): the best Stars and the highest Level reached. */
    progress?: Progress | null;
    /** Clock in milliseconds for the Level_Clock (Stars). Tests pass a fake. */
    now?: () => number;
  } = {},
): CreateGameResult {
  const requested = options.startLevelIndex ?? 0;
  const levelIndex = Number.isInteger(requested) && requested >= 0 && requested < levelTexts.length ? requested : 0;
  const loaded = loadLevelFromJson(levelTexts[levelIndex] ?? '');
  if (!loaded.ok) return loaded;

  let level = loaded.level;
  let currentIndex = levelIndex;
  const cellTexts = new Map<CellAddress, string>(Object.entries(level.initialCells));
  if (options.solved) {
    for (const edit of level.storedSolution) {
      if (edit.text === '') cellTexts.delete(edit.cell);
      else cellTexts.set(edit.cell, edit.text);
    }
  }
  let selection: CellAddress = computeStartCell();
  let reducedMotion = options.reducedMotion ?? false;
  let muted = options.muted ?? false;
  let musicOn = options.musicOn ?? true;
  let volume = clampVolume(options.volume ?? DEFAULT_VOLUME);
  let phase: Phase = options.startPhase ?? 'playing';
  let flickerTick = 0;
  let invalidTick = 0;
  let note = level.notes.opening;
  let solvedFired = false;
  let levelStartTick = 0;
  let forceHaunted = options.forceHaunted === true;
  let hauntedPrev = { active: false, startTick: 0, endTick: 0 };
  const touchedCells = new Set<CellAddress>();
  const guide = createGuideState({ now: options.now ?? (() => Date.now()), levelCount: levelTexts.length });
  let alert: string | null = null;
  let draft: { cell: CellAddress; text: string } | null = null;
  if (options.progress) guide.restoreStars(options.progress.stars);
  // Highest Level reached, 1-based. A debug start on Level N counts as reaching it (in memory only).
  let highestLevel = Math.min(levelTexts.length, Math.max(1, options.progress?.highestLevel ?? 1, levelIndex + 1));
  let lastProgressText = serializeProgress(progressNow());

  function progressNow(): Progress {
    return { highestLevel, stars: guide.bestByLevel() };
  }

  /** Tell the wiring code when the Stars or the highest Level changed. */
  function emitProgress(): void {
    const p = progressNow();
    const text = serializeProgress(p);
    if (text === lastProgressText) return;
    lastProgressText = text;
    options.hooks?.onProgress?.(p);
  }

  let snapshot = build();
  // A Level started already solved (debug entry) does not fire the solved hook.
  solvedFired = snapshot.objectives.allMet;
  guide.startAttempt(level, currentIndex, { solvedAtStart: solvedFired, playing: phase === 'playing' });
  snapshot = withGuide(snapshot);

  /** The Cell to select when the current Cell texts load: the first target Cell, or B2. */
  function computeStartCell(): CellAddress {
    const result = evaluate(cellTexts, level.grid);
    return startCell(level, checkObjectives(level, result), result.values);
  }

  function build(justCommittedEasterEgg = false, committed: CellAddress | null = null): Snapshot {
    const result = evaluate(cellTexts, level.grid);
    const objectives = checkObjectives(level, result);
    // A commit is invalid when it leaves a parse or range diagnostic on the committed Cell.
    const invalidCell =
      committed !== null &&
      result.diagnostics.some((d) => d.address === committed && (d.kind === 'parse' || d.kind === 'range'))
        ? committed
        : null;
    const scene = deriveSceneState(
      level,
      result,
      objectives,
      flickerTick,
      justCommittedEasterEgg,
      selection,
      { invalidTick, haunted: hauntedPrev },
      { invalidCell, forceHaunted },
    );
    hauntedPrev = { active: scene.haunted.active, startTick: scene.haunted.startTick, endTick: scene.haunted.endTick };
    invalidTick = scene.invalid.tick;
    // The tick only ever grows, one step per committed 13, so the Hotel can tell a new egg from a re-render.
    flickerTick = scene.easterEggFlickerTick;
    const levelNumber = currentIndex >= 0 ? currentIndex + 1 : null;
    const goals = buildGoalList(level, levelNumber, levelTexts.length, objectives, GOAL_DEFAULTS);
    return {
      level,
      levelIndex: currentIndex,
      selection,
      result,
      objectives,
      goals,
      levelCount: levelTexts.length,
      phase,
      levelStartTick,
      touched: new Set(touchedCells),
      targetCell: nextTargetCell(level, objectives, touchedCells, result.values),
      scene,
      note,
      reducedMotion,
      muted,
      musicOn,
      volume,
      guide: guideBlock(),
    };
  }

  function guideBlock(): SnapshotGuide {
    const v = guide.view();
    return {
      mode: level.guide?.mode ?? 'goal',
      buttons: visibleButtons(level.guide),
      hint: v.hint,
      alert,
      draft,
      tutorialStep: v.tutorialStep,
      hintPulse: v.hintPulse,
      wrongTries: v.wrongTries,
      say: v.say,
      lastStars: v.lastStars,
      total: v.total,
    };
  }

  /** The guide block and the scene's guide part (ghost line, coach ring, Draft preview) from the guide state. */
  function withGuide(base: Snapshot): Snapshot {
    const v = guide.view();
    const preview = draft ? previewScene(level, cellTexts, base.scene, draft.cell, draft.text) : null;
    return { ...base, guide: guideBlock(), scene: { ...base.scene, guide: { say: v.say, coachCell: v.coachCell, preview } } };
  }
  const withPreview = withGuide;

  function notify(): void {
    renderers.ledger.render(snapshot);
    renderers.hotel.render(snapshot);
    renderers.audio.render(snapshot);
    renderers.auditor.render(snapshot);
    emitProgress();
  }

  /** Load `next` as the current Level (index -1 is the sandbox): fresh Cells, B2 selected, opening note. */
  function resetTo(next: LevelSchema, index: number): void {
    level = next;
    currentIndex = index;
    if (index >= 0) highestLevel = Math.max(highestLevel, index + 1);
    cellTexts.clear();
    touchedCells.clear();
    for (const [address, text] of Object.entries(level.initialCells)) cellTexts.set(address, text);
    forceHaunted = false;
    // A new Level starts calm in the store's memory, so a Level that opens haunted raises startTick.
    hauntedPrev = { ...hauntedPrev, active: false };
    selection = computeStartCell();
    levelStartTick += 1;
    note = level.notes.opening;
    alert = null;
    draft = null;
    snapshot = build();
    solvedFired = snapshot.objectives.allMet;
    // A fresh attempt: clock, hints and Wrong_Tries reset (Mansion 17.5, 18.6).
    guide.startAttempt(level, currentIndex, { solvedAtStart: solvedFired, playing: phase === 'playing' || phase === 'complete' });
    snapshot = withGuide(snapshot);
  }

  const game: GameState = {
    getSnapshot: () => snapshot,
    getCellText: (address) => cellTexts.get(address) ?? '',
    commit(address, typed) {
      if (!inGrid(level, address)) return;
      // Spaces round the text never count: `=A1 ` is `=A1`, and a lone space empties the Cell.
      const text = typed.trim();
      if (text === '') cellTexts.delete(address);
      else cellTexts.set(address, text);
      // A commit counts as typing in the Cell, so the pulse stops.
      touchedCells.add(address);
      // The debug haunting lasts until the first commit.
      forceHaunted = false;
      draft = null;
      const egg = text === EASTER_EGG_VALUE;
      const before = snapshot.objectives;
      snapshot = build(egg, address);
      note = selectNote({
        event: 'edit',
        notes: level.notes,
        address,
        text,
        value: snapshot.result.values.get(address) ?? 0,
        diagnostics: snapshot.result.diagnostics,
        solved: snapshot.objectives.allMet,
      });
      // The cycle note (while haunted) and the Easter egg note lead the Instruction_Line until the next commit.
      alert = egg || snapshot.scene.haunted.active ? note : null;
      guide.onCommit({
        level,
        cell: address,
        text,
        value: snapshot.result.values.get(address) ?? 0,
        before,
        after: snapshot.objectives,
        haunted: snapshot.scene.haunted.active,
        easterEgg: egg,
      });
      // The solved hook waits until the haunting is over. The Stars are counted before anyone is told.
      const solvedNow = snapshot.objectives.allMet && !snapshot.scene.haunted.active && !solvedFired;
      if (solvedNow) {
        solvedFired = true;
        guide.onSolved();
      }
      snapshot = withGuide({ ...snapshot, note });
      notify();
      if (solvedNow) options.hooks?.onSolved?.(snapshot);
    },
    advance() {
      const nextIndex = currentIndex + 1;
      if (currentIndex < 0 || nextIndex >= levelTexts.length) return { ok: false, reason: 'last-level' };
      const next = loadLevelFromJson(levelTexts[nextIndex] ?? '');
      if (!next.ok) return next;
      resetTo(next.level, nextIndex);
      if (phase === 'complete') phase = nextPhase(phase, { type: 'next', hasNextLevel: true });
      snapshot = { ...snapshot, phase };
      notify();
      return { ok: true };
    },
    completeLevel() {
      // A celebration that was still running when the Player went to the menu must not complete the
      // Level loaded since (handover 19): only a solved Level completes.
      if (!solvedFired) return;
      const next = nextPhase(phase, { type: 'solved', finale: level.finale !== undefined });
      if (next === phase) return;
      phase = next;
      snapshot = { ...snapshot, phase };
      notify();
    },
    next() {
      if (phase !== 'complete') return { ok: false, reason: 'not-available' };
      if (currentIndex + 1 >= levelTexts.length) {
        phase = nextPhase(phase, { type: 'next', hasNextLevel: false });
        snapshot = { ...snapshot, phase };
        notify();
        return { ok: true };
      }
      return game.advance();
    },
    startSandbox() {
      if (phase !== 'title' || options.sandboxText === undefined) return { ok: false, reason: 'not-available' };
      const loadedSandbox = loadLevelFromJson(options.sandboxText);
      if (!loadedSandbox.ok) return loadedSandbox;
      phase = nextPhase(phase, { type: 'openSandbox' });
      resetTo(loadedSandbox.level, -1);
      snapshot = { ...snapshot, phase };
      notify();
      return { ok: true };
    },
    playAgain() {
      if (phase !== 'end') return { ok: false, reason: 'not-available' };
      const first = loadLevelFromJson(levelTexts[0] ?? '');
      if (!first.ok) return first;
      guide.resetStars();
      highestLevel = 1;
      phase = nextPhase(phase, { type: 'playAgain' });
      resetTo(first.level, 0);
      snapshot = { ...snapshot, phase };
      notify();
      return { ok: true };
    },
    goToMenu() {
      const next = nextPhase(phase, { type: 'menu' });
      if (next === phase) return { ok: false, reason: 'not-available' };
      const first = loadLevelFromJson(levelTexts[0] ?? '');
      if (!first.ok) return first;
      phase = next;
      // Level 1 loads fresh and calm behind the title; no attempt runs while the title shows.
      resetTo(first.level, 0);
      snapshot = { ...snapshot, phase };
      notify();
      return { ok: true };
    },
    startAt(index) {
      if (phase !== 'title') return { ok: false, reason: 'not-available' };
      if (!Number.isInteger(index) || index < 0 || index >= levelTexts.length) return { ok: false, reason: 'not-available' };
      const target = loadLevelFromJson(levelTexts[index] ?? '');
      if (!target.ok) return target;
      phase = nextPhase(phase, { type: 'start' });
      resetTo(target.level, index);
      snapshot = { ...snapshot, phase };
      notify();
      return { ok: true };
    },
    startOver() {
      if (phase !== 'title') return { ok: false, reason: 'not-available' };
      guide.resetStars();
      highestLevel = 1;
      return game.startAt(0);
    },
    getProgress: () => progressNow(),
    restart() {
      if (phase !== 'playing' && phase !== 'sandbox') return;
      resetTo(level, currentIndex);
      notify();
    },
    showHint() {
      note = selectNote({ event: 'hint', notes: level.notes });
      guide.onHint(level);
      snapshot = withGuide({ ...snapshot, note });
      notify();
    },
    skipTutorial() {
      if (guide.view().tutorialStep === null) return;
      guide.skipTutorial();
      snapshot = withGuide(snapshot);
      notify();
    },
    pulseHint() {
      guide.pulseIdle();
      snapshot = withGuide(snapshot);
      notify();
    },
    startPlaying() {
      const next = nextPhase(phase, { type: 'start' });
      if (next === phase) return;
      phase = next;
      selection = computeStartCell();
      levelStartTick += 1;
      // The Level_Clock starts with the Start gesture, and so does the Tutorial.
      guide.startAttempt(level, currentIndex, { solvedAtStart: solvedFired, playing: true });
      snapshot = withGuide({ ...snapshot, phase, selection, levelStartTick, scene: { ...snapshot.scene, ...selectionState(level, selection) } });
      notify();
    },
    select(address) {
      if (!inGrid(level, address) || address === selection) return;
      selection = address;
      draft = null;
      guide.tutorialEvent({ type: 'select', cell: address });
      snapshot = withPreview({ ...snapshot, selection, scene: { ...snapshot.scene, ...selectionState(level, selection) } });
      notify();
    },
    clickCell(address) {
      if (!inGrid(level, address)) return;
      if (address !== selection) draft = null;
      selection = address;
      guide.tutorialEvent({ type: 'click', cell: address });
      snapshot = withPreview({ ...snapshot, selection, scene: { ...snapshot.scene, ...selectionState(level, selection) } });
      notify();
    },
    setDraft(address, text) {
      const next = text === null || !inGrid(level, address) ? null : { cell: address, text };
      if (next?.cell === draft?.cell && next?.text === draft?.text) return;
      draft = next;
      guide.tutorialEvent({ type: 'draft', cell: address, text: next?.text ?? '' });
      snapshot = withPreview(snapshot);
      notify();
    },
    touch(address) {
      if (!inGrid(level, address) || touchedCells.has(address)) return;
      touchedCells.add(address);
      snapshot = {
        ...snapshot,
        touched: new Set(touchedCells),
        targetCell: nextTargetCell(level, snapshot.objectives, touchedCells, snapshot.result.values),
      };
      notify();
    },
    setReducedMotion(on) {
      reducedMotion = on;
      snapshot = { ...snapshot, reducedMotion };
      notify();
    },
    setMuted(on) {
      muted = on;
      snapshot = { ...snapshot, muted };
      notify();
    },
    setMusic(on) {
      musicOn = on;
      snapshot = { ...snapshot, musicOn };
      notify();
    },
    setVolume(next) {
      if (!Number.isFinite(next)) return;
      volume = clampVolume(next);
      snapshot = { ...snapshot, volume };
      notify();
    },
  };

  notify();
  return { ok: true, game };
}
