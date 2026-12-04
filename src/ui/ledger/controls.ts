// Ledger controls: the Mute button and the Reduced motion switch. Both are real buttons, reachable
// with Tab, with accessible names. They sit in the desk's icon row with an icon above a short caption. They hold no game rules: they report a choice through callbacks.

import { LEDGER_THEME } from './theme';

/** Minimal slice of `window.matchMedia` so tests can pass a fake. */
export type MatchMediaLike = (query: string) => { matches: boolean };

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Initial reduced-motion state: on when the system asks for it, off when it cannot be read. */
export function initialReducedMotion(matchMedia: MatchMediaLike | undefined): boolean {
  if (!matchMedia) return false;
  return matchMedia(REDUCED_MOTION_QUERY).matches;
}

export type ControlsDeps = {
  initialMuted: boolean;
  initialMusicOn: boolean;
  /** Slider start value, 0 to 100. */
  initialVolume: number;
  onMusicChange: (on: boolean) => void;
  onVolumeChange: (volume: number) => void;
  initialReducedMotion: boolean;
  onMuteChange: (muted: boolean) => void;
  onReducedMotionChange: (on: boolean) => void;
};

export type Controls = {
  readonly element: HTMLElement;
  readonly muteButton: HTMLButtonElement;
  readonly musicButton: HTMLButtonElement;
  readonly volumeSlider: HTMLInputElement;
  readonly reducedMotionSwitch: HTMLButtonElement;
};

/** Inline SVG as a CSS url, so the icons need no image file. */
function svgUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const G = LEDGER_THEME.gold;
/** Icons for the icon row (handovers/15): drawn above each caption, so the state is shape and text, not colour. */
export const CONTROL_ICONS = {
  sound: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${G}" stroke-width="2"><path d="M4 9h4l5-4v14l-5-4H4z" fill="${G}"/><path d="M16 8c2 2 2 6 0 8M19 5c4 4 4 10 0 14"/></svg>`),
  muted: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${G}" stroke-width="2"><path d="M4 9h4l5-4v14l-5-4H4z" fill="${G}"/><path d="M16 9l6 6M22 9l-6 6"/></svg>`),
  music: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${G}"><path d="M9 4l11-2v13" fill="none" stroke="${G}" stroke-width="2"/><path d="M9 4v14" stroke="${G}" stroke-width="2"/><circle cx="6.5" cy="18" r="3"/><circle cx="17.5" cy="15" r="3"/></svg>`),
  musicOff: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${G}"><path d="M9 4l11-2v13" fill="none" stroke="${G}" stroke-width="2"/><path d="M9 4v14" stroke="${G}" stroke-width="2"/><circle cx="6.5" cy="18" r="3"/><circle cx="17.5" cy="15" r="3"/><path d="M2 2l20 20" stroke="${G}" stroke-width="2.5"/></svg>`),
  motion: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${G}" stroke-width="2"><path d="M2 12c3-6 5-6 8 0s5 6 8 0 3-3 4-2"/></svg>`),
  still: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${G}" stroke-width="2"><path d="M2 12h20"/><path d="M8 6v12M16 6v12"/></svg>`),
} as const;

/** One icon button of the icon row: transparent, gold caption, the icon above it, at least 48 by 44 px. */
const BUTTON_CSS =
  `min-width:48px;max-width:66px;min-height:44px;padding:26px 2px 2px;box-sizing:border-box;border:0;border-radius:10px;` +
  `background:transparent no-repeat center 2px / 22px 22px;color:${G};font:400 11px/1.1 "IM Fell English", Georgia, serif;` +
  `white-space:normal;cursor:pointer;`;

export function createControls(deps: ControlsDeps): Controls {
  const element = document.createElement('div');
  element.className = 'c13-controls';
  element.style.cssText = 'display:flex;gap:4px;align-items:flex-start;';

  const muteButton = document.createElement('button');
  muteButton.type = 'button';
  muteButton.style.cssText = BUTTON_CSS;
  let muted = deps.initialMuted;
  const drawMute = (): void => {
    muteButton.textContent = muted ? 'Unmute' : 'Mute';
    muteButton.setAttribute('aria-pressed', String(muted));
    muteButton.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    muteButton.style.backgroundImage = muted ? CONTROL_ICONS.muted : CONTROL_ICONS.sound;
  };
  muteButton.addEventListener('click', () => {
    muted = !muted;
    drawMute();
    deps.onMuteChange(muted);
  });
  drawMute();

  const reducedMotionSwitch = document.createElement('button');
  reducedMotionSwitch.type = 'button';
  reducedMotionSwitch.setAttribute('role', 'switch');
  reducedMotionSwitch.setAttribute('aria-label', 'Reduced motion');
  reducedMotionSwitch.style.cssText = BUTTON_CSS;
  let reduced = deps.initialReducedMotion;
  const drawSwitch = (): void => {
    reducedMotionSwitch.textContent = reduced ? 'Reduced motion: on' : 'Reduced motion: off';
    reducedMotionSwitch.setAttribute('aria-checked', String(reduced));
    reducedMotionSwitch.style.backgroundImage = reduced ? CONTROL_ICONS.still : CONTROL_ICONS.motion;
  };
  reducedMotionSwitch.addEventListener('click', () => {
    reduced = !reduced;
    drawSwitch();
    deps.onReducedMotionChange(reduced);
  });
  drawSwitch();

  const musicButton = document.createElement('button');
  musicButton.type = 'button';
  musicButton.style.cssText = BUTTON_CSS;
  let musicOn = deps.initialMusicOn;
  const drawMusic = (): void => {
    musicButton.textContent = musicOn ? 'Music: on' : 'Music: off';
    musicButton.setAttribute('aria-pressed', String(musicOn));
    musicButton.setAttribute('aria-label', 'Music');
    musicButton.style.backgroundImage = musicOn ? CONTROL_ICONS.music : CONTROL_ICONS.musicOff;
  };
  musicButton.addEventListener('click', () => {
    musicOn = !musicOn;
    drawMusic();
    deps.onMusicChange(musicOn);
  });
  drawMusic();

  const volumeSlider = document.createElement('input');
  volumeSlider.type = 'range';
  volumeSlider.min = '0';
  volumeSlider.max = '100';
  volumeSlider.step = '1';
  volumeSlider.value = String(deps.initialVolume);
  volumeSlider.setAttribute('aria-label', 'Volume');
  // 52 px wide so the icon row, now with the Menu button (handover 19), fits the 352 px desk.
  volumeSlider.style.cssText = `width:52px;min-height:44px;margin:0;accent-color:${LEDGER_THEME.brass};cursor:pointer;`;
  volumeSlider.addEventListener('input', () => {
    deps.onVolumeChange(Number(volumeSlider.value));
  });

  element.append(muteButton, musicButton, volumeSlider, reducedMotionSwitch);
  return { element, muteButton, musicButton, volumeSlider, reducedMotionSwitch };
}
