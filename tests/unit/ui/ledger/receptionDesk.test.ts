// Mansion task 6 (with handovers/15): the Ledger restyled as the hotel's reception desk.
import { describe, expect, it } from 'vitest';
import ledgerSource from '../../../../src/ui/ledger/Ledger.ts?raw';
import controlsSource from '../../../../src/ui/ledger/controls.ts?raw';
import formulaBarSource from '../../../../src/ui/ledger/formulaBar.ts?raw';
import goalBarSource from '../../../../src/ui/ledger/goalBar.ts?raw';
import mainSource from '../../../../src/main.ts?raw';
import { applyCycle, isPlainNumber, rackRows } from '../../../../src/ui/ledger/cell';
import { formulaChips } from '../../../../src/ui/ledger/formulaBar';
import type { CellAddress } from '../../../../src/evaluator/types';

type FakeCell = { dataset: Record<string, string | undefined> };

describe('plain numbers (Requirement 12.2)', () => {
  it('marks one to three digits as a plain number', () => {
    for (const text of ['0', '7', '42', '999']) expect(isPlainNumber(text)).toBe(true);
  });

  it('never marks formulas, blanks or rejected text', () => {
    for (const text of ['', '=A1', '=SUM(A1:C1)', '-1', '1.5', '1000', ' 4', '4 ', 'abc']) {
      expect(isPlainNumber(text)).toBe(false);
    }
  });

  it('the Ledger adds .c13-num only for plain numbers and shows a formula as value plus small text', () => {
    expect(ledgerSource).toContain("} else if (isPlainNumber(raw)) {");
    expect(ledgerSource).toContain("num.className = 'c13-num';");
    expect(ledgerSource).toContain("formula.className = 'c13-formula';");
    expect(ledgerSource).toContain('.c13-cell .c13-num { font: 700 28px/1.1 "Caveat", cursive;');
  });
});

describe('key rack layout (handovers/15)', () => {
  it('puts the top floor first and the ground floor (row 1) last', () => {
    expect(rackRows({ columns: 3, rows: 3 })).toEqual([3, 2, 1]);
    expect(rackRows({ columns: 6, rows: 6 })).toEqual([6, 5, 4, 3, 2, 1]);
  });

  it('builds the rack from rackRows with no row or column headers', () => {
    expect(ledgerSource).toContain('for (const r of rackRows(grid)) {');
    expect(ledgerSource).not.toContain('c13-head');
    expect(ledgerSource).not.toContain("createElement('h1')");
    expect(ledgerSource).not.toContain('The Ledger');
  });

  it('gives each tile a brass room plate, a hanging key and a skull for loops', () => {
    expect(ledgerSource).toContain("plate.className = 'c13-plate';");
    expect(ledgerSource).toContain("for (const name of ['c13-key', 'c13-skull', 'c13-eyes'])");
    expect(ledgerSource).toContain('.c13-cell[data-lit="true"] .c13-key { display: none; }');
    expect(ledgerSource).toContain('.c13-cell[data-cycle="true"] .c13-skull { display: block; }');
  });

  it('shrinks the tiles for grids larger than 3 by 3 (the sandbox)', () => {
    expect(ledgerSource).toContain('const small = grid.rows > 3 || grid.columns > 3;');
    expect(ledgerSource).toContain("rack.classList.toggle('c13-rack-small', small);");
  });

  it('reserves an empty slot for the Formula_Buttons and keeps the note line for the Ghost line', () => {
    // Mansion task 7 fills the slot with the Formula_Buttons.
    expect(ledgerSource).toContain('const keysSlot = keys.element;');
    expect(ledgerSource).toContain('root.append(goalBar.element, margin, rack, stampNote, bar.element, keysSlot, footer, liveEl);');
  });
});

