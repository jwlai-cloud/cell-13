import { describe, expect, it } from 'vitest';
import { loadLevelFromJson } from '../../../src/level/validate';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';
import level3Text from '../../../levels/level-3.json?raw';
import level4Text from '../../../levels/level-4.json?raw';
import level5Text from '../../../levels/level-5.json?raw';
import level6Text from '../../../levels/level-6.json?raw';
import level7Text from '../../../levels/level-7.json?raw';
import level8Text from '../../../levels/level-8.json?raw';
import sandboxText from '../../../levels/sandbox.json?raw';

const files: Record<string, string> = {
  'level-1.json': level1Text,
  'level-2.json': level2Text,
  'level-3.json': level3Text,
  'level-4.json': level4Text,
  'level-5.json': level5Text,
  'level-6.json': level6Text,
  'level-7.json': level7Text,
  'level-8.json': level8Text,
  'sandbox.json': sandboxText,
};

/** The eight Levels in play order (More rounds brief, handovers/18). */
const LEVEL_FILES = ['level-1.json', 'level-2.json', 'level-3.json', 'level-4.json', 'level-5.json', 'level-6.json', 'level-7.json', 'level-8.json'];

function load(file: string) {
  const result = loadLevelFromJson(files[file] ?? '');
  if (!result.ok) throw new Error(`${file}: ${result.fieldPath}: ${result.reason}`);
  return result.level;
}

