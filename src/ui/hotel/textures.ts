// Canvas textures for the Hotel scene (wallpaper, floor boards, clapboard, shingles, sky, skyline, glows).
// Everything is drawn at runtime on a 2D canvas: no image files, no downloads. Drawing is deterministic
// (a small seeded generator), so the same call always paints the same picture.
import * as THREE from 'three';

/** Tiny deterministic generator (mulberry32). Cosmetic only; no gameplay value comes from it. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function toTexture(canvas: HTMLCanvasElement, repeat?: [number, number]): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.anisotropy = 4;
  return tex;
}

export type WallpaperKind = 'wine' | 'green';

/** Striped (wine) or damask-style (green) wallpaper. Mid-tone so lamp light can bring the colour out. */
export function makeWallpaperTexture(kind: WallpaperKind): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    if (kind === 'wine') {
      ctx.fillStyle = '#6b1f2c';
      ctx.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 32) {
        ctx.fillStyle = '#7d2a39';
        ctx.fillRect(x, 0, 16, 256);
        ctx.fillStyle = '#4f1520';
        ctx.fillRect(x + 16, 0, 2, 256);
      }
      ctx.fillStyle = 'rgba(214,170,110,0.35)';
      for (let y = 16; y < 256; y += 48) {
        for (let x = 8; x < 256; x += 32) {
          ctx.beginPath();
          ctx.arc(x + 8, y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      ctx.fillStyle = '#1f4a3a';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(160,210,170,0.28)';
      ctx.fillStyle = 'rgba(160,210,170,0.16)';
      ctx.lineWidth = 2;
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          const cx = col * 64 + (row % 2 === 0 ? 32 : 0);
          const cy = row * 64 + 32;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 22);
          ctx.quadraticCurveTo(cx + 18, cy - 4, cx, cy + 22);
          ctx.quadraticCurveTo(cx - 18, cy - 4, cx, cy - 22);
          ctx.fill();
          ctx.stroke();
        }
      }
    }
  }
  return toTexture(canvas, [2, 1.4]);
}

/** Wooden floor boards with grain lines and plank joints. */
export function makeFloorTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    const rand = seeded(11);
    const plank = 256 / 6;
    for (let i = 0; i < 6; i++) {
      const shade = 70 + Math.floor(rand() * 26);
      ctx.fillStyle = `rgb(${shade + 28},${shade + 6},${shade - 22})`;
      ctx.fillRect(i * plank, 0, plank, 256);
      ctx.strokeStyle = 'rgba(20,10,4,0.35)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 5; g++) {
        const gx = i * plank + 4 + rand() * (plank - 8);
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx + (rand() - 0.5) * 6, 256);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(10,4,0,0.7)';
      ctx.fillRect(i * plank, 0, 2, 256);
      ctx.fillRect(i * plank, 60 + rand() * 140, plank, 2);
    }
  }
  return toTexture(canvas, [1, 1]);
}

/** Dark horizontal clapboard for the outer walls. */
export function makeClapboardTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(128, 256);
  if (ctx) {
    const rand = seeded(5);
    const rows = 16;
    for (let i = 0; i < rows; i++) {
      const s = 34 + Math.floor(rand() * 12);
      ctx.fillStyle = `rgb(${s},${s + 4},${s + 12})`;
      ctx.fillRect(0, (i * 256) / rows, 128, 256 / rows);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, (i * 256) / rows, 128, 2);
      ctx.fillStyle = 'rgba(120,140,170,0.12)';
      ctx.fillRect(0, (i * 256) / rows + 2, 128, 1);
    }
  }
  return toTexture(canvas, [3, 3]);
}

/** Slate shingle rows for the roof. */
export function makeShingleTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 128);
  if (ctx) {
    const rand = seeded(23);
    ctx.fillStyle = '#1e2733';
    ctx.fillRect(0, 0, 256, 128);
    const rows = 8;
    const rh = 128 / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 === 0 ? 0 : 10;
      for (let x = -10; x < 256; x += 20) {
        const s = 38 + Math.floor(rand() * 18);
        ctx.fillStyle = `rgb(${s},${s + 8},${s + 22})`;
        ctx.fillRect(x + off + 1, r * rh + 1, 18, rh - 2);
      }
    }
  }
  return toTexture(canvas, [4, 1]);
}

