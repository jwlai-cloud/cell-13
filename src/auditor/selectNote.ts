// Night Auditor note selection. Pure: no DOM, no audio. Rule order for an edit:
// Easter egg, invalid input, cycle, then the Level's own notes (solved) and the generic edit notes.
import type { CellAddress, Diagnostic } from '../evaluator/types';
import { AUDITOR_RULES, EASTER_EGG_VALUE } from './rules';

export type LevelNotes = { opening: string; hint: string; solved: string };

export type NoteInput =
  | { event: 'opening'; notes: LevelNotes }
  | { event: 'hint'; notes: LevelNotes }
  | {
      event: 'edit';
      notes: LevelNotes;
      /** The Cell that was just committed and the exact text committed to it. */
      address: CellAddress;
      text: string;
      /** Evaluated value of that Cell. */
      value: number;
      diagnostics: readonly Diagnostic[];
      /** True when every objective of the Level is met. */
      solved: boolean;
    };

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
}

export function selectNote(input: NoteInput): string {
  if (input.event === 'opening') return input.notes.opening;
  if (input.event === 'hint') return input.notes.hint;

  const { address, text, value, diagnostics, notes, solved } = input;
  // 1. Easter egg.
  if (text.trim() === EASTER_EGG_VALUE) return fill(AUDITOR_RULES.easterEgg, { cell: address });
  // 2. Invalid input on the committed Cell.
  const own = diagnostics.find((d) => d.address === address && d.kind !== 'cycle');
  if (own) return fill(AUDITOR_RULES.invalid, { cell: address, reason: own.reason.replace(/\.$/, '') });
  // 3. Cycle: name the committed Cell if it is involved, else the first Cell that is.
  const cycles = diagnostics.filter((d) => d.kind === 'cycle');
  if (cycles.length > 0) {
    const named = cycles.find((d) => d.address === address) ?? cycles[0]!;
    return fill(AUDITOR_RULES.cycle, { cell: named.address });
  }
  // 4. The Level's own notes, then the generic reaction.
  if (solved) return notes.solved;
  return fill(value > 0 ? AUDITOR_RULES.editLit : AUDITOR_RULES.editDark, { cell: address, value: String(value) });
}
