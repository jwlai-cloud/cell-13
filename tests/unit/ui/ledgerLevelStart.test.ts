import { describe, expect, it } from 'vitest';
import ledgerSource from '../../../src/ui/ledger/Ledger.ts?raw';
import { hauntEndAnnouncement, shouldFocusOnLevelStart } from '../../../src/ui/ledger/levelStart';
import { HAUNT_ENDED_ANNOUNCEMENT, HAUNT_INK } from '../../../src/auditor/uiCopy';
import { AUDITOR_RULES } from '../../../src/auditor/rules';

describe('Ledger focus on level start', () => {
  it('focuses the Formula_Bar when the tick changed while playing or in the sandbox', () => {
    expect(shouldFocusOnLevelStart(0, 1, 'playing')).toBe(true);
    expect(shouldFocusOnLevelStart(null, 0, 'playing')).toBe(true);
    expect(shouldFocusOnLevelStart(3, 4, 'sandbox')).toBe(true);
  });

  it('does not focus while the title, the complete card or the end card shows', () => {
    for (const phase of ['title', 'complete', 'end'] as const) {
      expect(shouldFocusOnLevelStart(0, 1, phase)).toBe(false);
    }
  });

  it('does not focus when the tick is unchanged', () => {
    expect(shouldFocusOnLevelStart(2, 2, 'playing')).toBe(false);
  });

  it('is wired into render', () => {
    expect(ledgerSource).toContain('shouldFocusOnLevelStart(lastStartTick, next.levelStartTick, next.phase)');
  });
});

describe('Ledger haunted ink and announcement', () => {
  it('sets data-haunted from the scene and styles the note with the haunt ink', () => {
    expect(ledgerSource).toContain("root.dataset['haunted'] = 'true'");
    expect(ledgerSource).toContain("delete root.dataset['haunted']");
    expect(ledgerSource).toContain('.c13-ledger[data-haunted] .c13-margin[data-kind="alert"] { color: ${HAUNT_INK};');
    expect(HAUNT_INK).toBe('#c4161c');
  });

  it('announces "The hotel is calm again" when the end tick rises within the same Level', () => {
    expect(hauntEndAnnouncement(0, 1, true, HAUNT_ENDED_ANNOUNCEMENT)).toBe('The hotel is calm again');
  });

  it('stays silent on a Level load, on the first render and when the tick is unchanged', () => {
    expect(hauntEndAnnouncement(0, 1, false, HAUNT_ENDED_ANNOUNCEMENT)).toBeNull();
    expect(hauntEndAnnouncement(null, 1, true, HAUNT_ENDED_ANNOUNCEMENT)).toBeNull();
    expect(hauntEndAnnouncement(1, 1, true, HAUNT_ENDED_ANNOUNCEMENT)).toBeNull();
  });
});

describe('Auditor cycle note', () => {
  it('uses the design text and stays within 120 characters', () => {
    expect(AUDITOR_RULES.cycle).toBe(
      '{cell} waits on itself through the other cells. Change one cell in the loop, then press Enter.',
    );
    expect(AUDITOR_RULES.cycle.replace('{cell}', 'F6').length).toBeLessThanOrEqual(120);
  });
});