describe('shipped levels', () => {
  it('ships eight Levels in the new order, so the Goal_Bar can read "of 8"', () => {
    expect(LEVEL_FILES.map((f) => load(f).id)).toEqual(['level-1', 'level-2', 'level-3', 'level-4', 'level-5', 'level-6', 'level-7', 'level-8']);
    expect(LEVEL_FILES.map((f) => load(f).name)).toEqual([
      'Lights On',
      'The Corridor',
      'The Chain',
      'The Long Table',
      'The Loop',
      'The Tower',
      'The Séance',
      'Cell 13',
    ]);
  });

  it('loads and validates Level 1 "Lights On"', () => {
    const level = load('level-1.json');
    expect(level.rooms.map((r) => r.cell)).toEqual(['B2']);
    expect(level.guests).toHaveLength(1);
    expect(level.objectives.map((o) => o.kind)).toEqual(['roomLit']);
  });

  it('loads and validates Level 2 "The Corridor"', () => {
    const level = load('level-2.json');
    expect(level.rooms.length).toBeGreaterThanOrEqual(2);
    expect(level.objectives.some((o) => o.kind === 'guestReachesRoom')).toBe(true);
    expect(level.storedSolution).toEqual([{ cell: 'B1', text: '=A1' }]);
  });

  it('loads and validates Level 3 "The Chain": the porter, two hops, A1 holds 3', () => {
    const level = load('level-3.json');
    expect(level.grid).toEqual({ columns: 3, rows: 3 });
    expect(level.initialCells).toEqual({ A1: '3' });
    expect(level.rooms.map((r) => r.cell)).toEqual(['A1', 'B1', 'C1']);
    expect(level.guests).toEqual([expect.objectContaining({ id: 'porter', roomId: 'lobby', trait: 'suitcase' })]);
    expect(level.objectives).toEqual([
      { kind: 'guestReachesRoom', guestId: 'porter', sourceRoomId: 'lobby', targetRoomId: 'annex', label: 'Send the suitcase to B1' },
      { kind: 'guestReachesRoom', guestId: 'porter', sourceRoomId: 'annex', targetRoomId: 'suite', label: 'Then on to C1' },
    ]);
    expect(level.storedSolution).toEqual([
      { cell: 'B1', text: '=A1' },
      { cell: 'C1', text: '=B1' },
    ]);
  });

  it('loads and validates Level 4 "The Long Table"', () => {
    const level = load('level-4.json');
    expect(level.grid).toEqual({ columns: 3, rows: 3 });
    expect(level.rooms.map((r) => r.cell)).toEqual(['A1', 'B1', 'C1', 'B2']);
    expect(level.rooms.find((r) => r.cell === 'B2')?.span).toBe(3);
    expect(level.guests.map((g) => g.trait).sort()).toEqual(['hat', 'monocle', 'suitcase']);
    expect(level.guests.every((g) => (g.wish ?? '').length > 0)).toBe(true);
    expect(level.objectives.map((o) => o.kind)).toEqual(['roomLit', 'roomSumsRooms']);
    expect(level.objectives.every((o) => (o.label ?? '').length > 0)).toBe(true);
    expect(level.initialCells).toEqual({ A1: '4', B1: '7', C1: '9' });
    expect(level.storedSolution).toEqual([{ cell: 'B2', text: '=SUM(A1:C1)' }]);
    expect(level.notes.hint).toContain('=SUM(A1:C1)');
  });

  it('loads and validates Level 5 "The Loop" and Level 8 "Cell 13"', () => {
    const loop = load('level-5.json');
    expect(loop.initialCells).toEqual({ A2: '=C2', B2: '=A2', C2: '=B2' });
    expect(loop.objectives.map((o) => o.kind)).toEqual(['noCycle', 'roomsLit']);
    expect(loop.storedSolution).toEqual([{ cell: 'C2', text: '5' }]);
    const last = load('level-8.json');
    expect(last.finale).toBe('thirteenthRoom');
    expect(last.objectives.map((o) => o.kind)).toEqual(['cellEqualsViaFormula']);
    expect(last.storedSolution).toEqual([{ cell: 'C3', text: '=SUM(B1:B2)' }]);
  });

  it('loads and validates Level 6 "The Tower": a column of 2, 5 and 1, the cellar 4 in B1', () => {
    const level = load('level-6.json');
    expect(level.initialCells).toEqual({ A1: '2', A2: '5', A3: '1', B1: '4' });
    expect(level.objectives).toEqual([
      { kind: 'cellEqualsViaFormula', cell: 'B2', value: 8, label: 'Add up the whole tower in B2' },
      {
        kind: 'cellEqualsViaFormula',
        cell: 'C3',
        value: 12,
        label: 'Send the total and the cellar to the roof: make C3 equal 12 with a formula',
      },
    ]);
    expect(level.storedSolution).toEqual([
      { cell: 'B2', text: '=SUM(A1:A3)' },
      { cell: 'C3', text: '=SUM(B1:B2)' },
    ]);
    expect(level.finale).toBeUndefined();
  });

  it('loads and validates Level 7 "The Séance": B1 sums its own row', () => {
    const level = load('level-7.json');
    expect(level.initialCells).toEqual({ A1: '6', B1: '=SUM(A1:C1)', C1: '7' });
    expect(level.objectives).toEqual([
      { kind: 'noCycle', label: 'Break the loop' },
      { kind: 'cellEqualsViaFormula', cell: 'B2', value: 13, label: 'Make B2 equal 13 with a formula' },
    ]);
    expect(level.storedSolution).toEqual([
      { cell: 'B1', text: '' },
      { cell: 'B2', text: '=SUM(A1:C1)' },
    ]);
    expect(level.notes.hint.startsWith('One room is counting itself.')).toBe(true);
  });

  it('keeps formulas out of every Wish, opening note and label, and out of every hint after Level 4', () => {
    const formula = /=\s*[A-Za-z]/;
    for (const file of LEVEL_FILES) {
      const level = load(file);
      for (const g of level.guests) expect(g.wish ?? '', `${file} wish`).not.toMatch(formula);
      expect(level.notes.opening, `${file} opening`).not.toMatch(formula);
      for (const o of level.objectives) expect(o.label ?? '', `${file} label`).not.toMatch(formula);
    }
    for (const file of LEVEL_FILES.slice(4)) {
      expect(load(file).notes.hint, `${file} hint`).not.toMatch(formula);
    }
  });

  it('allows a Formula_Answer only in notes.hint of the steps Levels (1 to 4) and in guide.answer (Mansion 17.11)', () => {
    const formula = /=\s*[A-Za-z]/;
    const strings = (value: unknown, path: string, out: Array<[string, string]>): void => {
      if (typeof value === 'string') out.push([path, value]);
      else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out));
      else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) strings(v, `${path}.${k}`, out);
    };
    for (const file of LEVEL_FILES) {
      const raw = JSON.parse(files[file]!) as Record<string, unknown>;
      const steps = load(file).guide?.mode === 'steps';
      // Cell texts and the stored solution are formulas by nature; they are data, not copy.
      const { initialCells: _i, storedSolution: _s, ...copy } = raw;
      const found: Array<[string, string]> = [];
      strings(copy, '', found);
      for (const [path, text] of found) {
        const allowed = path === '.guide.answer' || (path === '.notes.hint' && steps);
        if (!allowed) expect(text, `${file} ${path}`).not.toMatch(formula);
      }
    }
  });

  it('gives every Level its guide block', () => {
    expect(load('level-1.json').guide).toEqual({ mode: 'steps', buttons: ['digits'], tutorial: true });
    expect(load('level-2.json').guide).toEqual({ mode: 'steps', buttons: ['='] });
    expect(load('level-3.json').guide).toEqual({ mode: 'steps', buttons: ['='] });
    expect(load('level-4.json').guide).toEqual({ mode: 'steps', buttons: ['=', 'SUM(', ')'] });
    expect(load('level-5.json').guide).toEqual({ mode: 'nudge', buttons: ['digits', '='] });
    expect(load('level-6.json').guide).toEqual({
      mode: 'goal',
      buttons: ['=', 'SUM(', ')'],
      answer: 'Try =SUM(A1:A3) in B2, then =SUM(B1:B2) in C3. Press Enter after each.',
    });
    expect(load('level-7.json').guide).toEqual({
      mode: 'goal',
      buttons: ['digits', '=', 'SUM(', ')'],
      answer: 'Clear B1, then write =SUM(A1:C1) in B2. Six and seven make 13. Then press Enter.',
    });
    const g8 = load('level-8.json').guide;
    expect(g8?.mode).toBe('goal');
    expect(g8?.buttons).toEqual(['=', 'SUM(', ')']);
    expect(g8?.answer).toBe('Try =SUM(B1:B2) in C3. Seven and six make 13. Then press Enter.');
    expect(load('sandbox.json').guide).toBeUndefined();
  });

  it('keeps the exact answer in the hints of the steps Levels 2 to 4', () => {
    expect(load('level-2.json').notes.hint).toContain('=A1');
    const chain = load('level-3.json').notes.hint;
    expect(chain).toContain('=A1');
    expect(chain).toContain('=B1');
    expect(load('level-4.json').notes.hint).toContain('=SUM(A1:C1)');
    expect(load('level-1.json').notes.hint.length).toBeGreaterThan(0);
  });

  it('keeps every Level note at most 120 characters', () => {
    for (const file of LEVEL_FILES) {
      const { notes } = load(file);
      for (const text of [notes.opening, notes.hint, notes.solved]) expect(text.length, file).toBeLessThanOrEqual(120);
    }
  });

  it('loads and validates the sandbox: 6 by 6, a Room for every Cell, four Guests, no objectives', () => {
    const level = load('sandbox.json');
    expect(level.grid).toEqual({ columns: 6, rows: 6 });
    expect(level.rooms).toHaveLength(36);
    expect(new Set(level.rooms.map((r) => r.cell)).size).toBe(36);
    for (const room of level.rooms) {
      const col = room.cell.charCodeAt(0) - 65;
      const row = Number(room.cell.slice(1));
      expect(room.position).toEqual({ col, floor: row - 1 });
    }
    expect(level.guests).toHaveLength(4);
    expect(level.objectives).toEqual([]);
    expect(level.storedSolution).toEqual([]);
  });

  it('keeps every Auditor note non-empty and ending in a next step', () => {
    for (const file of LEVEL_FILES) {
      const { notes } = load(file);
      for (const text of [notes.opening, notes.hint]) {
        expect(text.trim().length, file).toBeGreaterThan(0);
        expect(text.trim(), file).toMatch(/[.]$/);
      }
      expect(notes.solved.trim().length).toBeGreaterThan(0);
    }
  });
});
