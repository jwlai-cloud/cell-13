import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cameraPositionFor } from '../../../../src/ui/hotel/Hotel';
import { CAMERA_ELEVATION_DEG, PALETTE } from '../../../../src/ui/hotel/palette';
import { VignetteGrainShader } from '../../../../src/ui/hotel/vignetteGrain';

describe('Hotel camera and palette', () => {
  it('places the camera about 40 degrees above the target', () => {
    const target = new THREE.Vector3(2, 2, 0);
    const pos = cameraPositionFor(target);
    const d = pos.clone().sub(target);
    const elevation = (Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180) / Math.PI;
    expect(CAMERA_ELEVATION_DEG).toBe(40);
    expect(elevation).toBeCloseTo(40, 6);
  });

  it('is deterministic: same inputs give the same position', () => {
    const t = new THREE.Vector3(1, 1, 1);
    expect(cameraPositionFor(t).equals(cameraPositionFor(t))).toBe(true);
  });

  it('uses the palette from visual-design.md', () => {
    expect(PALETTE.midnightBlue).toBe(0x101923);
    expect(PALETTE.brass).toBe(0xb58a51);
    expect(PALETTE.ghostCyan).toBe(0x68d9cb);
    expect(PALETTE.loopMagenta).toBe(0xe25cac);
  });

  it('defines a vignette and grain shader with a time uniform', () => {
    expect(VignetteGrainShader.uniforms.time.value).toBe(0);
    expect(VignetteGrainShader.fragmentShader).toContain('vignetteStrength');
    expect(VignetteGrainShader.fragmentShader).toContain('grainStrength');
  });
});
