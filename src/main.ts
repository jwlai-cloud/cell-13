// Cell 13 bootstrap and wiring. Opens straight into Level 1 with Cell B2 selected, the Night
// Auditor's first note showing and the CELL 13 Sign visible. No menu, no title screen.
// Static site only: no backend, no accounts, no API keys, no runtime AI calls.
//
// The Ledger (7.4), Audio engine (7.10), Night Auditor (7.9) and Sign part (7.11) are separate
// tasks. Until they land, small stand-ins below show the selection, the note and the Sign text.
import './ui/fonts.css';
import level1Text from '../levels/level-1.json?raw';
import level2Text from '../levels/level-2.json?raw';
import { parseDebugQuery } from './state/debugQuery';
import { createGameState, type Renderer, type Snapshot } from './state/gameState';
import { createHotel } from './ui/hotel/Hotel';
import { createLayout, HOTEL_WIDTH, LOGICAL_HEIGHT } from './ui/layout/Layout';

const app = document.querySelector<HTMLDivElement>('#app');

function showLevelError(target: HTMLElement, fieldPath: string, reason: string): void {
  target.textContent = `Level rejected at ${fieldPath || '(file)'}: ${reason}`;
  target.style.cssText = 'color:#8c1c13;font:20px "Caveat", cursive;padding:16px;';
}

if (app) {
  document.body.style.margin = '0';
  document.body.style.background = '#000';
  const layout = createLayout(app);

  const ledgerPanel = document.createElement('div');
  ledgerPanel.style.cssText =
    'position:absolute;inset:0;box-sizing:border-box;padding:16px;background:#e8dcc0;' +
    'border-right:4px solid #b58a51;font:16px "JetBrains Mono", monospace;color:#2a2118;';
  const selectionLine = document.createElement('div');
  const noteLine = document.createElement('div');
  noteLine.style.cssText = 'margin-top:16px;font:22px "Caveat", cursive;color:#8c1c13;';
  ledgerPanel.append(selectionLine, noteLine);
  layout.ledgerSlot.appendChild(ledgerPanel);

  const sign = document.createElement('div');
  sign.textContent = 'CELL 13';
  sign.style.cssText =
    'position:absolute;top:56px;left:0;right:0;text-align:center;z-index:1;pointer-events:none;' +
    'font:28px "JetBrains Mono", monospace;letter-spacing:0.3em;color:#b58a51;';
  layout.hotelSlot.appendChild(sign);

  const hotel = createHotel(layout.hotelSlot, HOTEL_WIDTH, LOGICAL_HEIGHT);

  const ledger: Renderer = {
    render(s: Snapshot) {
      selectionLine.textContent = `${s.level.name}: ${s.selection} selected`;
    },
  };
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
  const audio: Renderer = { render() {} };
  const auditor: Renderer = {
    render(s: Snapshot) {
      noteLine.textContent = s.note;
    },
  };

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  // Debug entry: ?level=&solved=&flash=. The flash flag is read for the Lightning part (a later task).
  const debug = parseDebugQuery(window.location.search);
  const created = createGameState(
    [level1Text, level2Text],
    { ledger, hotel: hotelRenderer, audio, auditor },
    { reducedMotion, startLevelIndex: debug.level - 1, solved: debug.solved },
  );
  if (!created.ok) {
    showLevelError(ledgerPanel, created.fieldPath, created.reason);
  }
}
