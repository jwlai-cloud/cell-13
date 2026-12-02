import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createControls, initialReducedMotion, REDUCED_MOTION_QUERY } from '../../../src/ui/ledger/controls';
import level1 from '../../../levels/level-1.json?raw';
import { createGameState, type Renderers, type Snapshot } from '../../../src/state/gameState';

// Only a fake DOM element: the vitest environment is node. It records attributes and click handlers.
class FakeElement {
  className = '';
  textContent = '';
  type = '';
  style: Record<string, string> = {};
  children: FakeElement[] = [];
  private attrs = new Map<string, string>();
  private handlers: Array<() => void> = [];
  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }
  addEventListener(_type: string, handler: () => void): void {
    this.handlers.push(handler);
  }
  append(...nodes: FakeElement[]): void {
    this.children.push(...nodes);
  }
  click(): void {
    for (const h of this.handlers) h();
  }
}

beforeEach(() => {
  vi.stubGlobal('document', { createElement: () => new FakeElement() });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('initialReducedMotion (Requirement 20.5)', () => {
  it('is on when the system prefers reduced motion', () => {
    const asked: string[] = [];
    const on = initialReducedMotion((q) => {
      asked.push(q);
      return { matches: true };
    });
    expect(on).toBe(true);
    expect(asked).toEqual([REDUCED_MOTION_QUERY]);
  });

  it('is off when the system does not ask for it', () => {
    expect(initialReducedMotion(() => ({ matches: false }))).toBe(false);
  });

  it('is off when matchMedia is unavailable', () => {
    expect(initialReducedMotion(undefined)).toBe(false);
  });
});

describe('controls (Requirements 13.7, 20.5)', () => {
  function make(initialReduced: boolean) {
    const calls = { mute: [] as boolean[], reduced: [] as boolean[], music: [] as boolean[], volume: [] as number[] };
    const controls = createControls({
      initialMuted: false,
      initialMusicOn: true,
      initialVolume: 60,
      onMusicChange: (m) => calls.music.push(m),
      onVolumeChange: (v) => calls.volume.push(v),
      initialReducedMotion: initialReduced,
      onMuteChange: (m) => calls.mute.push(m),
      onReducedMotionChange: (r) => calls.reduced.push(r),
    });
    const mute = controls.muteButton as unknown as FakeElement;
    const sw = controls.reducedMotionSwitch as unknown as FakeElement;
    const music = controls.musicButton as unknown as FakeElement;
    const slider = controls.volumeSlider as unknown as FakeElement & { value: string; min: string; max: string };
    return { calls, mute, sw, music, slider, controls };
  }

  it('has a Music button with aria-pressed that toggles and reports', () => {
    const { calls, music } = make(false);
    expect(music.type).toBe('button');
    expect(music.getAttribute('aria-label')).toBe('Music');
    expect(music.getAttribute('aria-pressed')).toBe('true');
    music.click();
    expect(music.getAttribute('aria-pressed')).toBe('false');
    music.click();
    expect(calls.music).toEqual([false, true]);
  });

  it('has a Volume range slider, 0 to 100, default 60, with an accessible name', () => {
    const { calls, slider } = make(false);
    expect(slider.type).toBe('range');
    expect(slider.min).toBe('0');
    expect(slider.max).toBe('100');
    expect(slider.value).toBe('60');
    expect(slider.getAttribute('aria-label')).toBe('Volume');
    slider.value = '25';
    slider.click();
    expect(calls.volume).toEqual([25]);
  });

  it('uses only natively focusable controls in order, so Tab reaches each one', () => {
    const { controls } = make(false);
    const kids = (controls.element as unknown as FakeElement).children;
    expect(kids.map((k) => k.type)).toEqual(['button', 'button', 'range', 'button']);
    for (const k of kids) expect(k.getAttribute('tabindex')).not.toBe('-1');
  });

  it('builds real buttons with accessible names', () => {
    const { mute, sw } = make(false);
    expect(mute.type).toBe('button');
    expect(mute.getAttribute('aria-label')).toBe('Mute sound');
    expect(sw.type).toBe('button');
    expect(sw.getAttribute('role')).toBe('switch');
    expect(sw.getAttribute('aria-label')).toBe('Reduced motion');
  });

  it('shows the initial reduced-motion state from the system setting', () => {
    expect(make(true).sw.getAttribute('aria-checked')).toBe('true');
    expect(make(false).sw.getAttribute('aria-checked')).toBe('false');
  });

  it('toggles reduced motion and reports each change', () => {
    const { calls, sw } = make(false);
    sw.click();
    expect(sw.getAttribute('aria-checked')).toBe('true');
    expect(sw.textContent).toBe('Reduced motion: on');
    sw.click();
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(calls.reduced).toEqual([true, false]);
  });

  it('toggles mute and reports each change', () => {
    const { calls, mute } = make(false);
    mute.click();
    expect(mute.textContent).toBe('Unmute');
    expect(mute.getAttribute('aria-pressed')).toBe('true');
    mute.click();
    expect(mute.textContent).toBe('Mute');
    expect(calls.mute).toEqual([true, false]);
  });
});

describe('reduced motion reaches the renderers', () => {
  it('starts from the initial option and follows the switch', () => {
    const seen: boolean[] = [];
    const renderers: Renderers = {
      ledger: { render: () => undefined },
      hotel: { render: (s: Snapshot) => seen.push(s.reducedMotion) },
      audio: { render: () => undefined },
      auditor: { render: () => undefined },
    };
    const created = createGameState([level1], renderers, { reducedMotion: true });
    if (!created.ok) throw new Error('level rejected');
    expect(created.game.getSnapshot().reducedMotion).toBe(true);
    created.game.setReducedMotion(false);
    expect(created.game.getSnapshot().reducedMotion).toBe(false);
    expect(seen).toEqual([true, false]);
  });

  it('carries music and volume in the snapshot', () => {
    const renderers: Renderers = {
      ledger: { render: () => undefined },
      hotel: { render: () => undefined },
      audio: { render: () => undefined },
      auditor: { render: () => undefined },
    };
    const created = createGameState([level1], renderers);
    if (!created.ok) throw new Error('level rejected');
    expect(created.game.getSnapshot().musicOn).toBe(true);
    expect(created.game.getSnapshot().volume).toBe(60);
    created.game.setMusic(false);
    created.game.setVolume(130);
    expect(created.game.getSnapshot().musicOn).toBe(false);
    expect(created.game.getSnapshot().volume).toBe(100);
    created.game.setVolume(Number.NaN);
    expect(created.game.getSnapshot().volume).toBe(100);
  });
});
