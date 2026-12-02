// Dev harness for task 5.5. Renders Level 1's Room dark or lit through the real pipeline
// (evaluate, objectives, deriveSceneState, Hotel) so the first Room can be screenshotted
// before the Ledger exists. Opened with ?harness=room (dark) or ?harness=room&cell=5 (lit).
// Wiring code: value imports from evaluator/level/scene are allowed here.
import level1Text from '../../levels/level-1.json?raw';
import { evaluate } from '../evaluator/evaluate';
import { loadLevelFromJson } from '../level/validate';
import { checkObjectives } from '../level/objectives';
import { deriveSceneState } from '../scene/deriveSceneState';
import { createHotel } from '../ui/hotel/Hotel';
import { createLayout, HOTEL_WIDTH, LOGICAL_HEIGHT } from '../ui/layout/Layout';

export function startRoomHarness(app: HTMLElement, search: URLSearchParams): void {
  const loaded = loadLevelFromJson(level1Text);
  if (!loaded.ok) {
    app.textContent = `Level rejected at ${loaded.fieldPath}: ${loaded.reason}`;
    return;
  }
  const level = loaded.level;
  document.body.style.margin = '0';
  document.body.style.background = '#101923';
  // The Hotel is built at the fixed logical size; Layout scales the whole frame (task 7.1).
  const layout = createLayout(app);
  layout.ledgerSlot.style.background = '#e8dcc0';
  layout.ledgerSlot.style.borderRight = '4px solid #b58a51';
  layout.ledgerSlot.style.boxSizing = 'border-box';
  layout.ledgerSlot.style.font = '20px "IM Fell English", serif';
  layout.ledgerSlot.style.padding = '16px';
  layout.ledgerSlot.textContent = 'Ledger (placeholder until task 7.4)';
  const hotel = createHotel(layout.hotelSlot, HOTEL_WIDTH, LOGICAL_HEIGHT);
  hotel.loadLevel(level);
  if (search.get('reduced') === '1') hotel.setReducedMotion(true);

  const cellTexts = new Map<string, string>();
  const text = search.get('cell');
  if (text !== null) cellTexts.set('B2', text);
  const result = evaluate(cellTexts, level.grid);
  const report = checkObjectives(level, result);
  hotel.update(deriveSceneState(level, result, report, 0, false));
}
