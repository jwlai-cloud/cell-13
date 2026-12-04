// Behaviour tests that play Levels through the real game state and the real Hotel (handover 20, part A).
// Only browser APIs are faked (WebGL, the 2D canvas, the frame clock); see hotelHarness.ts.
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { fakeContainer, installHotelBrowser, type FrameDriver } from './hotelHarness';

vi.mock('three', async (importOriginal) => ({
  ...(await importOriginal<typeof import('three')>()),
  WebGLRenderer: (await import('./hotelHarness')).FakeWebGLRenderer,
}));

import level1Text from '../../../../levels/level-1.json?raw';
import level2Text from '../../../../levels/level-2.json?raw';
import level3Text from '../../../../levels/level-3.json?raw';
import level4Text from '../../../../levels/level-4.json?raw';
import level5Text from '../../../../levels/level-5.json?raw';
import level6Text from '../../../../levels/level-6.json?raw';
import level7Text from '../../../../levels/level-7.json?raw';
import level8Text from '../../../../levels/level-8.json?raw';
import { createHotel, type Hotel } from '../../../../src/ui/hotel/Hotel';
import { createGameState, type GameState, type Renderer, type Snapshot } from '../../../../src/state/gameState';
import { runSolvedFlow } from '../../../../src/state/solvedFlow';

const LEVELS = [level1Text, level2Text, level3Text, level4Text, level5Text, level6Text, level7Text, level8Text];

let driver: FrameDriver | null = null;
afterEach(() => {
  driver?.restore();
  driver = null;
});

type Play = { game: GameState; hotel: Hotel; desk: { inert: boolean }; driver: FrameDriver };

/**
 * Start the game on a Level (0-based) with the Hotel rendering every Snapshot, the way main.ts wires it.
 * `desk.inert` stands in for the reception desk panel; `tryCommit` is a Player edit, which the browser
 * drops while the desk is inert.
 */
function play(levelIndex: number): Play & { tryCommit(cell: string, text: string): void } {
  driver = installHotelBrowser();
  const hotel = createHotel(fakeContainer(), 1280, 720);
  const desk = { inert: false };
  let loadedId = '';
  const hotelRenderer: Renderer = {
    render(s: Snapshot) {
      if (s.level.id !== loadedId) {
        hotel.loadLevel(s.level);
        loadedId = s.level.id;
      }
      hotel.setReducedMotion(s.reducedMotion);
      hotel.update(s.scene);
    },
  };
  const none: Renderer = { render: () => {} };
  let game: GameState | null = null;
  const created = createGameState(LEVELS, { ledger: none, hotel: hotelRenderer, audio: none, auditor: none }, {
    startLevelIndex: levelIndex,
    now: () => performance.now(),
    hooks: {
      onSolved: () =>
        runSolvedFlow({
          desk,
          hotel,
          playChord: () => {},
          completeLevel: () => game?.completeLevel(),
          cardShowing: () => {
            const phase = game?.getSnapshot().phase;
            return phase === 'complete' || phase === 'end';
          },
        }),
    },
  });
  if (!created.ok) throw new Error(`level rejected: ${created.fieldPath}`);
  game = created.game;
  const g = game;
  return {
    game: g,
    hotel,
    desk,
    driver,
    tryCommit(cell, text) {
      if (!desk.inert) g.commit(cell, text);
    },
  };
}

/** Storm brightness: the warm ambient light of the Lightning part. */
function stormLight(hotel: Hotel): number {
  let intensity = 0;
  hotel.scene.getObjectByName('lightning')?.traverse((o) => {
    if (o instanceof THREE.AmbientLight) intensity = Math.max(intensity, o.intensity);
  });
  return intensity;
}

/** Intensity of every room lamp in the Hotel, by room id. */
function roomLamps(hotel: Hotel): Map<string, number> {
  const out = new Map<string, number>();
  hotel.scene.traverse((o) => {
    if (!o.name.startsWith('room:') || o.name.startsWith('room:empty-')) return;
    const light = o.getObjectByName('room-light');
    if (light instanceof THREE.PointLight) out.set(o.name.slice(5), light.intensity);
  });
  return out;
}

