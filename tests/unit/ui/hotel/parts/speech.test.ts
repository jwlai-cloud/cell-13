import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  bubbleFit,
  createSpeechPart,
  separateBubbles,
  SPEECH_FONT,
  SPEECH_FONT_SHARE,
  SPEECH_GAP_PX,
  SPEECH_HEIGHT,
  SPEECH_MAX_CHARS,
  SPEECH_MAX_LINES,
  SPEECH_MIN_FONT_PX,
  SPEECH_POP_SECONDS,
  SPEECH_WIDTH,
  wrapWish,
} from '../../../../../src/ui/hotel/parts/speech';
import { createGuestPart } from '../../../../../src/ui/hotel/parts/guest';
import { createFakeDocument, type Painted } from '../fakeCanvas';

// Fake browser API only: a canvas whose 2D context records the text it paints.
const painted: Painted[] = [];

beforeEach(() => {
  painted.length = 0;
  vi.stubGlobal('document', createFakeDocument(painted));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function bubble(root: THREE.Object3D): THREE.Sprite | undefined {
  return root.getObjectByName('speech-bubble') as THREE.Sprite | undefined;
}

describe('wrapWish', () => {
  it('keeps a short Wish on one line', () => {
    expect(wrapWish("It's dark in here! Put a number in B2.")).toEqual(["It's dark in here! Put a number in B2."]);
  });

  it('wraps at spaces into at most two lines, each within the line width', () => {
    const wish = 'Please take me over to the other room, I would love to see the view from there!';
    expect(wish.length).toBeLessThanOrEqual(SPEECH_MAX_CHARS);
    const lines = wrapWish(wish);
    expect(lines.length).toBe(2);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(40);
    expect(lines.join(' ')).toBe(wish);
  });

  it('never gives more than two lines, and cuts long text with an ellipsis', () => {
    const lines = wrapWish('word '.repeat(60), 20);
    expect(lines.length).toBe(SPEECH_MAX_LINES);
    expect(lines[1]!.endsWith('\u2026')).toBe(true);
  });

  it('gives no lines for empty text', () => {
    expect(wrapWish('   ')).toEqual([]);
  });
});

describe('createSpeechPart', () => {
  it('builds nothing and shows nothing until a Wish arrives', () => {
    const parent = new THREE.Group();
    const part = createSpeechPart(parent);
    expect(part.visible).toBe(false);
    expect(part.text).toBeNull();
    expect(bubble(parent)).toBeUndefined();
  });

  it('shows the Wish in the Caveat font while set and hides it when cleared', () => {
    const parent = new THREE.Group();
    const part = createSpeechPart(parent);
    part.setWish('Take me to B1! Try =A1 there.');
    expect(part.visible).toBe(true);
    expect(part.text).toBe('Take me to B1! Try =A1 there.');
    expect(bubble(parent)!.visible).toBe(true);
    expect(painted.some((p) => p.text === 'Take me to B1! Try =A1 there.')).toBe(true);
    expect(painted.every((p) => p.font.includes('Caveat'))).toBe(true);
    expect(SPEECH_FONT).toContain('Caveat');
    part.setWish(null);
    expect(part.visible).toBe(false);
    expect(part.text).toBeNull();
    expect(bubble(parent)!.visible).toBe(false);
  });

  it('shows again after being hidden, and treats an empty string as no Wish', () => {
    const parent = new THREE.Group();
    const part = createSpeechPart(parent);
    part.setWish('Hello');
    part.setWish('');
    expect(part.visible).toBe(false);
    part.setWish('Hello again');
    expect(part.visible).toBe(true);
  });

  it('pops in from a small scale to full size over the pop time', () => {
    const parent = new THREE.Group();
    const part = createSpeechPart(parent);
    part.setWish('Hi');
    const sprite = bubble(parent)!;
    expect(sprite.scale.x).toBeLessThan(SPEECH_WIDTH * 0.5);
    part.tick(10);
    part.tick(10 + SPEECH_POP_SECONDS * 2);
    expect(sprite.scale.x).toBeCloseTo(SPEECH_WIDTH, 6);
    expect(sprite.scale.y).toBeCloseTo(SPEECH_HEIGHT, 6);
  });

  it('appears at full size at once under reduced motion', () => {
    const parent = new THREE.Group();
    const part = createSpeechPart(parent);
    part.setReducedMotion(true);
    part.setWish('Hi');
    const sprite = bubble(parent)!;
    expect(sprite.scale.x).toBeCloseTo(SPEECH_WIDTH, 6);
    expect(sprite.scale.y).toBeCloseTo(SPEECH_HEIGHT, 6);
  });

  it('removes its sprite on dispose', () => {
    const parent = new THREE.Group();
    const part = createSpeechPart(parent);
    part.setWish('Hi');
    part.dispose();
    expect(bubble(parent)).toBeUndefined();
  });
});

describe('Guest Speech_Bubble', () => {
  const POS = new THREE.Vector3(3, 1.1, 0);

  it('shows the bubble over the Guest while a wish is given and hides it when the wish goes', () => {
    const scene = new THREE.Scene();
    const guest = createGuestPart(scene, 'g');
    guest.update({ visible: true, trait: 'hat', position: POS, wish: "It's dark in here! Put a number in B2." });
    expect(guest.wish).toBe("It's dark in here! Put a number in B2.");
    const group = scene.getObjectByName('guest:g')!;
    expect(bubble(group)!.visible).toBe(true);
    guest.update({ visible: true, trait: 'hat', position: POS, wish: null });
    expect(guest.wish).toBeNull();
    expect(bubble(group)!.visible).toBe(false);
  });

  it('shows no bubble when the Guest has no wish, or is not visible', () => {
    const scene = new THREE.Scene();
    const guest = createGuestPart(scene, 'g');
    guest.update({ visible: true, trait: 'hat', position: POS });
    expect(guest.wish).toBeNull();
    guest.update({ visible: false, trait: 'hat', position: POS, wish: 'Hi' });
    expect(guest.wish).toBeNull();
  });

  it('a Failure_Line or Tutorial line (setSay) replaces the Wish until it is cleared (Mansion 17.1)', () => {
    const scene = new THREE.Scene();
    const guest = createGuestPart(scene, 'g');
    guest.update({ visible: true, trait: 'hat', position: POS, wish: 'Take me to B1.' });
    guest.setSay('Click my room!');
    expect(guest.wish).toBe('Click my room!');
    // A re-render keeps the line on show.
    guest.update({ visible: true, trait: 'hat', position: POS, wish: 'Take me to B1.' });
    expect(guest.wish).toBe('Click my room!');
    guest.setSay(null);
    expect(guest.wish).toBe('Take me to B1.');
  });
});

describe('bubble size and spacing on screen (play-test 16, item 5)', () => {
  it('grows a bubble until its text is at least 16 px, and never shrinks it', () => {
    expect(SPEECH_MIN_FONT_PX).toBeGreaterThanOrEqual(16);
    for (const px of [10, 25, 40, 60, 200]) {
      const k = bubbleFit(px);
      expect(k).toBeGreaterThanOrEqual(1);
      const fontPx = SPEECH_FONT_SHARE * SPEECH_HEIGHT * px * k;
      if (k < 2.5) expect(fontPx).toBeGreaterThanOrEqual(SPEECH_MIN_FONT_PX - 1e-9);
    }
    expect(bubbleFit(0)).toBe(1);
    expect(bubbleFit(Number.NaN)).toBe(1);
  });

  it('lifts bubbles so none overlap, keeping the lowest one in place', () => {
    const rects = [
      { x: 100, y: 300, w: 200, h: 80 },
      { x: 180, y: 290, w: 200, h: 80 },
      { x: 140, y: 280, w: 200, h: 80 },
      { x: 600, y: 300, w: 200, h: 80 },
    ];
    const lifts = separateBubbles(rects);
    expect(lifts[0]).toBe(0);
    expect(lifts[3]).toBe(0);
    const moved = rects.map((r, i) => ({ ...r, y: r.y - lifts[i]! }));
    for (let i = 0; i < moved.length; i++) {
      for (let j = i + 1; j < moved.length; j++) {
        const a = moved[i]!;
        const b = moved[j]!;
        const overlapX = Math.abs(a.x - b.x) < (a.w + b.w) / 2;
        const overlapY = Math.abs(a.y - b.y) < (a.h + b.h) / 2 + SPEECH_GAP_PX - 1e-9;
        expect(overlapX && overlapY, `${i} and ${j}`).toBe(false);
      }
    }
  });

  it('keeps the bubble bottom in place while it grows and adds the lift', () => {
    const root = new THREE.Group();
    const part = createSpeechPart(root);
    part.setReducedMotion(true);
    part.setWish('Light my room, please.');
    const sprite = bubble(root)!;
    const bottom = sprite.position.y - sprite.scale.y / 2;
    part.setFit(1.5, 0.4);
    expect(sprite.scale.y).toBeCloseTo(SPEECH_HEIGHT * 1.5, 6);
    expect(sprite.position.y - sprite.scale.y / 2).toBeCloseTo(bottom + 0.4, 6);
    part.dispose();
  });
});
