import { describe, expect, it } from 'vitest';
import { keyAction, slotAction } from '../../../../src/ui/ledger/insert';
import ledgerSource from '../../../../src/ui/ledger/Ledger.ts?raw';
import mainSource from '../../../../src/main.ts?raw';

describe('slotAction: a room or tile click on the Ledger Draft', () => {
  it('inserts the address at the cursor of an open = Draft', () => {
    expect(slotAction({ editing: true, draft: '=' }, { start: 1, end: 1 }, 'A1')).toEqual({ kind: 'insert', edit: { draft: '=A1', cursor: 3 } });
    expect(slotAction({ editing: true, draft: '=SUM()' }, { start: 5, end: 5 }, 'A1:C1')).toEqual({
      kind: 'insert',
      edit: { draft: '=SUM(A1:C1)', cursor: 10 },
    });
  });

  it('selects the Cell when no edit is open or the Draft is not a formula', () => {
    expect(slotAction({ editing: false, draft: '' }, { start: 0, end: 0 }, 'A1')).toEqual({ kind: 'select' });
    expect(slotAction({ editing: true, draft: '5' }, { start: 1, end: 1 }, 'A1')).toEqual({ kind: 'select' });
  });

  it('shrugs when the insert would pass 64 characters', () => {
    const long = `=${'1'.repeat(62)}`;
    expect(slotAction({ editing: true, draft: long }, { start: 63, end: 63 }, 'A1')).toEqual({ kind: 'shrug' });
  });
});

describe('keyAction: a digit or symbol button', () => {
  it('starts a new Draft holding only its text when no edit is open', () => {
    expect(keyAction({ editing: false, draft: '' }, { start: 0, end: 0 }, '=')).toEqual({ kind: 'insert', edit: { draft: '=', cursor: 1 } });
  });

  it('inserts at the cursor of an open Draft, and shrugs past 64 characters', () => {
    expect(keyAction({ editing: true, draft: '1' }, { start: 1, end: 1 }, '2')).toEqual({ kind: 'insert', edit: { draft: '12', cursor: 2 } });
    expect(keyAction({ editing: true, draft: 'x'.repeat(64) }, { start: 64, end: 64 }, '2')).toEqual({ kind: 'shrug' });
  });
});

describe('Ledger wiring for clicks and the Instruction_Line', () => {
  it('a tile mousedown with an = Draft inserts instead of selecting', () => {
    expect(ledgerSource).toContain('if (insertReference(address, address)) return;');
  });

  it('room clicks and drags from the Hotel reach the Ledger, which falls back to clickCell', () => {
    expect(mainSource).toContain('hotel.onSlotClick((cell) => ledgerView.slotClicked(cell));');
    expect(mainSource).toContain('hotel.onSlotDrag((from, to) => ledgerView.slotDragged(from, to));');
    expect(ledgerSource).toContain('deps.clickCell(cell);');
    expect(ledgerSource).toContain('insertReference(dragRange(from, to, grid), from)');
  });

  it('the Instruction_Line replaces the margin note and is announced only on a commit, hint, Tutorial step or new Level', () => {
    expect(ledgerSource).toContain("margin.className = 'c13-margin c13-instruction';");
    // Mansion task 8 adds the Tutorial step to the announce reasons (Requirement 16.9).
    for (const reason of [
      'prev.result !== next.result',
      'prev.guide.hint !== next.guide.hint',
      'prev.levelStartTick !== next.levelStartTick',
      'prev.guide.tutorialStep !== next.guide.tutorialStep',
    ]) {
      expect(ledgerSource).toContain(reason);
    }
    expect(mainSource).not.toContain('ledgerView.writeNote(');
    // notes.solved goes on the Complete_Card body.
    expect(mainSource).toContain('completeCard.setBody(s.level.notes.solved);');
  });
});
