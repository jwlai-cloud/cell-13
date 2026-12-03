// Phase flow (pure). One transition function; events that do not apply leave the phase unchanged.
//
//   title -start-> playing -solved-> complete -next-> playing | end -openSandbox-> sandbox
//   playing -solved(finale)-> end   (a Level with a finale skips the Complete_Card)
export type Phase = 'title' | 'playing' | 'complete' | 'end' | 'sandbox';

export type FlowEvent =
  | { type: 'start' }
  | { type: 'solved'; finale?: boolean }
  | { type: 'next'; hasNextLevel: boolean }
  | { type: 'openSandbox' }
  | { type: 'restart' };

export function nextPhase(phase: Phase, event: FlowEvent): Phase {
  switch (event.type) {
    case 'start':
      return phase === 'title' ? 'playing' : phase;
    case 'solved':
      return phase === 'playing' ? (event.finale === true ? 'end' : 'complete') : phase;
    case 'next':
      if (phase !== 'complete') return phase;
      return event.hasNextLevel ? 'playing' : 'end';
    case 'openSandbox':
      return phase === 'end' ? 'sandbox' : phase;
    case 'restart':
      // Restart stays in play or in the sandbox; it never leaves a card or the title.
      return phase;
  }
}
