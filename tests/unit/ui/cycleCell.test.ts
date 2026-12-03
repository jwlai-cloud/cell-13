import { describe, expect, it } from 'vitest';
import { applyCycle } from '../../../src/ui/ledger/cell';
import ledgerSource from '../../../src/ui/ledger/Ledger.ts?raw';
import cellSource from '../../../src/ui/ledger/cell.ts?raw';

function cells() {
  const map = new Map<string, { dataset: Record<string, string | undefined> }>();
  for (const a of ['A2', 'B2', 'C2', 'A1']) map.set(a, { dataset: {} });
  return map;
}

describe('Ledger cycle Cells (Mansion 11.7)', () => {
  it('marks every Cycle_Member Cell with data-cycle while haunted', () => {
    const map = cells();
    applyCycle(map, ['A2', 'B2', 'C2'], true);
    expect(['A2', 'B2', 'C2'].map((a) => map.get(a)!.dataset['cycle'])).toEqual(['true', 'true', 'true']);
    expect(map.get('A1')!.dataset['cycle']).toBeUndefined();
  });

  it('clears the mark when the haunt ends or the Cell leaves the loop', () => {
    const map = cells();
    applyCycle(map, ['A2', 'B2', 'C2'], true);
    applyCycle(map, ['A2', 'B2'], true);
    expect(map.get('C2')!.dataset['cycle']).toBeUndefined();
    applyCycle(map, ['A2', 'B2'], false);
    for (const el of map.values()) expect(el.dataset['cycle']).toBeUndefined();
  });

  it('the Ledger applies it on every render, with a red glow, and keeps the LOOP stamp', () => {
    expect(ledgerSource).toContain('applyCycle(cellEls, next.result.cycleMembers, next.scene.haunted.active)');
    expect(ledgerSource).toMatch(/\.c13-cell\[data-cycle="true"\] \{ box-shadow:[^}]*rgba\(224, 33, 58/);
    expect(cellSource).toContain("cycle: 'LOOP'");
  });
});
