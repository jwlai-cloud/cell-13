// Before the Hotel is built: is there a WebGL 2 context to draw it with? Three.js needs WebGL 2, and
// without it `new THREE.WebGLRenderer` throws and the page stays empty (handover 20, A3). The probe takes
// a canvas factory so tests can pass a stubbed canvas.
export type ProbeCanvas = { getContext(contextId: string): unknown };

type LoseContext = { getExtension?(name: string): { loseContext?(): void } | null };

/** True when the canvas gives a WebGL 2 context. Any error counts as no WebGL. */
export function hasWebGL(createCanvas: () => ProbeCanvas): boolean {
  try {
    const context = createCanvas().getContext('webgl2') as LoseContext | null;
    if (!context) return false;
    // Give the probe context back at once; browsers allow only a few live contexts.
    context.getExtension?.('WEBGL_lose_context')?.loseContext?.();
    return true;
  } catch {
    return false;
  }
}

/** The red-ink stamp style used for a rejected Level and for a missing WebGL. */
export const ERROR_STAMP_CSS = 'color:#8c1c13;font:20px "Caveat", cursive;padding:16px;';

/** Write `text` into `target` as a red-ink stamp that screen readers announce. */
export function showErrorStamp(target: HTMLElement, text: string): void {
  target.textContent = text;
  target.setAttribute('role', 'alert');
  target.style.cssText = ERROR_STAMP_CSS;
}
