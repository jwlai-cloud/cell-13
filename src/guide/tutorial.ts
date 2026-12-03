// The Tutorial of Level 1 (Mansion design B, Requirement 16). Pure: a step reducer and the targets each
// step rings. The store feeds it events; the overlay and the ghost read the step.
import type { CellAddress } from '../evaluator/types';

export type TutorialStep = 1 | 2 | 3 | 'done';

export type TutorialEvent =
  | { type: 'click'; cell: CellAddress }
  | { type: 'select'; cell: CellAddress }
  | { type: 'draft'; cell: CellAddress; text: string }
  | { type: 'commit'; cell: CellAddress; text: string }
  | { type: 'skip' };

export type TutorialAnchor = 'cell' | 'formulaBar' | 'digits' | 'enter';

/** The one Cell the Tutorial is about. */
export const TUTORIAL_CELL: CellAddress = 'B2';

/** A whole number from 1 to 999 written with digits only (no `=`): the text that lights the room. */
export function isLightingNumber(text: string): boolean {
  const t = text.trim();
  return /^[0-9]{1,3}$/.test(t) && Number(t) >= 1;
}

export function stepTutorial(step: TutorialStep, event: TutorialEvent): TutorialStep {
  if (step === 'done') return 'done';
  if (event.type === 'skip') return 'done';
  const onCell = event.cell === TUTORIAL_CELL;
  switch (event.type) {
    case 'commit':
      return onCell && isLightingNumber(event.text) ? 'done' : step;
    case 'click':
    case 'select':
      if (onCell) return step === 1 ? 2 : step;
      // Another Cell: step 1 waits, and moving away during step 2 or 3 starts over.
      return 1;
    case 'draft':
      if (!onCell) return step;
      if (isLightingNumber(event.text)) return 3;
      return step === 3 ? 2 : step;
  }
}

/** What each step rings: the room in the Hotel and the Ledger anchors. */
export function tutorialTargets(step: TutorialStep): { hotelCell: CellAddress | null; ledger: TutorialAnchor[] } {
  if (step === 1) return { hotelCell: TUTORIAL_CELL, ledger: ['cell'] };
  if (step === 2) return { hotelCell: null, ledger: ['formulaBar', 'digits'] };
  if (step === 3) return { hotelCell: null, ledger: ['enter'] };
  return { hotelCell: null, ledger: [] };
}

/** The ghost's line for a step, or null when the Tutorial is done. */
export function tutorialLine(step: TutorialStep | null, lines: readonly [string, string, string] | readonly string[]): string | null {
  if (step === null || step === 'done') return null;
  return lines[step - 1] ?? null;
}
