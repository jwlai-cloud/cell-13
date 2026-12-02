import { describe, expect, it } from 'vitest';
import { createIdleTimer } from '../../../src/auditor/idleTimer';
import { AUDITOR_RULES } from '../../../src/auditor/rules';
import { selectNote, type LevelNotes } from '../../../src/auditor/selectNote';
import { evaluate } from '../../../src/evaluator/evaluate';
import level1 from '../../../levels/level-1.json';
import level2 from '../../../levels/level-2.json';

const notes: LevelNotes = {
  opening: 'B2 is dark. Type a number into B2 and press Enter.',
  hint: 'Still dark. Click B2, type 5 and press Enter.',
  solved: 'B2 is lit. Try the next page.',
};
const grid = { columns: 3, rows: 3 };

function edit(address: string, text: string, solved = false, extra: Record<string, string> = {}) {
  const cells = new Map<string, string>(Object.entries({ ...extra, [address]: text }));
  const result = evaluate(cells, grid);
  return selectNote({
    event: 'edit',
    notes,
    address,
    text,
    value: result.values.get(address) ?? 0,
    diagnostics: result.diagnostics,
    solved,
  });
}

// A note ends with a next step: a sentence that tells the Player what to do.
const NEXT_STEP = /\b(type|try|write|use|click|clear|look|turn|put)\b[^.]*[.]$/i;

describe('selectNote', () => {
  it('returns the Level notes for opening and hint', () => {
    expect(selectNote({ event: 'opening', notes })).toBe(notes.opening);
    expect(selectNote({ event: 'hint', notes })).toBe(notes.hint);
  });

  it('says exactly "We do not say that number here." for 13 and ends with a next step', () => {
    const note = edit('B2', '13');
    expect(note).toContain('We do not say that number here.');
    expect(note.startsWith('We do not say that number here.')).toBe(true);
    expect(note).toMatch(NEXT_STEP);
  });

  it('applies rules in order: Easter egg beats solved, invalid beats cycle, cycle beats solved', () => {
    expect(edit('B2', '13', true)).toContain('We do not say that number here.');
    expect(edit('B2', '-4', true)).toContain('B2 will not take that');
    const cyc = edit('A1', '=B1', true, { B1: '=A1' });
    expect(cyc).toContain('points back at itself');
    expect(cyc).toContain('A1');
  });

  it('names the Cell and the problem for invalid input', () => {
    const note = edit('B2', '-4');
    expect(note).toContain('B2');
    expect(note).toMatch(NEXT_STEP);
    expect(edit('B2', '1000')).toContain('B2');
  });

  it('uses the Level solved note when the objectives are met, else a generic reaction', () => {
    expect(edit('B2', '5', true)).toBe(notes.solved);
    expect(edit('B2', '5')).toContain('B2 now holds 5');
    expect(edit('B2', '0')).toContain('B2 is 0');
  });

  it('every global note and every Level note ends with the next thing to try', () => {
    const texts: string[] = [
      ...Object.values(AUDITOR_RULES).map((t) =>
        t.replace('{cell}', 'B2').replace('{reason}', 'a reason').replace('{value}', '5'),
      ),
      edit('B2', '13'),
      edit('B2', '-4'),
      edit('A1', '=B1', false, { B1: '=A1' }),
      edit('B2', '5'),
      edit('B2', ''),
      ...[level1, level2].flatMap((l) => [l.notes.opening, l.notes.hint, l.notes.solved]),
    ];
    for (const t of texts) expect(t, t).toMatch(NEXT_STEP);
  });
});

describe('idle timer', () => {
  function fake() {
    let pending: { cb: () => void; ms: number } | null = null;
    return {
      setTimer: (cb: () => void, ms: number) => {
        pending = { cb, ms };
        return pending;
      },
      clearTimer: (h: unknown) => {
        if (pending === h) pending = null;
      },
      fire: () => {
        const p = pending;
        pending = null;
        p?.cb();
      },
      get pending() {
        return pending;
      },
    };
  }

  it('fires once after 20 seconds and is restarted by reset', () => {
    const t = fake();
    let fired = 0;
    const idle = createIdleTimer({ onIdle: () => (fired += 1), setTimer: t.setTimer, clearTimer: t.clearTimer });
    idle.reset();
    expect(t.pending?.ms).toBe(20_000);
    idle.reset();
    t.fire();
    expect(fired).toBe(1);
    // After firing, the timer does not re-arm itself: one hint per idle period.
    expect(t.pending).toBeNull();
  });

  it('stop cancels the countdown', () => {
    const t = fake();
    let fired = 0;
    const idle = createIdleTimer({ onIdle: () => (fired += 1), setTimer: t.setTimer, clearTimer: t.clearTimer });
    idle.reset();
    idle.stop();
    t.fire();
    expect(fired).toBe(0);
  });
});
