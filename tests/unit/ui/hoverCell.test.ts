import { describe, expect, it } from 'vitest';
import { applyHover } from '../../../src/ui/ledger/cell';
import ledgerSource from '../../../src/ui/ledger/Ledger.ts?raw';
import mainSource from '../../../src/main.ts?raw';

function cells() {
  const map = new Map<string, { dataset: Record<string, string | undefined> }>();
  for (const a of ['A1', 'B1', 'B2']) map.set(a, { dataset: {} });
  return map;
}

describe('Ledger hover (Charm 16.3, 16.4, 16.7)', () => {
  it('sets data-hover on the hovered Cell only', () => {
    const map = cells();
    expect(applyHover(map, 'B1')).toBe('B1');
    expect(map.get('B1')!.dataset['hover']).toBe('true');
    expect(map.get('A1')!.dataset['hover']).toBeUndefined();
    expect(applyHover(map, 'B2')).toBe('B2');
    expect(map.get('B1')!.dataset['hover']).toBeUndefined();
    expect(map.get('B2')!.dataset['hover']).toBe('true');
  });

  it('clears the hover when the pointer leaves (null) or the address is not a Cell', () => {
    const map = cells();
    applyHover(map, 'A1');
    expect(applyHover(map, null)).toBeNull();
    expect(map.get('A1')!.dataset['hover']).toBeUndefined();
    applyHover(map, 'A1');
    expect(applyHover(map, 'Z9')).toBeNull();
    expect(map.get('A1')!.dataset['hover']).toBeUndefined();
  });

  it('styles hover as a dashed pink outline with a pin, different from selection and focus', () => {
    expect(ledgerSource).toContain('.c13-cell[data-hover="true"] { outline: 3px dashed #ff4fa3');
    expect(ledgerSource).toContain('.c13-cell[data-hover="true"]::before');
    expect(ledgerSource).toContain('setHoverCell');
    // Selection is a solid cyan ring with a corner square (Mansion task 6); focus is a dotted rack outline.
    expect(ledgerSource).toContain('.c13-cell[aria-selected="true"] { outline: 3px solid ${T.cyan}');
    expect(ledgerSource).toContain('.c13-cell[aria-selected="true"]::after');
    expect(ledgerSource).toContain('.c13-grid:focus-visible { outline: 3px dotted');
  });

  it('main.ts wires the Hotel hover to the Ledger with an address only', () => {
    expect(mainSource).toContain('hotel.onSlotHover((address) => ledgerView.setHoverCell(address))');
  });
});
