import { describe, expect, it } from 'vitest';
import { createGameState, type Snapshot } from '../../../src/state/gameState';
import { commitKind } from '../../../src/state/guideState';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';
import level4Text from '../../../levels/level-4.json?raw';
import level5Text from '../../../levels/level-5.json?raw';
import level8Text from '../../../levels/level-8.json?raw';
import sandboxText from '../../../levels/sandbox.json?raw';

const LEVELS = [level1Text, level2Text, level4Text, level5Text, level8Text];

function start(opts: { index?: number; title?: boolean; solved?: boolean } = {}) {
  let t = 0;
  const clock = { set: (ms: number) => (t = ms), now: () => t };
  const solvedHooks: Snapshot[] = [];
  const quiet = { render: () => undefined };
  const made = createGameState(LEVELS, { ledger: quiet, hotel: quiet, audio: quiet, auditor: quiet }, {
    startLevelIndex: opts.index ?? 0,
    startPhase: opts.title ? 'title' : 'playing',
    solved: opts.solved,
    sandboxText,
    now: clock.now,
    hooks: { onSolved: (s) => solvedHooks.push(s) },
  });
  if (!made.ok) throw new Error(made.reason);
  return { game: made.game, clock, solvedHooks };
}

describe('guide state: the Level_Clock and Stars', () => {
  it('starts the clock on Start and gives three Stars for a fast clean solve', () => {
    const { game, clock, solvedHooks } = start({ title: true });
    expect(game.getSnapshot().guide.tutorialStep).toBeNull();
    clock.set(5000);
    game.startPlaying();
    clock.set(5000 + 12_000);
    game.commit('B2', '5');
    expect(solvedHooks).toHaveLength(1);
    expect(solvedHooks[0]!.guide.lastStars).toMatchObject({ stars: 3, noHint: true, fast: true, seconds: 12 });
    expect(game.getSnapshot().guide.total).toEqual({ stars: 3, max: 15 });
  });

  it('a hint press costs a Star and so does a slow solve', () => {
    const { game, clock } = start({ index: 1 });
    game.showHint();
    clock.set(61_000);
    game.commit('B1', '=A1');
    expect(game.getSnapshot().guide.lastStars).toMatchObject({ stars: 1, noHint: false, fast: false, seconds: 61 });
  });

  it('Restart starts a fresh attempt and the best Stars are kept', () => {
    const { game, clock } = start({ index: 1 });
    clock.set(1000);
    game.commit('B1', '=A1');
    expect(game.getSnapshot().guide.lastStars?.stars).toBe(3);
    // Still playing (the card has not shown): restart, take a hint and solve slowly.
    clock.set(10_000);
    game.restart();
    expect(game.getSnapshot().guide.lastStars).toBeNull();
    game.showHint();
    clock.set(80_000);
    game.restart();
    // The restart reset the clock and the hint.
    expect(game.getSnapshot().guide.hint).toBeNull();
    clock.set(85_000);
    game.commit('B1', '=A1');
    expect(game.getSnapshot().guide.lastStars).toMatchObject({ stars: 3, seconds: 5 });
    game.restart();
    game.showHint();
    clock.set(200_000);
    game.commit('B1', '=A1');
    expect(game.getSnapshot().guide.lastStars?.stars).toBe(1);
    // The best stays three.
    expect(game.getSnapshot().guide.total).toEqual({ stars: 3, max: 15 });
  });

  it('Next room starts the clock again', () => {
    const { game, clock } = start({ index: 1 });
    game.commit('B1', '=A1');
    game.completeLevel();
    clock.set(200_000);
    game.next();
    clock.set(230_000);
    for (const t of ['=SUM(A1:C1)']) game.commit('B2', t);
    expect(game.getSnapshot().guide.lastStars).toMatchObject({ seconds: 30, fast: true });
    expect(game.getSnapshot().guide.total.stars).toBe(6);
  });

  it('no Stars on a debug-solved start or in the Sandbox', () => {
    const solved = start({ index: 1, solved: true });
    expect(solved.game.getSnapshot().guide.lastStars).toBeNull();
    solved.game.commit('A1', '7');
    expect(solved.solvedHooks).toHaveLength(0);
    expect(solved.game.getSnapshot().guide.lastStars).toBeNull();
    expect(solved.game.getSnapshot().guide.total.stars).toBe(0);

    const { game } = start({ index: 4 });
    for (const edit of [{ cell: 'C3', text: '=SUM(B1:B2)' }]) game.commit(edit.cell, edit.text);
    game.completeLevel();
    game.startSandbox();
    expect(game.getSnapshot().phase).toBe('sandbox');
    expect(game.getSnapshot().guide.lastStars).toBeNull();
    game.commit('A1', '5');
    game.commit('A1', '0');
    game.commit('A1', '0');
    expect(game.getSnapshot().guide.wrongTries).toBe(0);
    expect(game.getSnapshot().guide.hint).toBeNull();
  });
});

