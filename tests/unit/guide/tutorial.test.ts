import { describe, expect, it } from 'vitest';
import { isLightingNumber, stepTutorial, tutorialLine, tutorialTargets, type TutorialStep } from '../../../src/guide/tutorial';
import { TUTORIAL_LINES } from '../../../src/auditor/uiCopy';

describe('stepTutorial (Mansion design B transition table)', () => {
  const rows: Array<[TutorialStep, Parameters<typeof stepTutorial>[1], TutorialStep]> = [
    [1, { type: 'click', cell: 'B2' }, 2],
    [1, { type: 'select', cell: 'B2' }, 2],
    [1, { type: 'draft', cell: 'B2', text: '5' }, 3],
    [1, { type: 'commit', cell: 'B2', text: '5' }, 'done'],
    [2, { type: 'commit', cell: 'B2', text: '999' }, 'done'],
    [3, { type: 'commit', cell: 'B2', text: '1' }, 'done'],
    [2, { type: 'draft', cell: 'B2', text: '7' }, 3],
    [2, { type: 'select', cell: 'A1' }, 1],
    [3, { type: 'select', cell: 'C3' }, 1],
    [3, { type: 'click', cell: 'A2' }, 1],
    [3, { type: 'draft', cell: 'B2', text: '' }, 2],
    [3, { type: 'draft', cell: 'B2', text: '0' }, 2],
    [3, { type: 'draft', cell: 'B2', text: '=A1' }, 2],
    [1, { type: 'skip' }, 'done'],
    [2, { type: 'skip' }, 'done'],
    [3, { type: 'skip' }, 'done'],
    ['done', { type: 'click', cell: 'B2' }, 'done'],
    ['done', { type: 'select', cell: 'A1' }, 'done'],
  ];
  for (const [from, event, to] of rows) {
    it(`${String(from)} --${event.type}${'cell' in event ? ` ${event.cell}` : ''}${'text' in event ? ` "${event.text}"` : ''}--> ${String(to)}`, () => {
      expect(stepTutorial(from, event)).toBe(to);
    });
  }

  it('leaves the step alone for anything else', () => {
    expect(stepTutorial(1, { type: 'click', cell: 'A1' })).toBe(1);
    expect(stepTutorial(2, { type: 'click', cell: 'B2' })).toBe(2);
    expect(stepTutorial(2, { type: 'draft', cell: 'B2', text: '0' })).toBe(2);
    expect(stepTutorial(2, { type: 'draft', cell: 'A1', text: '5' })).toBe(2);
    expect(stepTutorial(3, { type: 'draft', cell: 'B2', text: '12' })).toBe(3);
    expect(stepTutorial(2, { type: 'commit', cell: 'B2', text: '0' })).toBe(2);
    expect(stepTutorial(3, { type: 'commit', cell: 'A1', text: '5' })).toBe(3);
  });

  it('a lighting number is a whole number from 1 to 999 with digits only', () => {
    expect(isLightingNumber('1')).toBe(true);
    expect(isLightingNumber(' 42 ')).toBe(true);
    expect(isLightingNumber('999')).toBe(true);
    expect(isLightingNumber('0')).toBe(false);
    expect(isLightingNumber('1000')).toBe(false);
    expect(isLightingNumber('=5')).toBe(false);
    expect(isLightingNumber('-3')).toBe(false);
    expect(isLightingNumber('')).toBe(false);
  });
});

describe('tutorialTargets and tutorialLine', () => {
  it('step 1 rings room B2 and Cell B2; step 2 the Formula_Bar and digits; step 3 Enter', () => {
    expect(tutorialTargets(1)).toEqual({ hotelCell: 'B2', ledger: ['cell'] });
    expect(tutorialTargets(2)).toEqual({ hotelCell: null, ledger: ['formulaBar', 'digits'] });
    expect(tutorialTargets(3)).toEqual({ hotelCell: null, ledger: ['enter'] });
    expect(tutorialTargets('done')).toEqual({ hotelCell: null, ledger: [] });
  });

  it('each step says its line', () => {
    expect(tutorialLine(1, TUTORIAL_LINES)).toBe('Click my room!');
    expect(tutorialLine(2, TUTORIAL_LINES)).toBe('Type any number.');
    expect(tutorialLine(3, TUTORIAL_LINES)).toBe('Press Enter!');
    expect(tutorialLine('done', TUTORIAL_LINES)).toBeNull();
    expect(tutorialLine(null, TUTORIAL_LINES)).toBeNull();
  });
});
