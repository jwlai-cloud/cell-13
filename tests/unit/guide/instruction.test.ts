import { describe, expect, it } from 'vitest';
import { instructionFor, MAX_INSTRUCTION, rangeOf, type InstructionInput } from '../../../src/guide/instruction';
import { dragRange, insertAt } from '../../../src/guide/draftEdit';
import { INSTRUCTION_COPY } from '../../../src/auditor/uiCopy';
import { createGameState, type GameState } from '../../../src/state/gameState';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';
import level3Text from '../../../levels/level-3.json?raw';
import level4Text from '../../../levels/level-4.json?raw';
import level5Text from '../../../levels/level-5.json?raw';
import level6Text from '../../../levels/level-6.json?raw';
import level7Text from '../../../levels/level-7.json?raw';
import level8Text from '../../../levels/level-8.json?raw';
import sandboxText from '../../../levels/sandbox.json?raw';

const texts = [level1Text, level2Text, level3Text, level4Text, level5Text, level6Text, level7Text, level8Text];
const quiet = { render: () => undefined };

function start(index: number): GameState {
  const made = createGameState(texts, { ledger: quiet, hotel: quiet, audio: quiet, auditor: quiet }, { startLevelIndex: index, sandboxText });
  if (!made.ok) throw new Error(made.reason);
  return made.game;
}

function input(game: GameState, draft: string | null, over: Partial<InstructionInput> = {}): InstructionInput {
  const s = game.getSnapshot();
  return {
    mode: s.guide.mode,
    level: s.level,
    objectives: s.objectives,
    goalLabels: s.goals.items.map((i) => i.text),
    selection: s.selection,
    draft,
    committedText: game.getCellText(s.selection),
    tutorialLine: null,
    alert: s.guide.alert,
    hint: s.guide.hint,
    copy: INSTRUCTION_COPY,
    ...over,
  };
}

describe('instructionFor: steps templates', () => {
  it('Level 1 walks click room, type a number, press Enter, and asks for a plain number otherwise', () => {
    const game = start(0);
    game.select('A1');
    expect(instructionFor(input(game, null))).toMatchObject({ template: 'clickRoom', text: 'Click room B2.' });
    game.select('B2');
    expect(instructionFor(input(game, null)).template).toBe('typeNumber');
    expect(instructionFor(input(game, '5'))).toMatchObject({ template: 'pressEnter', text: 'Press Enter!' });
    expect(instructionFor(input(game, '0')).template).toBe('fixNumber');
    expect(instructionFor(input(game, '=A1')).template).toBe('fixNumber');
  });

  it('Level 2 walks click target, press =, click source, press Enter, and fixes a wrong reference', () => {
    const game = start(1);
    const lvl = game.getSnapshot().level;
    const o = lvl.objectives.find((x) => x.kind === 'guestReachesRoom')!;
    if (o.kind !== 'guestReachesRoom') throw new Error('shape');
    const source = lvl.rooms.find((r) => r.id === o.sourceRoomId)!.cell;
    const target = lvl.rooms.find((r) => r.id === o.targetRoomId)!.cell;
    game.select(source);
    expect(instructionFor(input(game, null)).text).toBe(`Click room ${target}. The guest wants to go there.`);
    game.select(target);
    expect(instructionFor(input(game, '4')).template).toBe('pressEquals');
    expect(instructionFor(input(game, '=')).text).toBe(`Now click room ${source}.`);
    expect(instructionFor(input(game, `=${source.toLowerCase()}`)).text).toBe(`Press Enter! ${target} will follow ${source}.`);
    expect(instructionFor(input(game, '=C3')).text).toBe(`${target} should read =${source}. Press ⌫ and try again.`);
  });

  it('Level 3 leads with the first hop, then the second, and fixes C1 =A1 toward B1', () => {
    const game = start(2);
    game.select('A3');
    expect(instructionFor(input(game, null)).text).toBe('Click room B1. The guest wants to go there.');
    game.select('B1');
    expect(instructionFor(input(game, '=')).text).toBe('Now click room A1.');
    game.commit('B1', '=A1');
    expect(instructionFor(input(game, null)).text).toBe('Click room C1. The guest wants to go there.');
    game.select('C1');
    expect(instructionFor(input(game, '=')).text).toBe('Now click room B1.');
    expect(instructionFor(input(game, '=B1')).text).toBe('Press Enter! C1 will follow B1.');
    expect(instructionFor(input(game, '=A1'))).toMatchObject({ template: 'fixReference', text: 'C1 should read =B1. Press ⌫ and try again.' });
  });

  it('every steps Level is one the scripted player below covers', () => {
    const steps = texts.map((_, i) => i).filter((i) => start(i).getSnapshot().guide.mode === 'steps');
    expect(steps).toEqual([0, 1, 2, 3]);
  });

  it('Level 4 walks =, SUM(, drag, ), Enter, and fixes a wrong SUM', () => {
    const game = start(3);
    game.select('B2');
    const steps: Array<[string, string]> = [
      ['', 'pressEquals'],
      ['=', 'pressSum'],
      ['=SUM(', 'dragRange'],
      ['=SUM(A1:C1', 'pressClose'],
      ['= sum( a1:c1 )', 'pressEnter'],
      ['=SUM(A1:B1)', 'fixSum'],
    ];
    for (const [draft, template] of steps) expect(instructionFor(input(game, draft)).template, draft).toBe(template);
    expect(instructionFor(input(game, '=SUM(')).text).toBe('Drag from room A1 to room C1.');
  });
});