describe('guide state: Wrong_Tries, pulse and the auto-hint', () => {
  it('pulses after two Wrong_Tries and opens the hint by itself at three, once', () => {
    const { game } = start({ index: 1 });
    game.commit('B1', '5');
    expect(game.getSnapshot().guide.wrongTries).toBe(1);
    expect(game.getSnapshot().guide.hintPulse).toBe(false);
    game.commit('B1', '6');
    expect(game.getSnapshot().guide.hintPulse).toBe(true);
    game.commit('B1', '7');
    expect(game.getSnapshot().guide.hint).toBe(game.getSnapshot().level.notes.hint);
    expect(game.getSnapshot().guide.hintPulse).toBe(false);
    game.commit('B1', '8');
    expect(game.getSnapshot().guide.hint).toBeNull();
    // The auto-hint counted: the solve misses the no-hint Star.
    game.commit('B1', '=A1');
    expect(game.getSnapshot().guide.lastStars?.noHint).toBe(false);
  });

  it('Wrong_Tries reset on restart', () => {
    const { game } = start({ index: 1 });
    game.commit('B1', '5');
    game.commit('B1', '6');
    game.restart();
    expect(game.getSnapshot().guide.wrongTries).toBe(0);
    expect(game.getSnapshot().guide.hintPulse).toBe(false);
  });

  it('the idle pulse does not count as a hint and opens nothing', () => {
    const { game } = start({ index: 1 });
    game.pulseHint();
    expect(game.getSnapshot().guide.hintPulse).toBe(true);
    expect(game.getSnapshot().guide.hint).toBeNull();
    game.commit('B1', '=A1');
    expect(game.getSnapshot().guide.lastStars?.noHint).toBe(true);
  });

  it('Level 5 hint ladder: the nudge, then guide.answer', () => {
    const { game } = start({ index: 4 });
    const level = game.getSnapshot().level;
    game.showHint();
    expect(game.getSnapshot().guide.hint).toBe(level.notes.hint);
    game.showHint();
    expect(game.getSnapshot().guide.hint).toBe(level.guide?.answer);
  });

  it('a Failure_Line goes in a Guest Speech_Bubble with a rising tick', () => {
    const { game } = start({ index: 1 });
    game.commit('B1', '5');
    const first = game.getSnapshot().scene.guide.say;
    expect(first?.text).toBe('That lit my room, but I wanted to walk to B1. Start with =.');
    game.commit('B1', '6');
    expect(game.getSnapshot().scene.guide.say!.tick).toBeGreaterThan(first!.tick);
    expect(game.getSnapshot().guide.say).toEqual(game.getSnapshot().scene.guide.say);
  });
});

describe('guide state: the Tutorial', () => {
  it('runs on Level 1 in three steps and rings B2 in step 1', () => {
    const { game } = start();
    const s0 = game.getSnapshot();
    expect(s0.guide.tutorialStep).toBe(1);
    expect(s0.scene.guide.coachCell).toBe('B2');
    expect(s0.scene.guide.say?.text).toBe('Click my room!');
    game.clickCell('B2'); // the selected Cell still counts
    expect(game.getSnapshot().guide.tutorialStep).toBe(2);
    expect(game.getSnapshot().scene.guide.coachCell).toBeNull();
    game.setDraft('B2', '5');
    expect(game.getSnapshot().guide.tutorialStep).toBe(3);
    expect(game.getSnapshot().scene.guide.say?.text).toBe('Press Enter!');
    game.setDraft('B2', null);
    expect(game.getSnapshot().guide.tutorialStep).toBe(2);
    game.select('A1');
    expect(game.getSnapshot().guide.tutorialStep).toBe(1);
    game.select('B2');
    game.commit('B2', '5');
    expect(game.getSnapshot().guide.tutorialStep).toBeNull();
  });

  it('runs once per page load, not after Restart, and Skip ends it at once', () => {
    const { game } = start();
    game.skipTutorial();
    expect(game.getSnapshot().guide.tutorialStep).toBeNull();
    game.restart();
    expect(game.getSnapshot().guide.tutorialStep).toBeNull();
  });

  it('does not run for a debug-solved Level 1 or on other Levels', () => {
    expect(start({ solved: true }).game.getSnapshot().guide.tutorialStep).toBeNull();
    expect(start({ index: 1 }).game.getSnapshot().guide.tutorialStep).toBeNull();
  });

  it('setDraft changes no Cell or tick', () => {
    const { game } = start();
    const before = game.getSnapshot();
    game.setDraft('B2', '5');
    const after = game.getSnapshot();
    expect(game.getCellText('B2')).toBe('');
    expect(after.levelStartTick).toBe(before.levelStartTick);
    expect(after.result).toBe(before.result);
  });
});

describe('commitKind', () => {
  const grid = { columns: 3, rows: 3 };
  it('classifies with the parser', () => {
    expect(commitKind('', grid, 'B2')).toEqual({ kind: 'empty', refs: [] });
    expect(commitKind('7', grid, 'B2')).toEqual({ kind: 'number', refs: [] });
    expect(commitKind('=a1', grid, 'B2')).toEqual({ kind: 'reference', refs: ['A1'] });
    expect(commitKind('=SUM(A1:C1)', grid, 'B2')).toEqual({ kind: 'sum', refs: ['A1', 'C1'] });
    expect(commitKind('=Z9', grid, 'B2').kind).toBe('unreadable');
    expect(commitKind('hello', grid, 'B2').kind).toBe('unreadable');
  });
});
