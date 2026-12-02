import { describe, expect, it } from 'vitest';
import { parse } from '../../../src/evaluator/parser';
import type { GridShape } from '../../../src/evaluator/types';

const grid: GridShape = { columns: 6, rows: 6 };

function diagnosticOf(text: string, address = 'B2') {
  const outcome = parse(text, grid, address);
  if (outcome.ok) throw new Error(`expected a diagnostic for "${text}"`);
  return outcome.diagnostic;
}

describe('parse', () => {
  it('parses empty text as an empty Cell', () => {
    expect(parse('', grid)).toEqual({ ok: true, expr: { type: 'empty' } });
  });

  it('parses 0 and 999 as literals', () => {
    expect(parse('0', grid)).toEqual({ ok: true, expr: { type: 'literal', value: 0 } });
    expect(parse('999', grid)).toEqual({ ok: true, expr: { type: 'literal', value: 999 } });
  });

  it('parses =A1 as a reference', () => {
    expect(parse('=A1', grid)).toEqual({ ok: true, expr: { type: 'reference', address: 'A1' } });
  });

  it('accepts the far corner =F6 and normalises lower case', () => {
    expect(parse('=F6', grid)).toEqual({ ok: true, expr: { type: 'reference', address: 'F6' } });
    expect(parse('=b3', grid)).toEqual({ ok: true, expr: { type: 'reference', address: 'B3' } });
  });

  it('rejects 1000 as above 999, naming the Cell', () => {
    const d = diagnosticOf('1000');
    expect(d).toMatchObject({ address: 'B2', kind: 'parse' });
    expect(d.reason).toContain('above 999');
  });

  it('rejects -1 as a negative number', () => {
    const d = diagnosticOf('-1');
    expect(d).toMatchObject({ address: 'B2', kind: 'parse' });
    expect(d.reason).toContain('negative');
  });

  it('rejects 1.5 as a decimal number', () => {
    const d = diagnosticOf('1.5');
    expect(d).toMatchObject({ address: 'B2', kind: 'parse' });
    expect(d.reason).toContain('decimal');
  });

  it('rejects =Z9 on a 6x6 Grid as outside the Grid', () => {
    const d = diagnosticOf('=Z9', 'C4');
    expect(d).toMatchObject({ address: 'C4', kind: 'range' });
    expect(d.reason).toContain('outside the Grid');
  });

  it('rejects =G1 and =A7 just past the Grid edge', () => {
    expect(diagnosticOf('=G1').kind).toBe('range');
    expect(diagnosticOf('=A7').kind).toBe('range');
  });

  it('rejects malformed text with a parse diagnostic', () => {
    for (const text of ['=', '=5', '=A', '=A0', 'abc', ' 1', '=A1+B1']) {
      const d = diagnosticOf(text);
      expect(d.kind).toBe('parse');
      expect(d.reason.length).toBeGreaterThan(0);
    }
  });

  it('uses an empty address when the caller supplies none', () => {
    const outcome = parse('1000', grid);
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.diagnostic.address).toBe('');
  });
});