describe('selection and cycle marks (Requirements 12.4, 12.5)', () => {
  it('draws the selected tile with a cyan ring, a corner square and a soft pulse', () => {
    expect(ledgerSource).toContain('.c13-cell[aria-selected="true"] { outline: 3px solid ${T.cyan}');
    expect(ledgerSource).toContain('.c13-cell[aria-selected="true"]::after');
    expect(ledgerSource).toContain("el.setAttribute('aria-selected', String(selected));");
  });

  it('sets data-cycle on loop tiles and draws them with a red glow', () => {
    const cells = new Map<CellAddress, FakeCell>([
      ['A2', { dataset: {} }],
      ['B2', { dataset: {} }],
    ]);
    applyCycle(cells as unknown as Map<CellAddress, HTMLElement>, ['A2'] as CellAddress[], true);
    expect(cells.get('A2')!.dataset['cycle']).toBe('true');
    expect(cells.get('B2')!.dataset['cycle']).toBeUndefined();
    expect(ledgerSource).toMatch(/\.c13-cell\[data-cycle="true"\] \{ box-shadow:[^}]*rgba\(224, 33, 58/);
  });
});

describe('guest book chips (handovers/15)', () => {
  it('draws brass chips for = and SUM(, a cyan chip per reference and one chip per range', () => {
    expect(formulaChips('=SUM(A1:C1)')).toEqual([
      { kind: 'brass', text: '=' },
      { kind: 'brass', text: 'SUM(' },
      { kind: 'range', text: 'A1 to C1' },
      { kind: 'brass', text: ')' },
    ]);
    expect(formulaChips('=b2')).toEqual([{ kind: 'brass', text: '=' }, { kind: 'ref', text: 'B2' }]);
  });

  it('shows no chips for plain numbers or blanks', () => {
    expect(formulaChips('7')).toEqual([]);
    expect(formulaChips('')).toEqual([]);
  });

  it('keeps the chips out of the accessibility tree; the real input carries the text', () => {
    expect(formulaBarSource).toContain("chipRow.setAttribute('aria-hidden', 'true');");
  });
});

describe('controls and motion (Requirements 12.6, 20.3, 21.1)', () => {
  it('keeps the brass icon row in one line with 44 px targets and real names', () => {
    expect(controlsSource).toContain('min-height:44px');
    expect(controlsSource).toContain("element.style.cssText = 'display:flex;gap:4px;align-items:flex-start;'");
    expect(ledgerSource).toContain('min-width: 48px; min-height: 44px;');
    expect(ledgerSource).toContain("hintButton.setAttribute('aria-label', 'Hint')");
    expect(ledgerSource).toContain("restartButton.setAttribute('aria-label', 'Restart level')");
    expect(mainSource).toContain('ledgerView.toolbar.appendChild(controls.element);');
  });

  it('uses no monospace face anywhere the player looks', () => {
    for (const source of [ledgerSource, controlsSource, formulaBarSource, goalBarSource]) {
      expect(source).not.toContain('monospace');
      expect(source).not.toContain('JetBrains Mono');
    }
  });

  it('switches off every desk animation under reduced motion', () => {
    for (const rule of [
      '.c13-ledger.c13-reduced .c13-cell { transition: none; }',
      '.c13-ledger.c13-reduced .c13-cell[aria-selected="true"], .c13-ledger.c13-reduced .c13-cell[aria-selected="true"] .c13-key { animation: none; }',
      '.c13-ledger.c13-reduced .c13-cell[data-cycle="true"] { animation: none; }',
      '.c13-ledger.c13-reduced .c13-footer .c13-hint { animation: none; }',
      '.c13-ledger.c13-reduced .c13-cell .c13-eyes',
      '.c13-ledger.c13-reduced .c13-cell[data-target="true"] { animation: none;',
    ]) {
      expect(ledgerSource).toContain(rule);
    }
  });

  it('keeps the real formula input and draws icons with CSS and inline SVG only', () => {
    expect(formulaBarSource).toContain("input.type = 'text';");
    for (const source of [ledgerSource, controlsSource]) {
      expect(source).not.toMatch(/\.(png|jpe?g|gif|webp)\b/);
    }
  });
});
