// Global Night Auditor notes as data (Requirement 14.7). Level-specific notes live in levels/*.json.
// Every note ends with the next thing to try. Placeholders in braces are filled by selectNote.

/** The exact Easter egg phrase (Requirement 14.9). */
export const EASTER_EGG_PHRASE = 'We do not say that number here.';

/** The value that triggers the Easter egg. */
export const EASTER_EGG_VALUE = '13';

export const AUDITOR_RULES = {
  /** Committing 13 to any Cell. */
  easterEgg: `${EASTER_EGG_PHRASE} Try another number in {cell}.`,
  /** Invalid Cell text. {reason} is the Evaluator's plain-words reason, without a final full stop. */
  invalid: '{cell} will not take that: {reason}. Use a whole number from 0 to 999, or a reference like =A1.',
  /** A reference loop. {cell} is a Cell in the loop. */
  cycle: '{cell} points back at itself through the other cells. Clear one cell in the loop and write a number.',
  /** A committed Cell that now holds a value above 0. */
  editLit: '{cell} now holds {value}. The ledger has noted it. Look at the hotel, then try another cell.',
  /** A committed Cell that is empty or 0. */
  editDark: '{cell} is {value}. Nothing lights on that. Type a whole number above 0 and press Enter.',
} as const;

export type AuditorRuleKey = keyof typeof AUDITOR_RULES;
