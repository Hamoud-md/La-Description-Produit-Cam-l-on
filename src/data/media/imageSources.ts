/**
 * Optimized image sources for official Decathlon media (decision 4).
 *
 * The CDN honours `?format=auto&quality=Q&f=WxH` (verified by tools/audit/check-media.mjs),
 * but this behaviour is NOT documented. Consumers must therefore always keep `fallbackSrc`
 * (the untouched official URL) and switch to it when the optimized request fails.
 */
import type { ProductImage } from '../model/product';

export const OPTIMIZABLE_HOST = 'contents.mediadecathlon.com';
export const DEFAULT_WIDTHS: readonly number[] = [320, 640, 960, 1280, 1920];
export const DEFAULT_QUALITY = 70;

export interface ImageSources {
  /** Preferred source (optimized when possible). */
  readonly src: string;
  /** Official URL, unchanged. Always valid as a fallback. */
  readonly fallbackSrc: string;
  /** `srcset` candidates; empty when the URL is not optimizable. */
  readonly srcSet: string;
  readonly optimized: boolean;
}

/** https, exact CDN host, a path, and no query string or fragment (environment-agnostic check). */
const OPTIMIZABLE_URL = new RegExp(`^https://${OPTIMIZABLE_HOST.replace(/\./g, '\\.')}/[^?#\\s]+$`);

export function isOptimizable(url: string): boolean {
  return OPTIMIZABLE_URL.test(url);
}

/** Optimized URL bounded to a `box`×`box` square; the CDN keeps the aspect ratio. */
export function optimizedUrl(url: string, box: number, quality = DEFAULT_QUALITY): string {
  if (!Number.isInteger(box) || box <= 0) throw new RangeError(`invalid box size: ${box}`);
  if (!Number.isInteger(quality) || quality < 1 || quality > 100) throw new RangeError(`invalid quality: ${quality}`);
  return `${url}?format=auto&quality=${quality}&f=${box}x${box}`;
}

export interface ImageSourceOptions {
  /** Box size of the preferred `src`. */
  readonly box?: number;
  readonly widths?: readonly number[];
  readonly quality?: number;
}

export function imageSources(
  image: Pick<ProductImage, 'url' | 'intrinsicSize'>,
  options: ImageSourceOptions = {},
): ImageSources {
  const { box = 960, widths = DEFAULT_WIDTHS, quality = DEFAULT_QUALITY } = options;
  if (!isOptimizable(image.url)) {
    return { src: image.url, fallbackSrc: image.url, srcSet: '', optimized: false };
  }
  const size = image.intrinsicSize;
  const longest = size ? Math.max(size.width, size.height) : Number.POSITIVE_INFINITY;
  // Never ask for an upscale; a portrait image rendered in a box is narrower than the box.
  const candidates = [...new Set(widths.filter((w) => w <= longest))].sort((a, b) => a - b);
  const widthFor = (w: number): number => (size && size.height > size.width ? Math.round((w * size.width) / size.height) : w);
  const srcSet = candidates.map((w) => `${optimizedUrl(image.url, w, quality)} ${widthFor(w)}w`).join(', ');
  const preferredBox = Math.min(box, longest);
  return {
    src: optimizedUrl(image.url, Number.isFinite(preferredBox) ? preferredBox : box, quality),
    fallbackSrc: image.url,
    srcSet,
    optimized: true,
  };
}
