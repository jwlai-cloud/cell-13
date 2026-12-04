// Test harness that builds the real Hotel in the node test environment. Only browser APIs are faked:
// WebGL (a renderer that accepts every call and draws nothing), the 2D canvas (fakeCanvas.ts),
// `window.devicePixelRatio`, `requestAnimationFrame` and the clock. Game logic is never faked.
//
// The test file that uses it must replace `THREE.WebGLRenderer` before the Hotel is imported:
//
//   vi.mock('three', async (importOriginal) => ({
//     ...(await importOriginal<typeof import('three')>()),
//     WebGLRenderer: (await import('./hotelHarness')).FakeWebGLRenderer,
//   }));
import { vi } from 'vitest';
import { createFakeDocument } from './fakeCanvas';

/** Something that accepts any property read, write or call and returns another such thing. */
function anything(): unknown {
  const fn = function () {};
  return new Proxy(fn, {
    get: (_t, prop) => (prop === Symbol.toPrimitive ? () => 0 : prop === 'then' ? undefined : anything()),
    set: () => true,
    apply: () => anything(),
  });
}

/** A stand-in for THREE.WebGLRenderer: the browser's WebGL is the faked API. It draws nothing. */
export class FakeWebGLRenderer {
  domElement = { style: {}, attributes: new Map<string, string>(), setAttribute(name: string, value: string) { this.attributes.set(name, value); }, addEventListener: () => {}, removeEventListener: () => {}, remove: () => {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
  shadowMap = { enabled: false, type: 0 };
  autoClear = true;
  outputColorSpace = 'srgb';
  toneMapping = 0;
  toneMappingExposure = 1;
  private width = 1280;
  private height = 720;
  constructor() {
    return new Proxy(this, {
      get: (target, prop, receiver) => (prop in target ? Reflect.get(target, prop, receiver) : anything()),
    });
  }
  setPixelRatio(): void {}
  getPixelRatio(): number {
    return 1;
  }
  setSize(w: number, h: number): void {
    this.width = w;
    this.height = h;
  }
  getSize<T extends { set(x: number, y: number): T }>(target: T): T {
    return target.set(this.width, this.height);
  }
  getClearAlpha(): number {
    return 1;
  }
  getClearColor<T>(target: T): T {
    return target;
  }
  getRenderTarget(): null {
    return null;
  }
  render(): void {}
  dispose(): void {}
}

export type FrameDriver = {
  /** Run `count` animation frames, `stepMs` of fake time apart. */
  frames(count: number, stepMs?: number): void;
  /** Run frames until `seconds` of fake time have passed. */
  run(seconds: number, stepMs?: number): void;
  restore(): void;
};

/** Fake the browser globals the Hotel reads and return a driver for its render loop. */
export function installHotelBrowser(): FrameDriver {
  vi.useFakeTimers({ toFake: ['performance', 'Date'] });
  let pending: Array<() => void> = [];
  vi.stubGlobal('document', createFakeDocument());
  vi.stubGlobal('window', { devicePixelRatio: 1 });
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => {
    pending.push(cb);
    return pending.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  const frames = (count: number, stepMs = 50): void => {
    for (let i = 0; i < count; i++) {
      vi.advanceTimersByTime(stepMs);
      const due = pending;
      pending = [];
      for (const cb of due) cb();
    }
  };
  return {
    frames,
    run: (seconds, stepMs = 50) => frames(Math.ceil((seconds * 1000) / stepMs), stepMs),
    restore: () => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    },
  };
}

/** A container element for the Hotel canvas. */
export function fakeContainer(): HTMLElement {
  return { appendChild: () => {} } as unknown as HTMLElement;
}
