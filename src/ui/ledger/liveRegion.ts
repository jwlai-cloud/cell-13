// Live_Region: a polite aria-live element that announces the Night Auditor's full note text
// to screen readers, with or without the stroke animation. It takes the element to drive, so it
// needs no DOM of its own and is unit-tested with a plain object.

export type LiveTarget = {
  textContent: string | null;
  setAttribute(name: string, value: string): void;
};

export type LiveRegion = {
  /** Announce `text`. Repeating the same text is ignored so the reader is not spammed. */
  announce(text: string): void;
  /** The text most recently announced. */
  current(): string;
};

export function createLiveRegion(target: LiveTarget): LiveRegion {
  target.setAttribute('aria-live', 'polite');
  target.setAttribute('aria-atomic', 'true');
  target.setAttribute('role', 'status');
  let last = '';
  return {
    announce(text) {
      if (text === last) return;
      last = text;
      target.textContent = text;
    },
    current: () => last,
  };
}