describe('instructionFor: priority and modes', () => {
  it('puts the Tutorial line first, then the alert, then the hint, then the mode line', () => {
    const game = start(0);
    const all = { tutorialLine: 'T', alert: 'A', hint: 'H' };
    expect(instructionFor(input(game, null, all))).toEqual({ text: 'T', kind: 'tutorial' });
    expect(instructionFor(input(game, null, { ...all, tutorialLine: null }))).toEqual({ text: 'A', kind: 'alert' });
    expect(instructionFor(input(game, null, { alert: null, hint: 'H' }))).toEqual({ text: 'H', kind: 'hint' });
  });

  it('nudge mode gives the opening note; goal mode the first unmet goal; the Sandbox free play', () => {
    const l4 = start(4);
    expect(instructionFor(input(l4, null))).toEqual({ text: l4.getSnapshot().level.notes.opening, kind: 'nudge' });
    const l5 = start(5);
    expect(instructionFor(input(l5, null))).toEqual({ text: l5.getSnapshot().goals.items[0]!.text, kind: 'goal' });
    const sandboxLevel = JSON.parse(sandboxText);
    const g = start(0);
    const sandboxInput = input(g, null, { level: sandboxLevel, mode: 'goal', objectives: { statuses: [], allMet: true }, goalLabels: [] });
    expect(instructionFor(sandboxInput)).toEqual({ text: INSTRUCTION_COPY.freePlay, kind: 'goal' });
  });

  it('says solved once every objective is met', () => {
    const game = start(0);
    game.commit('B2', '5');
    expect(instructionFor(input(game, null))).toEqual({ text: INSTRUCTION_COPY.solved, kind: 'done' });
  });

  it('a commit that leaves the hotel haunted becomes the alert until the next commit', () => {
    const game = start(1);
    game.commit('A1', '=A1');
    expect(game.getSnapshot().guide.alert).toBe(game.getSnapshot().note);
    expect(instructionFor(input(game, null)).kind).toBe('alert');
    game.commit('A1', '7');
    expect(game.getSnapshot().guide.alert).toBeNull();
  });

  it('a hint stays until the next commit', () => {
    const game = start(1);
    game.showHint();
    expect(instructionFor(input(game, null))).toEqual({ text: game.getSnapshot().level.notes.hint, kind: 'hint' });
    game.commit('C3', '1');
    expect(game.getSnapshot().guide.hint).toBeNull();
  });

  // Filled templates and Goal_Labels are at most 80 characters. The nudge line is the Level's own opening
  // note, which the Level files keep at most 120 (Level copy does not change in this spec).
  it('keeps every filled template line at most 80 characters in every Level and situation', () => {
    for (let i = 0; i < texts.length; i += 1) {
      const game = start(i);
      const level = game.getSnapshot().level;
      for (const room of level.rooms) {
        game.select(room.cell);
        for (const d of [null, '', '5', '0', '=', '=A1', '=SUM(', '=SUM(A1:C1', '=SUM(A1:C1)', '=C3']) {
          const line = instructionFor(input(game, d));
          if (line.kind === 'nudge') {
            expect(line.text.length).toBeLessThanOrEqual(120);
            continue;
          }
          expect(line.text.length, `${level.id} ${room.cell} ${d}`).toBeLessThanOrEqual(MAX_INSTRUCTION);
        }
      }
    }
  });

  it('rangeOf writes the lowest Cell first', () => {
    expect(rangeOf(['C1', 'A1', 'B1'])).toBe('A1:C1');
    expect(rangeOf(['B2', 'B1'])).toBe('B1:B2');
    expect(rangeOf(['B2'])).toBe('B2');
  });
});

describe('a scripted player that only follows the Instruction_Line solves the steps Levels 1 to 4', () => {
  for (const index of [0, 1, 2, 3]) {
    it(`solves Level ${index + 1}`, () => {
      const game = start(index);
      // Start away from the target so the line has to say where to click.
      game.select('A3');
      let draft: string | null = null;
      for (let step = 0; step < 20 && !game.getSnapshot().objectives.allMet; step += 1) {
        const line = instructionFor(input(game, draft));
        const s = game.getSnapshot();
        const append = (text: string): void => {
          const base = draft ?? '';
          draft = insertAt(base, base.length, base.length, text)!.draft;
        };
        switch (line.template) {
          case 'clickRoom': {
            const cell = /room ([A-Z][0-9])/.exec(line.text)![1]!;
            game.clickCell(cell);
            draft = null;
            break;
          }
          case 'typeNumber':
            append('5');
            break;
          case 'pressEquals':
            draft = '';
            append('=');
            break;
          case 'clickSource':
            append(/room ([A-Z][0-9])/.exec(line.text)![1]!);
            break;
          case 'pressSum':
            append('SUM(');
            break;
          case 'dragRange': {
            const m = /room ([A-Z][0-9]) to room ([A-Z][0-9])/.exec(line.text)!;
            append(dragRange(m[1]!, m[2]!, s.level.grid));
            break;
          }
          case 'pressClose':
            append(')');
            break;
          case 'pressEnter':
            game.commit(s.selection, draft ?? '');
            draft = null;
            break;
          default:
            throw new Error(`unexpected line: ${line.kind} ${line.template} ${line.text}`);
        }
      }
      expect(game.getSnapshot().objectives.allMet).toBe(true);
    });
  }
});
