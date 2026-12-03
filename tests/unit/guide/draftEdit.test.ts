import { describe, expect, it } from 'vitest';
import { backspaceAt, buttonText, dragRange, insertAt, isFormulaDraft, MAX_DRAFT, visibleButtons } from '../../../src/guide/draftEdit';

const grid = { columns: 3, rows: 3 };

describe('insertAt', () => {
  it('inserts at the start, middle and end, and over a selection', () => {
    expect(insertAt('', 0, 0, 'A1')).toEqual({ draft: 'A1', cursor: 2 });
    expect(insertAt('=', 1, 1, 'A1')).toEqual({ draft: '=A1', cursor: 3 });
    expect(insertAt('=SUM()', 5, 5, 'A1:C1')).toEqual({ draft: '=SUM(A1:C1)', cursor: 10 });
    expect(insertAt('=B2', 1, 3, 'A1')).toEqual({ draft: '=A1', cursor: 3 });
    expect(insertAt('=B2', 3, 1, 'A1')).toEqual({ draft: '=A1', cursor: 3 });
  });

  it('returns null when the Draft would pass 64 characters', () => {
    const full = 'x'.repeat(MAX_DRAFT - 1);
    expect(insertAt(full, full.length, full.length, '1')?.draft.length).toBe(MAX_DRAFT);
    expect(insertAt(full, full.length, full.length, 'A1')).toBeNull();
  });
});

describe('backspaceAt', () => {
  it('removes the character before the cursor, or the selection, and stops at 0', () => {
    expect(backspaceAt('=A1', 3, 3)).toEqual({ draft: '=A', cursor: 2 });
    expect(backspaceAt('=SUM(A1', 1, 5)).toEqual({ draft: '=A1', cursor: 1 });
    expect(backspaceAt('=A1', 0, 0)).toEqual({ draft: '=A1', cursor: 0 });
    expect(backspaceAt('', 0, 0)).toEqual({ draft: '', cursor: 0 });
  });
});

describe('isFormulaDraft', () => {
  it('is true only for text that starts with =', () => {
    expect(isFormulaDraft('=')).toBe(true);
    expect(isFormulaDraft('  =A1')).toBe(true);
    expect(isFormulaDraft('5')).toBe(false);
    expect(isFormulaDraft('')).toBe(false);
  });
});

describe('dragRange', () => {
  it('writes one-row and one-column ranges with the lower Cell first', () => {
    expect(dragRange('A1', 'C1', grid)).toBe('A1:C1');
    expect(dragRange('C1', 'A1', grid)).toBe('A1:C1');
    expect(dragRange('B1', 'B2', grid)).toBe('B1:B2');
    expect(dragRange('B2', 'B1', grid)).toBe('B1:B2');
  });

  it('gives one Cell when press and release are the same Cell', () => {
    expect(dragRange('B2', 'B2', grid)).toBe('B2');
  });

  it('snaps a diagonal drag to the longer distance; a tie keeps the row', () => {
    expect(dragRange('A1', 'C2', grid)).toBe('A1:C1');
    expect(dragRange('A1', 'B3', grid)).toBe('A1:A3');
    expect(dragRange('A1', 'B2', grid)).toBe('A1:B1');
  });
});

describe('visibleButtons and buttonText', () => {
  it('shows the Level groups, then always ⌫ and Enter', () => {
    const kinds = (g: Parameters<typeof visibleButtons>[0]) => visibleButtons(g).map((b) => (b.kind === 'digit' ? b.digit : b.kind));
    expect(kinds({ mode: 'steps', buttons: ['digits'] })).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 'backspace', 'enter']);
    expect(kinds({ mode: 'steps', buttons: ['='] })).toEqual(['=', 'backspace', 'enter']);
    expect(kinds({ mode: 'steps', buttons: [')', 'SUM(', '='] })).toEqual(['=', 'SUM(', ')', 'backspace', 'enter']);
    expect(kinds(undefined)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, '=', 'SUM(', ')', 'backspace', 'enter']);
  });

  it('gives the text each symbol inserts', () => {
    expect(buttonText('digit', 7)).toBe('7');
    expect(buttonText('=')).toBe('=');
    expect(buttonText('SUM(')).toBe('SUM(');
    expect(buttonText(')')).toBe(')');
  });
});
