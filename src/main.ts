// Cell 13 bootstrap and wiring. Checks for WebGL, starts loading the CC0 models, builds the layout, the
// reception desk (Ledger), the Hotel, the audio engine and the cards (title, confirm, level complete, end),
// reads the debug query and saved progress, and connects them to the GameState store. The game opens on the
// title card (or straight into play with `title=0`); the Menu button brings the title card back.
// Static site only: no backend, no accounts, no API keys, no runtime AI calls.
import './ui/fonts.css';
import level1Text from '../levels/level-1.json?raw';
import level2Text from '../levels/level-2.json?raw';
import level3Text from '../levels/level-3.json?raw';
import level4Text from '../levels/level-4.json?raw';
import level5Text from '../levels/level-5.json?raw';
import level6Text from '../levels/level-6.json?raw';
import level7Text from '../levels/level-7.json?raw';
import level8Text from '../levels/level-8.json?raw';
import sandboxText from '../levels/sandbox.json?raw';
import { hasDebugParams, parseDebugQuery } from './state/debugQuery';
import { loadProgress, openStorage, saveProgress, type StorageLike } from './state/progress';
import { runSolvedFlow } from './state/solvedFlow';
import { createIdleTimer } from './auditor/idleTimer';
import { createAudioEngine, type AudioContextLike, type SfxName } from './audio/engine';
import { createGameState, DEFAULT_VOLUME, levelStampText, type AdvanceResult, type GameState, type Renderer, type Snapshot } from './state/gameState';
import { COMPLETE_CARD, END_CARD, MENU_CONFIRM_CARD, SKIP_TUTORIAL_LABEL, STAR_COPY, TITLE_CARD, WEBGL_MISSING, HOTEL_LABEL } from './auditor/uiCopy';
import { renderStars, renderStarTotal } from './ui/cards/stars';
import { createCoach, type CoachRect } from './ui/guide/coach';
import { tutorialTargets } from './guide/tutorial';
import { createCompleteCard } from './ui/cards/completeCard';
import { createEndCard } from './ui/cards/endCard';
import { createConfirmCard } from './ui/cards/confirmCard';
import { createTitleCard, type TitleCard } from './ui/cards/titleCard';
import { createTitleBackdrop } from './ui/cards/titleBackdrop';
import { createHotel } from './ui/hotel/Hotel';
import { hasWebGL, showErrorStamp } from './ui/hotel/webgl';
import { createGltfLoad } from './ui/hotel/models/gltf';
import { loadModelLibrary } from './ui/hotel/models/library';
import { MODEL_BASE, MODEL_MANIFEST } from './ui/hotel/models/manifest';
import { PALETTE, cssHex } from './ui/hotel/palette';
import { createLedger } from './ui/ledger/Ledger';
import { createControls, initialReducedMotion } from './ui/ledger/controls';
import { createLayout, HOTEL_WIDTH, LOGICAL_HEIGHT } from './ui/layout/Layout';

const app = document.querySelector<HTMLDivElement>('#app');

function showLevelError(target: HTMLElement, fieldPath: string, reason: string): void {
  showErrorStamp(target, levelStampText(fieldPath, reason));
}

// Three.js needs WebGL 2. Without it the Hotel cannot be built, so a plain message shows instead.
const webglReady = app !== null && hasWebGL(() => document.createElement('canvas'));
if (app && !webglReady) {
  document.body.style.margin = '0';
  showErrorStamp(app, WEBGL_MISSING);
}

