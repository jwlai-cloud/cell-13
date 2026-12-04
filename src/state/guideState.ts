// Guide state (Mansion design E): the Level attempt (clock, hints, Wrong_Tries), the Tutorial for this page
// load, the best Stars per Level and the ghost's lines. Wiring code: it classifies a commit with the
// existing parser and hands plain data to the pure functions in src/guide/. The clock is injected.
import { parse } from '../evaluator/parser';
import type { CellAddress, GridShape } from '../evaluator/types';
import type { ObjectiveReport } from '../level/objectives';
import type { LevelSchema } from '../level/schema';
import { FAILURE_LINES, TUTORIAL_LINES } from '../auditor/uiCopy';
import { failureFor, isWrongTry, type CommitKind } from '../guide/failure';
import { autoHint, hintFor, hintPulse } from '../guide/hints';
import { bestStars, starsFor, totalStars, type StarResult } from '../guide/stars';
import { stepTutorial, tutorialLine, tutorialTargets, type TutorialEvent, type TutorialStep } from '../guide/tutorial';

/** How long a Failure_Line or Tutorial line stays in the Speech_Bubble. */
export const SAY_SECONDS = 6;

export type GuideSay = { guestId: string; text: string; tick: number };

export type GuideView = {
  tutorialStep: TutorialStep | null;
  hint: string | null;
  hintPulse: boolean;
  wrongTries: number;
  lastStars: StarResult | null;
  total: { stars: number; max: number };
  say: GuideSay | null;
  coachCell: CellAddress | null;
};

export type CommitInfo = {
  level: LevelSchema;
  cell: CellAddress;
  text: string;
  value: number;
  before: ObjectiveReport;
  after: ObjectiveReport;
  haunted: boolean;
  easterEgg: boolean;
};

export type GuideState = {
  /** A Level attempt starts (load, Start, Next room, Restart). `playing` is false while the title shows. */
  startAttempt(level: LevelSchema, levelIndex: number, opts: { solvedAtStart: boolean; playing: boolean }): void;
  /** A Tutorial event. Returns true when the step changed. */
  tutorialEvent(event: TutorialEvent): boolean;
  skipTutorial(): void;
  /** After a commit: Failure_Line, Wrong_Try count, auto-hint, Tutorial step. */
  onCommit(info: CommitInfo): void;
  /** A Hint_Button press: the Hint_Ladder text. Marks the attempt as hinted. */
  onHint(level: LevelSchema): void;
  /** The idle timer: the Hint_Button pulses. Does not count as a hint. */
  pulseIdle(): void;
  /** The solved hook fired: Stars for this attempt, or null (Sandbox, debug-solved start). */
  onSolved(): StarResult | null;
  /** Play again (handover 18): forget every Level's best Stars, so the total starts from 0 of 24. */
  resetStars(): void;
  /** Saved progress (handover 19): put back the best Stars per Level. Indexes outside the Levels are ignored. */
  restoreStars(stars: ReadonlyMap<number, StarResult>): void;
  /** The best Stars per Level, keyed by 0-based Level index (a copy). */
  bestByLevel(): Map<number, StarResult>;
  view(): GuideView;
};

/** The kind of a committed text, read with the existing parser. */
export function commitKind(text: string, grid: GridShape, cell: CellAddress): { kind: CommitKind; refs: CellAddress[] } {
  if (text.trim() === '') return { kind: 'empty', refs: [] };
  const parsed = parse(text, grid, cell);
  if (!parsed.ok) return { kind: 'unreadable', refs: [] };
  const e = parsed.expr;
  if (e.type === 'empty') return { kind: 'empty', refs: [] };
  if (e.type === 'literal') return { kind: 'number', refs: [] };
  if (e.type === 'reference') return { kind: 'reference', refs: [e.address] };
  return { kind: 'sum', refs: [e.from, e.to] };
}

