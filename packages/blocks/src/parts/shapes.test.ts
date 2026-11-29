import { describe, expect, it } from 'vitest';
import { sectorPath, shapePart } from './shapes';

describe('shapePart', () => {
  it('sectorPath 未传 from 时保持从正上方顺时针', () => {
    const d = sectorPath(100, 100, 50, 90);
    expect(d).toContain('L100,50 A50,50 0 0 1');
  });

  it('sectorPath 传 from=0 时从正右方起逆时针', () => {
    const d = sectorPath(100, 100, 50, 90, 0);
    expect(d).toContain('L150,100 A50,50 0 0 0 100,50 Z');
  });

  it('sector 接受 from 属性并正确计算 bbox', () => {
    expect(shapePart.props).toContain('from');
    const b = shapePart.bbox({ shape: 'sector', radius: 140, angle: 60, from: 0, at: [260, 220] });
    expect(b.x).toBe(260 - 140 - 3);
    expect(b.y).toBe(220 - 140 - 3);
    expect(b.w).toBe(286);
    expect(b.h).toBe(286);
  });
});
