// What a room click, a drag or a tile click does to the Ledger's Draft (Mansion design L, Requirement 13).
// Pure: the Ledger applies the result to its input. With an `=` Draft open the address (or range) goes in
// at the cursor; a result past 64 characters makes the Guest shrug; otherwise the Cell is selected.
import { insertAt, isFormulaDraft, type DraftEdit } from '../../guide/draftEdit';

export type SlotAction = { kind: 'insert'; edit: DraftEdit } | { kind: 'shrug' } | { kind: 'select' };

export function slotAction(
  edit: { editing: boolean; draft: string },
  selection: { start: number; end: number },
  text: string,
): SlotAction {
  if (!edit.editing || !isFormulaDraft(edit.draft)) return { kind: 'select' };
  const next = insertAt(edit.draft, selection.start, selection.end, text);
  return next === null ? { kind: 'shrug' } : { kind: 'insert', edit: next };
}

/** What a digit or symbol button does: a new Draft of just its text, an insert, or a shrug. */
export function keyAction(
  edit: { editing: boolean; draft: string },
  selection: { start: number; end: number },
  text: string,
): Exclude<SlotAction, { kind: 'select' }> {
  if (!edit.editing) return { kind: 'insert', edit: { draft: text, cursor: text.length } };
  const next = insertAt(edit.draft, selection.start, selection.end, text);
  return next === null ? { kind: 'shrug' } : { kind: 'insert', edit: next };
}