export function createGuideState(opts: { now: () => number; levelCount: number }): GuideState {
  let level: LevelSchema | null = null;
  let levelIndex = -1;
  let startedAt = opts.now();
  let startedSolved = false;
  let hintShown = false;
  let hintPresses = 0;
  let wrongTries = 0;
  let autoHintUsed = false;
  let idlePulse = false;
  let hint: string | null = null;
  let step: TutorialStep | null = null;
  let tutorialDone = false;
  let lastStars: StarResult | null = null;
  const best = new Map<number, StarResult>();
  let say: GuideSay | null = null;
  let sayTick = 0;

  const speak = (guestId: string | undefined, text: string | null): void => {
    if (guestId === undefined || text === null) return;
    sayTick += 1;
    say = { guestId, text, tick: sayTick };
  };
  const ghost = (): string | undefined => level?.guests[0]?.id;

  const setStep = (next: TutorialStep | null): boolean => {
    if (next === step) return false;
    step = next === 'done' ? null : next;
    if (next === 'done') tutorialDone = true;
    speak(ghost(), tutorialLine(step, TUTORIAL_LINES));
    return true;
  };

  const showHint = (lvl: LevelSchema): void => {
    hintPresses += 1;
    hintShown = true;
    idlePulse = false;
    hint = hintFor(lvl.guide?.mode ?? 'goal', hintPresses, lvl.notes, lvl.guide?.answer);
  };

  return {
    startAttempt(next, index, o) {
      level = next;
      levelIndex = index;
      startedAt = opts.now();
      startedSolved = o.solvedAtStart;
      hintShown = false;
      hintPresses = 0;
      wrongTries = 0;
      autoHintUsed = false;
      idlePulse = false;
      hint = null;
      lastStars = null;
      say = null;
      step = null;
      // The Tutorial runs once per page load, for a Level that asks for it and starts unsolved.
      if (o.playing && next.guide?.tutorial === true && !o.solvedAtStart && !tutorialDone) setStep(1);
    },
    tutorialEvent(event) {
      if (step === null) return false;
      return setStep(stepTutorial(step, event));
    },
    skipTutorial() {
      if (step === null) return;
      setStep('done');
      say = null;
    },
    onCommit(info) {
      hint = null;
      idlePulse = false;
      const before = step;
      if (step !== null) setStep(stepTutorial(step, { type: 'commit', cell: info.cell, text: info.text }));
      // The Sandbox has no objectives, so nothing there is a Wrong_Try.
      if (levelIndex >= 0 && isWrongTry(info.before, info.after)) wrongTries += 1;
      const { kind, refs } = commitKind(info.text, info.level.grid, info.cell);
      const line = failureFor({
        mode: info.level.guide?.mode ?? 'goal',
        level: info.level,
        before: info.before,
        after: info.after,
        committed: { cell: info.cell, kind, value: info.value, refs },
        haunted: info.haunted,
        easterEgg: info.easterEgg,
        copy: FAILURE_LINES,
      });
      // A Failure_Line wins over the Tutorial line; a Tutorial that just ended needs no line.
      if (line) speak(line.guestId, line.text);
      else if (before !== null && step === null) say = null;
      if (autoHint(wrongTries, autoHintUsed)) {
        autoHintUsed = true;
        showHint(info.level);
      }
    },
    onHint(lvl) {
      showHint(lvl);
    },
    pulseIdle() {
      idlePulse = true;
    },
    onSolved() {
      if (levelIndex < 0 || startedSolved || !level) return null;
      lastStars = starsFor({ startedAt, solvedAt: opts.now(), hintShown });
      best.set(levelIndex, bestStars(best.get(levelIndex), lastStars));
      return lastStars;
    },
    resetStars() {
      best.clear();
      lastStars = null;
    },
    restoreStars(stars) {
      for (const [index, r] of stars) if (Number.isInteger(index) && index >= 0 && index < opts.levelCount) best.set(index, r);
    },
    bestByLevel() {
      return new Map(best);
    },
    view() {
      return {
        tutorialStep: step,
        hint,
        hintPulse: hintPulse(wrongTries, hint !== null, idlePulse),
        wrongTries,
        lastStars,
        total: totalStars(best, opts.levelCount),
        say,
        coachCell: step === null ? null : tutorialTargets(step).hotelCell,
      };
    },
  };
}
