// Speech_Bubble part (Charm design, Component G). A round white bubble with a tail and a Wish in the
// self-hosted Caveat font, painted on a CanvasTexture and shown as a Sprite above a Guest (never
// TextGeometry). Shown while the Guest has a Wish, hidden otherwise. It pops in with a small scale
// bounce; under reduced motion it appears at full size at once. Reads plain text only, no Cell text.
import * as THREE from 'three';
import { easeOutBack } from '../tween';

export type SpeechPart = {
  /** Show the Wish, or hide the bubble with null. Re-sending the same text changes nothing. */
  setWish(text: string | null): void;
  /** True while the bubble shows. */
  readonly visible: boolean;
  /** The Wish on show, or null. */
  readonly text: string | null;
  /** Advance the pop-in. `timeSec` is wall-clock seconds. */
  tick(timeSec: number): void;
  /** Local point the bubble is centred on before any lift (in `holder` space). */
  readonly anchor: THREE.Vector3;
  /** The object the bubble hangs on (the Guest group). */
  readonly holder: THREE.Object3D;
  /** Grow the bubble by `scale` (keeping its bottom edge) and lift it by `lift` local units. */
  setFit(scale: number, lift: number): void;
  setReducedMotion(on: boolean): void;
  dispose(): void;
};

export const SPEECH_FONT = "'Caveat', cursive";
export const SPEECH_MAX_CHARS = 80;
export const SPEECH_MAX_LINES = 2;
/** Characters per line when wrapping a Wish. 80 characters fit on two lines of this width. */
export const SPEECH_LINE_CHARS = 40;
/** Bubble size in world units and the height of its centre above the Guest's floor point. */
export const SPEECH_WIDTH = 3.2;
export const SPEECH_HEIGHT = 1.18;
export const SPEECH_CENTER_Y = 2.45;
export const SPEECH_POP_SECONDS = 0.25;
/** Bubble fill: warm paper, held under full white so the bloom pass never washes the text out. */
export const SPEECH_FILL = '#f4eedf';
const CANVAS_W = 540;
const CANVAS_H = 200;
/** Canvas font size of a one-line and a two-line Wish, in canvas pixels. */
export const SPEECH_FONT_ONE_LINE = 66;
export const SPEECH_FONT_TWO_LINES = 58;
/** The smaller font size as a share of the bubble height, so the on-screen size can be worked out. */
export const SPEECH_FONT_SHARE = SPEECH_FONT_TWO_LINES / CANVAS_H;
/** Smallest on-screen font size, in CSS pixels (play-test 16, item 5), and the largest fit scale. */
export const SPEECH_MIN_FONT_PX = 16;
export const SPEECH_MAX_FIT = 2.5;
/** Screen gap kept between two bubbles, in CSS pixels. */
export const SPEECH_GAP_PX = 6;

/**
 * Scale that brings the bubble's text to at least `minPx` on screen, given how many screen pixels one
 * local unit spans at the bubble. Never below 1, never above SPEECH_MAX_FIT. Pure.
 */
export function bubbleFit(pxPerUnit: number, minPx: number = SPEECH_MIN_FONT_PX): number {
  if (!(pxPerUnit > 0)) return 1;
  const fontPx = SPEECH_FONT_SHARE * SPEECH_HEIGHT * pxPerUnit;
  return Math.min(SPEECH_MAX_FIT, Math.max(1, minPx / fontPx));
}

/** A bubble on screen: centre and size in CSS pixels, y growing downwards. */
export type BubbleRect = { x: number; y: number; w: number; h: number };

/**
 * How far to lift each bubble (screen pixels, upwards) so no two overlap. The lowest bubble on screen
 * stays put; each one above it rises just clear of those already placed. Pure; returns lifts in input order.
 */
export function separateBubbles(rects: readonly BubbleRect[], gap: number = SPEECH_GAP_PX): number[] {
  const order = rects.map((_, i) => i).sort((a, b) => rects[b]!.y - rects[a]!.y);
  const lifts = rects.map(() => 0);
  const placed: BubbleRect[] = [];
  for (const i of order) {
    const r = rects[i]!;
    let lift = 0;
    for (let pass = 0; pass <= placed.length; pass++) {
      let moved = false;
      for (const p of placed) {
        const overlapX = Math.abs(r.x - p.x) < (r.w + p.w) / 2 + gap;
        const top = r.y - lift - r.h / 2;
        const bottom = r.y - lift + r.h / 2;
        const overlapY = bottom > p.y - p.h / 2 - gap && top < p.y + p.h / 2 + gap;
        if (overlapX && overlapY) {
          lift = Math.max(lift, r.y + r.h / 2 - (p.y - p.h / 2) + gap);
          moved = true;
        }
      }
      if (!moved) break;
    }
    lifts[i] = lift;
    placed.push({ ...r, y: r.y - lift });
  }
  return lifts;
}

/**
 * Wrap a Wish into at most two lines of at most `lineChars` characters, breaking at spaces. Text past
 * the second line is cut with an ellipsis. Pure.
 */
export function wrapWish(text: string, lineChars: number = SPEECH_LINE_CHARS): string[] {
  const words = text.trim().split(/\s+/).filter((w) => w !== '');
  const all: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line === '' ? word : `${line} ${word}`;
    if (next.length <= lineChars || line === '') {
      line = next;
    } else {
      all.push(line);
      line = word;
    }
  }
  if (line !== '') all.push(line);
  if (all.length <= SPEECH_MAX_LINES) return all;
  const lines = all.slice(0, SPEECH_MAX_LINES);
  const last = lines[SPEECH_MAX_LINES - 1]!;
  lines[SPEECH_MAX_LINES - 1] = `${last.slice(0, Math.max(0, lineChars - 1)).trimEnd()}\u2026`;
  return lines;
}

