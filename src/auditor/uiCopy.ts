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

/** Accessible name of the Hotel canvas (handover 20, part C). */
export const HOTEL_LABEL = 'The hotel';

/** Shown instead of the game when the browser gives no WebGL 2 context (handover 20, A3). */
export const WEBGL_MISSING = 'Cell 13 needs WebGL. Turn on hardware acceleration or try another browser.';

export const TITLE_CARD = {
  name: 'Cell 13',
  line: 'Write formulas. Build a haunted hotel.',
  captions: ['1. Click a room.', '2. Press the brass keys.', '3. Watch the hotel.'],
  startLabel: 'Start',
  /** The main button when saved progress is past Level 1 (handover 19); `{n}` is the Level number. */
  continueLabel: 'Continue (Level {n})',
  startOverLabel: 'Start over',
  freePlayLabel: 'Free play',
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
  playAgainLabel: 'Play again',
  regionLabel: 'The end',
} as const;

export const BUTTON_LABELS = {
  hint: 'Hint',
  restart: 'Restart',
  menu: 'Menu',
  menuName: 'Back to main menu',
} as const;

/** The confirm card the Menu button opens (handover 19). The same text in every Level and in free play. */
export const MENU_CONFIRM_CARD = {
  line: 'Leave this room and go back to the main menu?',
  stayLabel: 'Stay',
  leaveLabel: 'Main menu',
  regionLabel: 'Leave this room?',
} as const;

/** Shown in the goal bar when the Level has no number (the sandbox). */
export const FREE_PLAY_LABEL = 'Free play';

/** Ink colour of the Night Auditor's note while the hotel is haunted (about 5:1 on the paper). */
export const HAUNT_INK = '#c4161c';

/** Announced through the Live_Region when the haunting ends. */
export const HAUNT_ENDED_ANNOUNCEMENT = 'The hotel is calm again';


/** Joins the two ends of a range chip in the guest book line, as in "A1 to C1". */
export const CHIP_RANGE_JOIN = 'to';

/** Instruction_Line templates (Mansion design B). Braces are filled with Cell addresses or ranges. */
export const INSTRUCTION_COPY = {
  clickRoom: 'Click room {cell}.',
  clickRoomTarget: 'Click room {cell}. The guest wants to go there.',
  clickRoomDining: 'Click room {cell}, the dining room.',
  typeNumber: 'Type any number, or press a number button.',
  pressEnter: 'Press Enter!',
  fixNumber: 'Use a plain number from 1 to 999, like 5.',
  pressEquals: 'Press = to start a formula.',
  clickSource: 'Now click room {source}.',
  pressEnterReference: 'Press Enter! {target} will follow {source}.',
  fixReference: '{target} should read ={source}. Press ⌫ and try again.',
  pressSum: 'Press SUM( to add rooms up.',
  dragRange: 'Drag from room {first} to room {last}.',
  pressClose: 'Press ) to close it.',
  pressEnterSum: 'Press Enter! Everyone sits down.',
  fixSum: '{cell} should read =SUM({range}). Press ⌫ and try again.',
  freePlay: 'No goal here. Build anything you like.',
  solved: 'Solved! Look at the hotel.',
} as const;

/** Visible text of the Enter button. */
export const ENTER_LABEL = 'Enter ↵';

/** Formula_Buttons: visible text and accessible names. */
export const FORMULA_BUTTON_LABELS = {
  digitName: 'Type {digit}',
  equals: { text: '=', name: 'Type equals, start a formula' },
  sum: { text: 'SUM(', name: 'Type SUM open bracket' },
  close: { text: ')', name: 'Type close bracket' },
  backspace: { text: '⌫', name: 'Erase one character' },
  enter: { text: ENTER_LABEL, name: 'Enter, commit the formula' },
  groupName: 'Formula buttons',
} as const;

/** The Tutorial's three lines, one per step (Mansion Requirement 16.2 to 16.4). The ghost says each one. */
export const TUTORIAL_LINES = ['Click my room!', 'Type any number.', 'Press Enter!'] as const;

/** The Skip_Link of the Tutorial overlay. */
export const SKIP_TUTORIAL_LABEL = 'Skip tutorial';

/**
 * Failure_Lines (Mansion design B, `failure.ts`). Braces are filled with Cell addresses, ranges or values.
 * Each filled line is at most 80 characters; lines a `nudge` or `goal` Level can reach name no formula.
 */
export const FAILURE_LINES = {
  roomLitDark: 'Still dark in {cell}. Any number from 1 up lights my lamp.',
  roomLitUnreadable: "I can't read that. Type a plain number, like 5.",
  reachNumber: 'That lit my room, but I wanted to walk to {target}. Start with =.',
  reachOtherRef: 'That points at {ref}. I live in {source}. Point {target} at {source}.',
  sumNumber: "A plain number won't seat us. Start with =, then press SUM(.",
  sumReference: 'One room is not a dinner. Use SUM( to add all three of us.',
  sumWrongRange: 'That table seats the wrong rooms. Drag from {first} to {last}.',
  loopZero: 'The loop is broken, but 0 keeps us dark. Try a number above 0.',
  formulaTyped: "Typing it doesn't count. Ask {cell} to work it out with =.",
  formulaWrongValue: '{cell} came to {value}, not {target}. Look for other numbers.',
  unreadable: "I can't read that. Start again with = or a plain number.",
  other: '{cell} holds {value} now. That is not what I wanted yet.',
} as const;

/** Stars on the Complete_Card and the End_Card (Mansion Requirement 18). */
export const STAR_COPY = {
  count: '{n} of 3 stars',
  total: '{stars} of {max} stars',
  usedHint: 'You used a hint.',
  slow: 'Took {seconds} s. Try under a minute.',
  groupName: 'Stars',
} as const;
