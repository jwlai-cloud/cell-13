// Phase flow (pure). One transition function; events that do not apply leave the phase unchanged.
//
//   title -start-> playing -solved-> complete -next-> playing | end -playAgain-> playing
//   playing -solved(finale)-> end   (a Level with a finale skips the Complete_Card)
//   title -openSandbox-> sandbox    (the Free play link on the Title_Card, handover 18)
//   playing | sandbox -menu-> title (the Menu button, after the confirm card, handover 19)
export type Phase = 'title' | 'playing' | 'complete' | 'end' | 'sandbox';

export type FlowEvent =
  | { type: 'start' }
  | { type: 'menu' }
  | { type: 'solved'; finale?: boolean }
  | { type: 'next'; hasNextLevel: boolean }
  | { type: 'openSandbox' }
  | { type: 'playAgain' }
  | { type: 'restart' };

export function nextPhase(phase: Phase, event: FlowEvent): Phase {
  switch (event.type) {
    case 'start':
      return phase === 'title' ? 'playing' : phase;
    case 'menu':
      return phase === 'playing' || phase === 'sandbox' ? 'title' : phase;
    case 'solved':
      return phase === 'playing' ? (event.finale === true ? 'end' : 'complete') : phase;
    case 'next':
      if (phase !== 'complete') return phase;
      return event.hasNextLevel ? 'playing' : 'end';
    case 'openSandbox':
      return phase === 'title' ? 'sandbox' : phase;
    case 'playAgain':
      return phase === 'end' ? 'playing' : phase;
    case 'restart':
      // Restart stays in play or in the sandbox; it never leaves a card or the title.
      return phase;
  }
}
