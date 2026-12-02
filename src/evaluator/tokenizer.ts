// Tokenizer (design Component 1). Pure, never throws, bounded work.

/** Maximum Cell text length the tokenizer will look at. */
export const MAX_CELL_TEXT_LENGTH = 64;

export type Token =
  | { kind: 'number'; raw: string } // a run of decimal digits
  | { kind: 'equals' }
  | { kind: 'identifier'; raw: string } // letters then optional digits, e.g. "A1"
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  | { kind: 'colon' }
  | { kind: 'eof' }
  | { kind: 'invalid'; raw: string }; // a run of characters that fit no other token

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isLetter(ch: string): boolean {
  return (ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z');
}

function startsToken(ch: string): boolean {
  return ch === '=' || ch === '(' || ch === ')' || ch === ':' || isDigit(ch) || isLetter(ch);
}

/**
 * Splits Cell text into tokens. Input is sliced to 64 characters first.
 * Any character that cannot start a token is grouped with its unclassifiable
 * neighbours into one `invalid` token. The list always ends with `eof`.
 */
export function tokenize(text: string): Token[] {
  const source = typeof text === 'string' ? text.slice(0, MAX_CELL_TEXT_LENGTH) : '';
  const tokens: Token[] = [];
  let i = 0;

  while (i < source.length) {
    const ch = source.charAt(i);

    if (ch === '=') {
      tokens.push({ kind: 'equals' });
      i += 1;
    } else if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i += 1;
    } else if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i += 1;
    } else if (ch === ':') {
      tokens.push({ kind: 'colon' });
      i += 1;
    } else if (isDigit(ch)) {
      const start = i;
      while (i < source.length && isDigit(source.charAt(i))) i += 1;
      tokens.push({ kind: 'number', raw: source.slice(start, i) });
    } else if (isLetter(ch)) {
      const start = i;
      while (i < source.length && isLetter(source.charAt(i))) i += 1;
      while (i < source.length && isDigit(source.charAt(i))) i += 1;
      tokens.push({ kind: 'identifier', raw: source.slice(start, i) });
    } else {
      const start = i;
      while (i < source.length && !startsToken(source.charAt(i))) i += 1;
      tokens.push({ kind: 'invalid', raw: source.slice(start, i) });
    }
  }

  tokens.push({ kind: 'eof' });
  return tokens;
}
