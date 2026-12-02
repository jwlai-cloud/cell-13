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

  it('prints a reference with a leading =', () => {
    expect(print({ type: 'reference', address: 'A1' })).toBe('=A1');
  });
});
