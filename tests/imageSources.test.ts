import { describe, expect, it } from 'vitest';
import { imageSources, isOptimizable, optimizedUrl } from '../src/index';

const ORIGINAL = 'https://contents.mediadecathlon.com/p2833332/k$59cd136a58efffe050be170c2b7f0cf5/picture.jpg';

describe('image sources (decision 4)', () => {
  it('only optimizes plain https URLs of the Decathlon CDN', () => {
    expect(isOptimizable(ORIGINAL)).toBe(true);
    expect(isOptimizable('http://contents.mediadecathlon.com/p1/k$1/picture.jpg')).toBe(false);
    expect(isOptimizable('https://cdn.decathlon-share.com/manual.pdf')).toBe(false);
    expect(isOptimizable(`${ORIGINAL}?f=10x10`)).toBe(false);
    expect(isOptimizable('not a url')).toBe(false);
  });

  it('always keeps the untouched official URL as fallback', () => {
    const sources = imageSources({ url: ORIGINAL, intrinsicSize: { width: 8000, height: 8000 } });
    expect(sources.optimized).toBe(true);
    expect(sources.fallbackSrc).toBe(ORIGINAL);
    expect(sources.src).toBe(`${ORIGINAL}?format=auto&quality=70&f=960x960`);
    expect(sources.srcSet.split(', ')).toHaveLength(5);
    expect(sources.srcSet).toContain(`${ORIGINAL}?format=auto&quality=70&f=320x320 320w`);
  });

  it('never requests an upscale beyond the measured size', () => {
    const sources = imageSources({ url: ORIGINAL, intrinsicSize: { width: 800, height: 800 } }, { box: 1280 });
    expect(sources.src).toContain('f=800x800');
    expect(sources.srcSet).not.toContain('960w');
  });

  it('reports the real rendered width of portrait images', () => {
    const sources = imageSources({ url: ORIGINAL, intrinsicSize: { width: 1000, height: 2000 } }, { widths: [640] });
    expect(sources.srcSet).toBe(`${ORIGINAL}?format=auto&quality=70&f=640x640 320w`);
  });

  it('falls back to the original only, for non-optimizable URLs', () => {
    const url = 'https://example.org/image.jpg';
    expect(imageSources({ url, intrinsicSize: null })).toEqual({ src: url, fallbackSrc: url, srcSet: '', optimized: false });
  });

  it('rejects invalid parameters', () => {
    expect(() => optimizedUrl(ORIGINAL, 0)).toThrow(RangeError);
    expect(() => optimizedUrl(ORIGINAL, 100, 101)).toThrow(RangeError);
  });
});