/** Vertical night-sky gradient with a few stars. */
export function makeSkyTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 512);
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#05090f');
    g.addColorStop(0.55, '#0e1a2b');
    g.addColorStop(1, '#2a3f58');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 512);
    const rand = seeded(3);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(210,225,255,${0.25 + rand() * 0.5})`;
      const s = rand() < 0.15 ? 2 : 1;
      ctx.fillRect(rand() * 256, rand() * 380, s, s);
    }
  }
  return toTexture(canvas);
}

/** Soft radial glow, white centre to transparent edge. Tint it through the material colour. */
export function makeGlowTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(128, 128);
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return toTexture(canvas);
}

/** Pale disc with faint craters and a hard edge, for the moon. */
export function makeMoonTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const halo = ctx.createRadialGradient(128, 128, 60, 128, 128, 128);
    halo.addColorStop(0, 'rgba(220,235,255,0.5)');
    halo.addColorStop(1, 'rgba(220,235,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 256, 256);
    const disc = ctx.createRadialGradient(118, 114, 6, 128, 128, 68);
    disc.addColorStop(0, '#ffffff');
    disc.addColorStop(1, '#d6e2f2');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(128, 128, 68, 0, Math.PI * 2);
    ctx.fill();
    const rand = seeded(9);
    ctx.fillStyle = 'rgba(150,170,200,0.28)';
    for (let i = 0; i < 9; i++) {
      const a = rand() * Math.PI * 2;
      const r = rand() * 44;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 4 + rand() * 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return toTexture(canvas);
}

/**
 * Far silhouettes: crooked roofs and bare trees as flat dark shapes on a transparent canvas.
 * `layer` 0 is the far, lighter row; 1 is the nearer, darker row.
 */
export function makeSkylineTexture(layer: 0 | 1): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const { canvas, ctx } = makeCanvas(w, h);
  if (ctx) {
    const rand = seeded(100 + layer);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = layer === 0 ? '#16243a' : '#0a111b';
    ctx.strokeStyle = ctx.fillStyle;
    // A low ridge under everything so the shapes stand on something.
    ctx.fillRect(0, h - 30, w, 30);
    let x = 10 + layer * 60;
    while (x < w - 60) {
      if (rand() < 0.5) {
        // Crooked house: walls, a lopsided roof, a chimney.
        const bw = 70 + rand() * 70;
        const bh = 50 + rand() * 60;
        const base = h - 28;
        const lean = (rand() - 0.5) * 16;
        ctx.beginPath();
        ctx.moveTo(x, base);
        ctx.lineTo(x + lean, base - bh);
        ctx.lineTo(x + bw * 0.5 + lean * 1.6, base - bh - 38 - rand() * 26);
        ctx.lineTo(x + bw + lean * 0.4, base - bh + rand() * 8);
        ctx.lineTo(x + bw, base);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(x + bw * 0.7, base - bh - 40, 9, 34);
        x += bw + 30 + rand() * 50;
      } else {
        // Bare tree: trunk and forking branches.
        const th = 80 + rand() * 80;
        const base = h - 28;
        ctx.lineCap = 'round';
        const branch = (bx: number, by: number, len: number, ang: number, width: number, depth: number): void => {
          const ex = bx + Math.sin(ang) * len;
          const ey = by - Math.cos(ang) * len;
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          if (depth > 0) {
            branch(ex, ey, len * 0.7, ang - 0.5 - rand() * 0.3, width * 0.7, depth - 1);
            branch(ex, ey, len * 0.7, ang + 0.5 + rand() * 0.3, width * 0.7, depth - 1);
          }
        };
        branch(x, base, th * 0.38, (rand() - 0.5) * 0.2, 7, 4);
        x += 70 + rand() * 60;
      }
    }
  }
  return toTexture(canvas);
}

/** Brass plate with a darker rim; the Cell name is painted on top by the Room part. */
export function drawPlateBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#d4a96a');
  g.addColorStop(0.5, '#b58a51');
  g.addColorStop(1, '#8c6636');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#5a3d1a';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);
}

/** Wide, soft ground fog: faint overlapping blobs that fade out toward every edge. */
export function makeFogTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 128);
  if (ctx) {
    const rand = seeded(41);
    ctx.clearRect(0, 0, 512, 128);
    for (let i = 0; i < 46; i++) {
      const x = rand() * 512;
      const y = 40 + rand() * 50;
      const r = 28 + rand() * 40;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(190,205,230,0.16)');
      g.addColorStop(1, 'rgba(190,205,230,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  const tex = toTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}
