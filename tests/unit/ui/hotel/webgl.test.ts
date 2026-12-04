import { describe, expect, it } from 'vitest';
import { hasWebGL, showErrorStamp, ERROR_STAMP_CSS } from '../../../../src/ui/hotel/webgl';
import { WEBGL_MISSING } from '../../../../src/auditor/uiCopy';
import { FakeEl } from '../fakeDom';

describe('WebGL probe (handover 20, A3)', () => {
  it('reports no WebGL when the canvas gives no webgl2 context', () => {
    const asked: string[] = [];
    const ok = hasWebGL(() => ({
      getContext: (id: string) => {
        asked.push(id);
        return null;
      },
    }));
    expect(ok).toBe(false);
    expect(asked).toEqual(['webgl2']);
  });

  it('reports no WebGL when creating the canvas or the context throws', () => {
    expect(
      hasWebGL(() => ({
        getContext: () => {
          throw new Error('blocked');
        },
      })),
    ).toBe(false);
    expect(
      hasWebGL(() => {
        throw new Error('no canvas');
      }),
    ).toBe(false);
  });

  it('reports WebGL when a context comes back, and gives the probe context back', () => {
    let lost = 0;
    const context = { getExtension: (name: string) => (name === 'WEBGL_lose_context' ? { loseContext: () => (lost += 1) } : null) };
    expect(hasWebGL(() => ({ getContext: (id: string) => (id === 'webgl2' ? context : null) }))).toBe(true);
    expect(lost).toBe(1);
    // A context without the extension still counts.
    expect(hasWebGL(() => ({ getContext: () => ({}) }))).toBe(true);
  });

  it('shows the plain message in the red-ink stamp style', () => {
    const target = new FakeEl('div');
    showErrorStamp(target as unknown as HTMLElement, WEBGL_MISSING);
    expect(target.textContent).toBe('Cell 13 needs WebGL. Turn on hardware acceleration or try another browser.');
    expect(target.getAttribute('role')).toBe('alert');
    expect((target.style as { cssText?: string }).cssText).toBe(ERROR_STAMP_CSS);
    expect(ERROR_STAMP_CSS).toContain('#8c1c13');
  });
});
