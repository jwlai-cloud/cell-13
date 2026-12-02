// Ledger controls: the Mute button and the Reduced motion switch. Both are real buttons, reachable
// with Tab, with accessible names. They hold no game rules: they report a choice through callbacks.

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

const BUTTON_CSS =
  'font:14px "JetBrains Mono", monospace;padding:4px 10px;background:#f1e8d0;color:#2a2118;' +
  'border:2px solid #2a2118;cursor:pointer;';

export function createControls(deps: ControlsDeps): Controls {
  const element = document.createElement('div');
  element.className = 'c13-controls';
  element.style.cssText = 'display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;';

  const muteButton = document.createElement('button');
  muteButton.type = 'button';
  muteButton.style.cssText = BUTTON_CSS;
  let muted = deps.initialMuted;
  const drawMute = (): void => {
    muteButton.textContent = muted ? 'Unmute' : 'Mute';
    muteButton.setAttribute('aria-pressed', String(muted));
    muteButton.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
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
    musicButton.textContent = musicOn ? '♪ Music: on' : '♪ Music: off';
    musicButton.setAttribute('aria-pressed', String(musicOn));
    musicButton.setAttribute('aria-label', 'Music');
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
  volumeSlider.style.cssText = 'width:90px;accent-color:#7b4fd6;cursor:pointer;';
  volumeSlider.addEventListener('input', () => {
    deps.onVolumeChange(Number(volumeSlider.value));
  });

  element.append(muteButton, musicButton, volumeSlider, reducedMotionSwitch);
  return { element, muteButton, musicButton, volumeSlider, reducedMotionSwitch };
}
