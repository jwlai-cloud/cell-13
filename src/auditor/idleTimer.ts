// Idle timer for the Night Auditor's hint (Requirement 14.6). Pure: timer functions are injected,
// so it is tested without a DOM. After `delayMs` with no `reset()`, `onIdle` fires once.

export const IDLE_HINT_MS = 20_000;

export type IdleTimerDeps = {
  delayMs?: number;
  onIdle: () => void;
  setTimer: (callback: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
};

export type IdleTimer = {
  /** Restart the countdown (call on every committed edit and on Level start). */
  reset(): void;
  stop(): void;
};

export function createIdleTimer(deps: IdleTimerDeps): IdleTimer {
  const delay = deps.delayMs ?? IDLE_HINT_MS;
  let handle: unknown = null;
  function stop(): void {
    if (handle !== null) deps.clearTimer(handle);
    handle = null;
  }
  return {
    reset() {
      stop();
      handle = deps.setTimer(() => {
        handle = null;
        deps.onIdle();
      }, delay);
    },
    stop,
  };
}
