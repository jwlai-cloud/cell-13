// Cell 13 bootstrap and wiring. Opens straight into Level 1 with Cell B2 selected, the Night
// Auditor's first note showing and the CELL 13 Sign visible. No menu, no title screen.
// Static site only: no backend, no accounts, no API keys, no runtime AI calls.
//
// The Audio engine (7.10), Night Auditor (7.9) and Sign part (7.11) are separate
// tasks. Until they land, small stand-ins below show the selection, the note and the Sign text.
import './ui/fonts.css';
import level1Text from '../levels/level-1.json?raw';
import level2Text from '../levels/level-2.json?raw';
import { parseDebugQuery } from './state/debugQuery';
import { createIdleTimer } from './auditor/idleTimer';
import { createAudioEngine, type AudioContextLike } from './audio/engine';
import { createGameState, levelStampText, type GameState, type Renderer, type Snapshot } from './state/gameState';
import { createHotel } from './ui/hotel/Hotel';
import { createLedger } from './ui/ledger/Ledger';
import { createLayout, HOTEL_WIDTH, LOGICAL_HEIGHT } from './ui/layout/Layout';

const app = document.querySelector<HTMLDivElement>('#app');

function showLevelError(target: HTMLElement, fieldPath: string, reason: string): void {
  target.textContent = levelStampText(fieldPath, reason);
  target.style.cssText = 'color:#8c1c13;font:20px "Caveat", cursive;padding:16px;';
}

if (app) {
  document.body.style.margin = '0';
  document.body.style.background = '#000';
  const layout = createLayout(app);

  let game: GameState | null = null;
  const ledgerView = createLedger({
    getCellText: (address) => game?.getCellText(address) ?? '',
    select: (address) => game?.select(address),
    commit: (address, text) => {
      game?.commit(address, text);
      idle.reset();
    },
  });
  const ledgerPanel = ledgerView.element;
  const noteLine = ledgerView.margin;
  layout.ledgerSlot.appendChild(ledgerPanel);

  const sign = document.createElement('div');
  sign.textContent = 'CELL 13';
  sign.style.cssText =
    'position:absolute;top:56px;left:0;right:0;text-align:center;z-index:1;pointer-events:none;' +
    'font:28px "JetBrains Mono", monospace;letter-spacing:0.3em;color:#b58a51;';
  layout.hotelSlot.appendChild(sign);

  const hotel = createHotel(layout.hotelSlot, HOTEL_WIDTH, LOGICAL_HEIGHT);

  const ledger: Renderer = { render: (s: Snapshot) => ledgerView.render(s) };
  let loadedLevelId = '';
  const hotelRenderer: Renderer = {
    render(s: Snapshot) {
      if (s.level.id !== loadedLevelId) {
        hotel.loadLevel(s.level);
        loadedLevelId = s.level.id;
      }
      hotel.setReducedMotion(s.reducedMotion);
      hotel.update(s.scene);
    },
  };
  // Procedural sound. The context starts suspended and resumes on the first click or keypress.
  const AudioCtor: (new () => AudioContext) | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: new () => AudioContext }).webkitAudioContext;
  const engine = AudioCtor ? createAudioEngine(() => new AudioCtor() as unknown as AudioContextLike) : null;
  const audio: Renderer = {
    render: (s: Snapshot) => engine?.update({ scene: s.scene, evaluation: s.result, muted: s.muted }),
  };
  const playSolvedChord = (): void => engine?.playChord();
  if (engine) {
    const resume = (): void => {
      void engine.start().then((running) => {
        if (running) {
          window.removeEventListener('pointerdown', resume);
          window.removeEventListener('keydown', resume);
        }
      });
    };
    window.addEventListener('pointerdown', resume);
    window.addEventListener('keydown', resume);
  }
  // Mute button: a real button reachable with Tab.
  const muteButton = document.createElement('button');
  muteButton.type = 'button';
  muteButton.textContent = 'Mute';
  muteButton.setAttribute('aria-pressed', 'false');
  muteButton.setAttribute('aria-label', 'Mute sound');
  muteButton.style.cssText =
    'align-self:flex-start;font:14px "JetBrains Mono", monospace;padding:4px 10px;background:#f1e8d0;' +
    'color:#2a2118;border:2px solid #2a2118;cursor:pointer;';
  muteButton.addEventListener('click', () => {
    const next = !(game?.getSnapshot().muted ?? false);
    game?.setMuted(next);
    muteButton.textContent = next ? 'Unmute' : 'Mute';
    muteButton.setAttribute('aria-pressed', String(next));
    muteButton.setAttribute('aria-label', next ? 'Unmute sound' : 'Mute sound');
  });
  ledgerPanel.appendChild(muteButton);
  /** Pause before the next Level appears, so the warm glow and the chord are seen and heard. */
  const ADVANCE_DELAY_MS = 1800;
  // Night Auditor: write each new note in the margin and announce its full text.
  let lastNote: string | null = null;
  const auditor: Renderer = {
    render(s: Snapshot) {
      if (s.note === lastNote) return;
      lastNote = s.note;
      ledgerView.writeNote(s.note, s.reducedMotion);
      ledgerView.announce(s.note);
    },
  };
  // Three knocks and a creak play, then the hint is written.
  const KNOCK_LEAD_MS = 2000;
  const idle = createIdleTimer({
    onIdle: () => {
      engine?.playKnocksAndCreak();
      window.setTimeout(() => game?.showHint(), engine ? KNOCK_LEAD_MS : 0);
    },
    setTimer: (cb, ms) => window.setTimeout(cb, ms),
    clearTimer: (h) => window.clearTimeout(h as number),
  });

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  // Debug entry: ?level=&solved=&flash=. The flash flag is read for the Lightning part (a later task).
  const debug = parseDebugQuery(window.location.search);
  const created = createGameState(
    [level1Text, level2Text],
    { ledger, hotel: hotelRenderer, audio, auditor },
    {
      reducedMotion,
      startLevelIndex: debug.level - 1,
      solved: debug.solved,
      hooks: {
        onSolved: () => {
          // The Level completes once the objective is met and the Guest has arrived.
          hotel.whenGuestsSettled(() => {
            playSolvedChord();
            hotel.warm();
            // No menu: move on by itself. On the last Level advance() declines and the Hotel stays solved.
            window.setTimeout(() => {
              const next = game?.advance();
              idle.reset();
              if (next && !next.ok && next.reason !== 'last-level') {
                const failure = next as { fieldPath: string; reason: string };
                noteLine.textContent = levelStampText(failure.fieldPath, failure.reason);
                noteLine.style.color = '#8c1c13';
              }
            }, ADVANCE_DELAY_MS);
          });
        },
      },
    },
  );
  if (!created.ok) {
    showLevelError(ledgerPanel, created.fieldPath, created.reason);
  } else {
    game = created.game;
    // The first render ran before `game` existed, so draw the Ledger again with the cell text.
    ledgerView.render(game.getSnapshot());
    ledgerView.focus();
    idle.reset();
  }
}