function drawBubble(canvas: HTMLCanvasElement, text: string): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const tail = 34;
  const bodyH = h - tail - 6;
  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#3a2160';
  ctx.fillStyle = SPEECH_FILL;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 22, 6 + bodyH - 2);
  ctx.lineTo(w / 2 - 6, h - 6);
  ctx.lineTo(w / 2 + 22, 6 + bodyH - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const r = 40;
  ctx.beginPath();
  ctx.moveTo(14 + r, 6);
  ctx.lineTo(w - 14 - r, 6);
  ctx.quadraticCurveTo(w - 14, 6, w - 14, 6 + r);
  ctx.lineTo(w - 14, 6 + bodyH - r);
  ctx.quadraticCurveTo(w - 14, 6 + bodyH, w - 14 - r, 6 + bodyH);
  ctx.lineTo(14 + r, 6 + bodyH);
  ctx.quadraticCurveTo(14, 6 + bodyH, 14, 6 + bodyH - r);
  ctx.lineTo(14, 6 + r);
  ctx.quadraticCurveTo(14, 6, 14 + r, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cover the tail's join so the bubble and tail read as one shape.
  ctx.fillRect(w / 2 - 19, 6 + bodyH - 6, 38, 8);
  const lines = wrapWish(text);
  const size = lines.length > 1 ? SPEECH_FONT_TWO_LINES : SPEECH_FONT_ONE_LINE;
  ctx.fillStyle = '#3a2160';
  ctx.font = `700 ${size}px ${SPEECH_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lineH = size * 1.0;
  const top = 6 + bodyH / 2 - ((lines.length - 1) * lineH) / 2;
  lines.forEach((line, i) => ctx.fillText(line, w / 2, top + i * lineH, w - 60));
}

/** Parent the bubble to `parent` (the Guest group). Nothing is built until the first Wish is shown. */
export function createSpeechPart(parent: THREE.Object3D): SpeechPart {
  type Parts = {
    canvas: HTMLCanvasElement;
    texture: THREE.CanvasTexture;
    material: THREE.SpriteMaterial;
    sprite: THREE.Sprite;
  };
  let parts: Parts | null = null;
  let text: string | null = null;
  let reducedMotion = false;
  let popStart: number | null | undefined; // undefined: no pop; null: starts on next tick
  let disposed = false;

  const build = (): Parts => {
    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, toneMapped: false });
    const sprite = new THREE.Sprite(material);
    sprite.name = 'speech-bubble';
    sprite.position.set(0, SPEECH_CENTER_Y, 0.3);
    sprite.scale.set(SPEECH_WIDTH, SPEECH_HEIGHT, 1);
    sprite.renderOrder = 20;
    sprite.visible = false;
    parent.add(sprite);
    // The font may load after the first paint; repaint once it is ready.
    if (document.fonts?.load) {
      document.fonts
        .load(`700 48px ${SPEECH_FONT}`)
        .then(() => {
          if (!disposed) redraw();
        })
        .catch(() => undefined);
    }
    return { canvas, texture, material, sprite };
  };
  const redraw = (): void => {
    if (!parts || text === null) return;
    drawBubble(parts.canvas, text);
    parts.texture.needsUpdate = true;
  };
  const anchor = new THREE.Vector3(0, SPEECH_CENTER_Y, 0.3);
  let fit = 1;
  let fitLift = 0;
  let pop = 1;
  const setScale = (k: number): void => {
    pop = k;
    parts?.sprite.scale.set(SPEECH_WIDTH * k * fit, SPEECH_HEIGHT * k * fit, 1);
  };
  const place = (): void => {
    // Grow upwards from the bottom edge, so the tail still points at the Guest.
    parts?.sprite.position.set(anchor.x, anchor.y + ((fit - 1) * SPEECH_HEIGHT) / 2 + fitLift, anchor.z);
  };

  return {
    setWish(next: string | null): void {
      const clean = next === null || next === '' ? null : next.slice(0, SPEECH_MAX_CHARS);
      if (clean === text) return;
      const wasShown = text !== null;
      text = clean;
      if (text === null) {
        if (parts) parts.sprite.visible = false;
        popStart = undefined;
        return;
      }
      parts ??= build();
      place();
      redraw();
      parts.sprite.visible = true;
      if (!wasShown && !reducedMotion) {
        popStart = null;
        setScale(0.3);
      } else {
        popStart = undefined;
        setScale(1);
      }
    },
    get visible(): boolean {
      return parts?.sprite.visible ?? false;
    },
    get text(): string | null {
      return text;
    },
    get anchor(): THREE.Vector3 {
      return anchor;
    },
    holder: parent,
    setFit(scale: number, lift: number): void {
      const s = Number.isFinite(scale) ? Math.min(SPEECH_MAX_FIT, Math.max(1, scale)) : 1;
      const l = Number.isFinite(lift) ? Math.max(0, lift) : 0;
      if (s === fit && l === fitLift) return;
      fit = s;
      fitLift = l;
      setScale(pop);
      place();
    },
    tick(timeSec: number): void {
      if (popStart === undefined) return;
      if (popStart === null) popStart = timeSec;
      const k = (timeSec - popStart) / SPEECH_POP_SECONDS;
      if (k >= 1) {
        popStart = undefined;
        setScale(1);
      } else {
        setScale(0.3 + 0.7 * easeOutBack(Math.max(0, k)));
      }
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      if (on) {
        popStart = undefined;
        setScale(1);
      }
    },
    dispose(): void {
      disposed = true;
      if (!parts) return;
      parent.remove(parts.sprite);
      parts.material.dispose();
      parts.texture.dispose();
      parts = null;
    },
  };
}
