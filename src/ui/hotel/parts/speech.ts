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
  const size = lines.length > 1 ? 54 : 62;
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
  const setScale = (k: number): void => {
    parts?.sprite.scale.set(SPEECH_WIDTH * k, SPEECH_HEIGHT * k, 1);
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
