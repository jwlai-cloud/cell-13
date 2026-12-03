// Player-facing UI copy as data (no logic). Level-specific copy lives in levels/*.json.
// Placeholders in braces are filled by buildGoalList: {room} {guest} {source} {target} are Cell addresses or ids.

/** Default Goal_Item sentences per objective kind, used when an objective has no `label`. */
export const GOAL_DEFAULTS = {
  roomLit: 'Light up room {cell}',
  guestReachesRoom: 'Send the guest from {source} to {target}',
  roomSumsRooms: 'Add up the rooms into {cell}',
  noCycle: 'Break the loop',
  roomsLit: 'Light up the rooms',
  cellEqualsViaFormula: 'Make {cell} equal {value} with a formula',
} as const;

export const TITLE_CARD = {
  name: 'Cell 13',
  line: 'Write formulas. Build a haunted hotel.',
  captions: ['1. Click a cell.', '2. Type a number or a formula.', '3. Press Enter and watch the hotel.'],
  startLabel: 'Start',
  regionLabel: 'Welcome to Cell 13',
  loadingLine: 'Setting the tables… {done} of {total}',
} as const;

export const COMPLETE_CARD = {
  title: 'Level complete',
  nextLabel: 'Next room',
  regionLabel: 'Level complete',
} as const;

export const END_CARD = {
  title: 'Cell 13 is open. You built the hotel.',
  line: 'Every room is lit and every guest is home.',
  sandboxLabel: 'Play in the sandbox',
  regionLabel: 'The end',
} as const;

export const BUTTON_LABELS = {
  hint: 'Hint',
  restart: 'Restart',
} as const;

/** Shown in the goal bar when the Level has no number (the sandbox). */
export const FREE_PLAY_LABEL = 'Free play';

/** Ink colour of the Night Auditor's note while the hotel is haunted (about 5:1 on the paper). */
export const HAUNT_INK = '#c4161c';

/** Announced through the Live_Region when the haunting ends. */
export const HAUNT_ENDED_ANNOUNCEMENT = 'The hotel is calm again';


/** Joins the two ends of a range chip in the guest book line, as in "A1 to C1". */
export const CHIP_RANGE_JOIN = 'to';