if (app && webglReady) {
  // Start loading the CC0 models at once (Mansion Requirement 6.2). The loader never rejects; failed
  // roles end up in `missing`. Progress drives the Title_Card loading line once the card exists.
  let modelProgress = { done: 0, total: MODEL_MANIFEST.length };
  let onModelProgress: (done: number, total: number) => void = () => {};
  const modelsReady = loadModelLibrary(MODEL_MANIFEST, `${import.meta.env.BASE_URL}${MODEL_BASE}`, createGltfLoad(), (done, total) => {
    modelProgress = { done, total };
    onModelProgress(done, total);
  });

  document.body.style.margin = '0';
  document.body.style.background = cssHex(PALETTE.nightHorizon);
  const layout = createLayout(app);

  let game: GameState | null = null;
  const ledgerView = createLedger({
    getCellText: (address) => game?.getCellText(address) ?? '',
    select: (address) => game?.select(address),
    touch: (address) => game?.touch(address),
    onHint: () => {
      game?.showHint();
      idle.reset();
    },
    onRestart: () => {
      game?.restart();
      ledgerView.focus();
      idle.reset();
    },
    commit: (address, text) => {
      game?.commit(address, text);
      idle.reset();
    },
    clickCell: (address) => game?.clickCell(address),
    setDraft: (address, text) => game?.setDraft(address, text),
    shrug: (address) => hotel.shrugAt(address),
    onMenu: () => menuConfirm.open(),
  });
  const ledgerPanel = ledgerView.element;
  const noteLine = ledgerView.margin;
  layout.ledgerSlot.appendChild(ledgerPanel);

  // The "CELL 13" Sign is a Hotel part (parts/sign.ts), drawn on the roof.

  // Debug entry: ?level=&solved=&flash=. flash=1 fires the Lightning flash on the first frame.
  const debug = parseDebugQuery(window.location.search);
  // Saved progress (handover 19) under one localStorage key. A debug start neither reads nor writes it,
  // and an unavailable storage (private mode, blocked) is treated as none.
  const storage: StorageLike | null = hasDebugParams(window.location.search) ? null : openStorage(window);
  const LEVEL_TEXTS = [level1Text, level2Text, level3Text, level4Text, level5Text, level6Text, level7Text, level8Text];
  const savedProgress = loadProgress(storage, LEVEL_TEXTS.length);
  let playSfxByName: (name: SfxName) => void = () => {};
  const hotel = createHotel(layout.hotelSlot, HOTEL_WIDTH, LOGICAL_HEIGHT, {
    forceFlash: debug.flash,
    onGlideStart: () => playSfxByName('whoosh'),
    label: HOTEL_LABEL,
  });

  // Hovering a Slot in the Hotel marks its Cell in the Ledger. The callback carries a Cell address only.
  hotel.onSlotHover((address) => ledgerView.setHoverCell(address));
  // Clicking a room writes its address into an `=` Draft or selects it; dragging writes a range (Mansion 13).
  // While a card makes the Ledger inert (the Menu confirm card), the Ledger ignores these.
  hotel.onSlotClick((cell) => ledgerView.slotClicked(cell));
  hotel.onSlotDrag((from, to) => ledgerView.slotDragged(from, to));
  // The Hotel stores the Model_Library when it is ready (with `title=0` the game is already running).
  void modelsReady.then((library) => hotel.setModels(library));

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
  // Procedural sound. No AudioContext exists until the first real click or keypress creates and resumes it.
  const AudioCtor: (new () => AudioContext) | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: new () => AudioContext }).webkitAudioContext;
  const engine = AudioCtor ? createAudioEngine(() => new AudioCtor() as unknown as AudioContextLike, {
        setInterval: (cb, ms) => window.setInterval(cb, ms),
        clearInterval: (h) => window.clearInterval(h as number),
      })
    : null;
  const audio: Renderer = {
    render: (s: Snapshot) => engine?.update({ scene: s.scene, evaluation: s.result, muted: s.muted, musicOn: s.musicOn, volume: s.volume / 100 }),
  };
  playSfxByName = (name) => engine?.playSfx(name);
  const playSolvedChord = (): void => {
    engine?.playSfx('fanfare');
    engine?.playSfx('sparkle');
  };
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
  // Controls: Mute button and Reduced motion switch, real buttons reachable with Tab.
  // Reduced motion starts from the system setting.
  const reducedMotion = initialReducedMotion(window.matchMedia?.bind(window));
  const controls = createControls({
    initialMuted: false,
    initialMusicOn: true,
    initialVolume: DEFAULT_VOLUME,
    onMusicChange: (on) => game?.setMusic(on),
    onVolumeChange: (v) => game?.setVolume(v),
    initialReducedMotion: reducedMotion,
    onMuteChange: (muted) => game?.setMuted(muted),
    onReducedMotionChange: (on) => game?.setReducedMotion(on),
  });
  // The sound and motion controls join Hint and Restart in the desk's icon row.
  ledgerView.toolbar.appendChild(controls.element);
  // Night Auditor: the Instruction_Line replaced the margin note (Mansion 15.1). The Ledger draws it and
  // announces it, including the cycle and Easter egg notes it carries as alerts, so nothing is written here.
  const auditor: Renderer = { render: () => {} };
  // After 20 s with no edit a soft two-note bell plays and the Hint_Button pulses. It no longer opens the
  // hint by itself (Mansion 17.6): only a press, or the third Wrong_Try, does.
  const idle = createIdleTimer({
    onIdle: () => {
      engine?.playSfx('nudge');
      game?.pulseHint();
    },
    setTimer: (cb, ms) => window.setTimeout(cb, ms),
    clearTimer: (h) => window.clearTimeout(h as number),
  });

  // Complete_Card and End_Card: inline cards over the Hotel. They show for the `complete` and `end`
  // phases, make the Ledger inert while they show, and hand focus back to the Formula_Bar when they go.
  const showError = (result: AdvanceResult): void => {
    if (result.ok || !('fieldPath' in result)) return;
    noteLine.textContent = levelStampText(result.fieldPath, result.reason);
    noteLine.style.color = '#8c1c13';
  };
  const completeCard = createCompleteCard(
    layout.hotelSlot,
    COMPLETE_CARD,
    () => {
      if (game) showError(game.next());
    },
    ledgerPanel,
  );
  const endCard = createEndCard(
    layout.hotelSlot,
    END_CARD,
    () => {
      if (game) showError(game.playAgain());
    },
    ledgerPanel,
  );
  // Menu confirm card (handover 19): Stay or Escape closes it and focus goes back to the Menu button;
  // Main menu drops the unfinished Level and shows the Title_Card.
  const menuConfirm = createConfirmCard(layout.hotelSlot, MENU_CONFIRM_CARD, () => goToMenu(), {
    inertTarget: ledgerPanel,
    returnFocus: () => ledgerView.menuButton,
  });
  let goToMenu: () => void = () => {};
  let cardShown: 'none' | 'complete' | 'end' = 'none';
  const cards: Renderer = {
    render(s: Snapshot) {
      const wanted = s.phase === 'complete' ? 'complete' : s.phase === 'end' ? 'end' : 'none';
      if (wanted === cardShown) return;
      cardShown = wanted;
      completeCard.hide();
      endCard.hide();
      if (wanted === 'complete') {
        idle.stop();
        completeCard.setBody(s.level.notes.solved);
        completeCard.setExtra(s.guide.lastStars ? renderStars(s.guide.lastStars, STAR_COPY, { reducedMotion: s.reducedMotion }) : null);
        completeCard.show(s.reducedMotion);
      } else if (wanted === 'end') {
        idle.stop();
        // The last Level's Stars and the total over every Level, out of 24 (only the total after a
        // debug-solved start, where the last Level gave no Stars).
        endCard.setExtra(
          s.guide.lastStars
            ? renderStars(s.guide.lastStars, STAR_COPY, { reducedMotion: s.reducedMotion, total: s.guide.total })
            : renderStarTotal(s.guide.total, STAR_COPY),
        );
        endCard.show(s.reducedMotion);
      } else {
        ledgerView.focus();
        idle.reset();
      }
    },
  };

  // The Tutorial's Coach_Mark overlay over the whole frame. It reads its targets every frame, so the ring
  // follows the drifting camera. It takes no clicks except on the Skip_Link.
  const coach = createCoach(layout.overlaySlot, {
    skipLabel: SKIP_TUTORIAL_LABEL,
    onSkip: () => {
      game?.skipTutorial();
      ledgerView.focus();
    },
    getRects: () => {
      const step = game?.getSnapshot().guide.tutorialStep ?? null;
      if (step === null) return [];
      const targets = tutorialTargets(step);
      const rects: CoachRect[] = [];
      if (targets.hotelCell) {
        const r = hotel.slotScreenRect(targets.hotelCell);
        const canvas = layout.hotelSlot.querySelector('canvas')?.getBoundingClientRect();
        if (r && canvas) rects.push({ x: canvas.left + r.x, y: canvas.top + r.y, width: r.width, height: r.height });
      }
      for (const name of targets.ledger) {
        const r = ledgerView.anchorRect(name);
        if (r) rects.push(r);
      }
      return rects;
    },
  });
  const coachLoop = (): void => {
    coach.tick();
    window.requestAnimationFrame(coachLoop);
  };
  window.requestAnimationFrame(coachLoop);
  const coachRenderer: Renderer = {
    render: (s: Snapshot) => coach.setActive(s.phase === 'playing' && s.guide.tutorialStep !== null, s.reducedMotion),
  };

  // The Title_Backdrop: the concept art over the whole frame while the Phase is `title` (Mansion 19.2).
  // If the image fails, it hides and the Title_Card moves back over the live Hotel (Mansion 19.5).
  let mountedTitleCard: TitleCard | null = null;
  const backdrop = createTitleBackdrop(layout.overlaySlot, `${import.meta.env.BASE_URL}concept-art.jpg`, () => {
    if (mountedTitleCard) layout.hotelSlot.appendChild(mountedTitleCard.element);
  });

  const created = createGameState(
    LEVEL_TEXTS,
    {
      ledger: {
        render: (s: Snapshot) => {
          ledgerView.render(s);
          cards.render(s);
          coachRenderer.render(s);
          backdrop.update(s.phase);
        },
      },
      hotel: hotelRenderer,
      audio,
      auditor,
    },
    {
      now: () => performance.now(),
      sandboxText,
      reducedMotion,
      startPhase: debug.title ? 'title' : 'playing',
      startLevelIndex: debug.level - 1,
      solved: debug.solved,
      forceHaunted: debug.haunted,
      progress: savedProgress,
      hooks: {
        onProgress: (p) => saveProgress(storage, p),
        onSolved: () => {
          // The Level completes once the objective is met and the Guest has arrived. The Complete_Card
          // then slides in. Nothing advances by itself: the Player presses Next room. A Finale Level (Level 8)
          // runs the Finale in the Hotel instead: `celebrate` waits for it, then `completeLevel` goes
          // straight to the End_Card (the flow skips the Complete_Card). The desk is inert from now until
          // the card is dismissed, so no edit can cancel the Finale (handover 20, A1).
          runSolvedFlow({
            desk: ledgerPanel,
            hotel,
            playChord: playSolvedChord,
            completeLevel: () => game?.completeLevel(),
            cardShowing: () => cardShown !== 'none',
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
    // The Title_Card exists from the start, even with `title=0`, because the Menu button brings it back.
    // Start plays the loaded Level (Level 1, or the debug Level). With saved progress past Level 1 the main
    // button is Continue (Level N) and loads that Level fresh; Start over clears the progress and plays Level 1.
    // The card sits centred on the whole frame over the Title_Backdrop, or over the live Hotel if the
    // backdrop image has already failed.
    const begin = (): void => {
      titleCard.hide();
      ledgerView.focus();
      idle.reset();
      void engine?.start();
    };
    const titleCard = createTitleCard(
      backdrop.failed ? layout.hotelSlot : layout.overlaySlot,
      TITLE_CARD,
      {
        onStart: () => {
          const level = titleCard.continueLevel;
          if (level !== null) showError(game?.startAt(level - 1) ?? { ok: true });
          else game?.startPlaying();
          begin();
        },
        onStartOver: () => {
          showError(game?.startOver() ?? { ok: true });
          begin();
        },
        // The sandbox is reachable only from here now (handover 18), not from the End_Card.
        onFreePlay: () => {
          titleCard.hide();
          if (game) showError(game.startSandbox());
          ledgerView.focus();
          void engine?.start();
        },
      },
      ledgerPanel,
    );
    mountedTitleCard = titleCard;
    // Start stays disabled with the loading line until every model role has loaded or failed.
    titleCard.setLoading(modelProgress.done, modelProgress.total);
    onModelProgress = (done, total) => titleCard.setLoading(done, total);
    goToMenu = () => {
      if (!game) return;
      const result = game.goToMenu();
      if (!result.ok) {
        showError(result);
        ledgerView.menuButton.focus({ preventScroll: true });
        return;
      }
      idle.stop();
      titleCard.setProgress(game.getProgress().highestLevel);
      titleCard.show();
    };
    if (game.getSnapshot().phase === 'title') {
      titleCard.setProgress(savedProgress?.highestLevel ?? null);
      titleCard.show();
    } else {
      ledgerView.focus();
      idle.reset();
    }
  }
}
