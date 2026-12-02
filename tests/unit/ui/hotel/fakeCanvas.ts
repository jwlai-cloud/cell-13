// Fake browser API for Hotel tests: a 2D canvas context that accepts every drawing call and records
// the text painted through fillText. Only the browser is faked, never game logic.
export type Painted = { text: string; font: string };

export function createFakeContext(painted: Painted[] = []): CanvasRenderingContext2D {
  const state: Record<string, unknown> = { font: '', fillStyle: '', strokeStyle: '' };
  const gradient = { addColorStop: () => undefined };
  const handler: ProxyHandler<Record<string, unknown>> = {
    get(target, prop: string) {
      if (prop === 'fillText') {
        return (text: string) => painted.push({ text, font: String(target['font']) });
      }
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradient;
      if (prop in target) return target[prop];
      return () => undefined;
    },
    set(target, prop: string, value: unknown) {
      target[prop] = value;
      return true;
    },
  };
  return new Proxy(state, handler) as unknown as CanvasRenderingContext2D;
}

/** A `document` stand-in: createElement gives canvases with the fake context, and fonts.load resolves. */
export function createFakeDocument(painted: Painted[] = []): unknown {
  return {
    createElement: () => ({ width: 0, height: 0, getContext: () => createFakeContext(painted) }),
    fonts: { load: () => Promise.resolve([]) },
  };
}
