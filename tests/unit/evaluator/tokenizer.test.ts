import { describe, expect, it } from 'vitest';
import { tokenize } from '../../../src/evaluator/tokenizer';

describe('tokenize', () => {
  it('returns only eof for the empty string', () => {
    expect(tokenize('')).toEqual([{ kind: 'eof' }]);
  });

  it('reads a digit run as one number token', () => {
    expect(tokenize('0')).toEqual([{ kind: 'number', raw: '0' }, { kind: 'eof' }]);
    expect(tokenize('999')).toEqual([{ kind: 'number', raw: '999' }, { kind: 'eof' }]);
    expect(tokenize('1000')).toEqual([{ kind: 'number', raw: '1000' }, { kind: 'eof' }]);
  });

  it('reads the = prefix followed by a cell address', () => {
    expect(tokenize('=A1')).toEqual([
      { kind: 'equals' },
      { kind: 'identifier', raw: 'A1' },
      { kind: 'eof' },
    ]);
  });

  it('reads letters, with optional trailing digits, as an identifier', () => {
    expect(tokenize('abc')).toEqual([{ kind: 'identifier', raw: 'abc' }, { kind: 'eof' }]);
    expect(tokenize('Z9')).toEqual([{ kind: 'identifier', raw: 'Z9' }, { kind: 'eof' }]);
  });

  it('turns unclassifiable characters into invalid tokens', () => {
    expect(tokenize('-1')).toEqual([
      { kind: 'invalid', raw: '-' },
      { kind: 'number', raw: '1' },
      { kind: 'eof' },
    ]);
    expect(tokenize('1.5')).toEqual([
      { kind: 'number', raw: '1' },
      { kind: 'invalid', raw: '.' },
      { kind: 'number', raw: '5' },
      { kind: 'eof' },
    ]);
    expect(tokenize('#!? =B2')).toEqual([
      { kind: 'invalid', raw: '#!? ' },
      { kind: 'equals' },
      { kind: 'identifier', raw: 'B2' },
      { kind: 'eof' },
    ]);
  });

  it('slices input to 64 characters', () => {
    const tokens = tokenize('7'.repeat(100));
    expect(tokens).toEqual([{ kind: 'number', raw: '7'.repeat(64) }, { kind: 'eof' }]);
  });

  it('reads =SUM(A1:C1) as equals, identifier, lparen, identifier, colon, identifier, rparen', () => {
    expect(tokenize('=SUM(A1:C1)')).toEqual([
      { kind: 'equals' },
      { kind: 'identifier', raw: 'SUM' },
      { kind: 'lparen' },
      { kind: 'identifier', raw: 'A1' },
      { kind: 'colon' },
      { kind: 'identifier', raw: 'C1' },
      { kind: 'rparen' },
      { kind: 'eof' },
    ]);
  });

  it('reads ( ) and : on their own as single tokens', () => {
    expect(tokenize('()')).toEqual([{ kind: 'lparen' }, { kind: 'rparen' }, { kind: 'eof' }]);
    expect(tokenize(':')).toEqual([{ kind: 'colon' }, { kind: 'eof' }]);
  });

  it('keeps other characters as invalid runs next to the new tokens', () => {
    expect(tokenize('(+)')).toEqual([
      { kind: 'lparen' },
      { kind: 'invalid', raw: '+' },
      { kind: 'rparen' },
      { kind: 'eof' },
    ]);
  });

  it('does not throw on non-string input', () => {
    expect(tokenize(undefined as unknown as string)).toEqual([{ kind: 'eof' }]);
  });
});