describe('Level 8 Finale and the End_Card (handover 20, A1)', () => {
  it('keeps the End_Card when the Player tries to commit a change during the Finale', () => {
    const p = play(7);
    p.driver.frames(5);
    p.tryCommit('C3', '=SUM(B1:B2)');
    expect(p.game.getSnapshot().objectives.allMet).toBe(true);
    // The desk is inert from the moment of the solve.
    expect(p.desk.inert).toBe(true);
    p.driver.run(1);
    // A change during the Finale: it would unsolve the Level and cancel the Finale if it landed.
    p.tryCommit('C3', '');
    p.tryCommit('B2', '1');
    p.driver.run(1);
    p.tryCommit('C3', '13');
    expect(p.game.getSnapshot().phase).toBe('playing');
    p.driver.run(4);
    expect(p.game.getSnapshot().phase).toBe('end');
    expect(p.game.getCellText('C3')).toBe('=SUM(B1:B2)');
    // The End_Card is up, so the desk stays inert until the card hides.
    expect(p.desk.inert).toBe(true);
  });

  it('reaches the End_Card after the 5 s Finale with no edit', () => {
    const p = play(7);
    p.tryCommit('C3', '=SUM(B1:B2)');
    p.driver.run(4.5);
    expect(p.game.getSnapshot().phase).toBe('playing');
    p.driver.run(1);
    expect(p.game.getSnapshot().phase).toBe('end');
  });
});

describe('Restart during the celebration (handover 20, A4)', () => {
  it('shows no card and does not skip the Level when Restart comes before the card', () => {
    const p = play(0);
    p.tryCommit('B2', '5');
    expect(p.game.getSnapshot().objectives.allMet).toBe(true);
    // Restart lands before the celebration ends (through the game state; the desk button is inert).
    p.game.restart();
    p.driver.run(3);
    const s = p.game.getSnapshot();
    expect(s.phase).toBe('playing');
    expect(s.levelIndex).toBe(0);
    expect(s.objectives.allMet).toBe(false);
    // No card follows, so the desk is free again.
    expect(p.desk.inert).toBe(false);
  });

  it('still shows the Complete_Card after a solve with no Restart', () => {
    const p = play(0);
    p.tryCommit('B2', '5');
    p.driver.run(3);
    expect(p.game.getSnapshot().phase).toBe('complete');
    expect(p.game.getSnapshot().levelIndex).toBe(0);
  });
});

describe('No storm replay on a later Level (handover 20, A2)', () => {
  it('loads the next Level after a haunting with no storm and no lamp return', () => {
    // Level 5 opens haunted: the storm plays once.
    const p = play(4);
    expect(p.game.getSnapshot().scene.haunted.active).toBe(true);
    let peak = 0;
    for (let i = 0; i < 40; i++) {
      p.driver.frames(1);
      peak = Math.max(peak, stormLight(p.hotel));
    }
    expect(peak).toBeGreaterThan(0.5);
    // Break the loop: the haunting ends, the lamps come back one by one, the Level is solved.
    p.tryCommit('C2', '5');
    expect(p.game.getSnapshot().scene.haunted.active).toBe(false);
    p.driver.run(4);
    expect(p.game.getSnapshot().phase).toBe('complete');
    expect(stormLight(p.hotel)).toBe(0);

    // Next room: Level 6 loads calm.
    expect(p.game.next()).toEqual({ ok: true });
    expect(p.game.getSnapshot().level.id).toBe('level-6');
    expect(p.game.getSnapshot().scene.haunted.active).toBe(false);
    const lit = p.game.getSnapshot().scene.rooms.filter((r) => r.lit && r.value > 0).map((r) => r.roomId);
    expect(lit.length).toBeGreaterThan(1);
    peak = 0;
    for (let i = 0; i < 40; i++) {
      p.driver.frames(1);
      peak = Math.max(peak, stormLight(p.hotel));
      // Every lit room keeps its lamp on from the first frame: none waits for a lamp return.
      const lamps = roomLamps(p.hotel);
      for (const id of lit) expect(lamps.get(id) ?? 0, `${id} at frame ${i}`).toBeGreaterThan(0);
    }
    expect(peak).toBe(0);
  });
});

describe('Hotel canvas name (handover 20, part C)', () => {
  it('names the WebGL canvas "The hotel" for screen readers', async () => {
    driver = installHotelBrowser();
    const { HOTEL_LABEL } = await import('../../../../src/auditor/uiCopy');
    const appended: Array<{ attributes: Map<string, string> }> = [];
    const container = { appendChild: (el: { attributes: Map<string, string> }) => appended.push(el) } as unknown as HTMLElement;
    createHotel(container, 1280, 720, { label: HOTEL_LABEL });
    expect(appended).toHaveLength(1);
    expect(appended[0]!.attributes.get('aria-label')).toBe('The hotel');
    expect(appended[0]!.attributes.get('role')).toBe('img');
  });
});
