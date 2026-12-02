// Cell 13 bootstrap. Placeholder until the Ledger and Hotel are wired (task 7.2).
// Static site only: no backend, no accounts, no API keys, no runtime AI calls.

import './ui/fonts.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  const params = new URLSearchParams(window.location.search);
  if (params.get('harness') === 'room') {
    // Dev harness for the first-room screenshots (task 5.5), replaced by the real wiring in 7.2.
    void import('./state/roomHarness').then((m) => m.startRoomHarness(app, params));
  } else {
    app.textContent = 'Cell 13';
  }
}
