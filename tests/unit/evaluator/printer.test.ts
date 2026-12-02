import { describe, expect, it } from 'vitest';
import { print } from '../../../src/evaluator/printer';

describe('print', () => {
  it('prints an empty Cell as an empty string', () => {
    expect(print({ type: 'empty' })).toBe('');
  });

  it('prints a literal as its digits', () => {
    expect(print({ type: 'literal', value: 42 })).toBe('42');
    expect(print({ type: 'literal', value: 0 })).toBe('0');
  });

  it('prints a sum as =SUM(from:to) in upper case', () => {
    expect(print({ type: 'sum', from: 'A1', to: 'C1' })).toBe('=SUM(A1:C1)');
    expect(print({ type: 'sum', from: 'B2', to: 'B5' })).toBe('=SUM(B2:B5)');
  });

  it('prints a reference with a leading =', () => {
    expect(print({ type: 'reference', address: 'A1' })).toBe('=A1');
  });
});
