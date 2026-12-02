import { describe, expect, it } from 'vitest';
import { AUDITOR_RULES } from '../../../src/auditor/rules';
import level1 from '../../../levels/level-1.json';
import level2 from '../../../levels/level-2.json';
import sandbox from '../../../levels/sandbox.json';

// Requirement 4.7: every note is at most 120 characters and ends with the next thing to try.
const MAX_NOTE = 120;
const NEXT_STEP = /\b(type|try|write|use|click|clear|look|turn|put|press)\b[^.]*[.]$/i;

// Worst-case fill: the longest Cell address, a three-digit value.
const fill = (t: string): string => t.replace('{cell}', 'F6').replace('{value}', '999');

describe('Night Auditor note length and ending', () => {
  const notes: Array<[string, string]> = [
    ...Object.entries(AUDITOR_RULES).map(([k, t]): [string, string] => [`rules.${k}`, fill(t)]),
    ...[level1, level2, sandbox].flatMap((l): Array<[string, string]> => [
      [`${l.id}.opening`, l.notes.opening],
      [`${l.id}.hint`, l.notes.hint],
      [`${l.id}.solved`, l.notes.solved],
    ]),
  ];

  it.each(notes)('%s is at most 120 characters', (_name, text) => {
    expect(text.length).toBeLessThanOrEqual(MAX_NOTE);
  });

  it.each(notes)('%s ends with an instruction', (_name, text) => {
    expect(text).toMatch(NEXT_STEP);
  });
});
