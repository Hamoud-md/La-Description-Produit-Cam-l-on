/**
 * Official product image with an optimized CDN request first and the untouched official URL as
 * fallback (decision 4): the resize parameters are undocumented, so they are never trusted alone.
 */
import { useState } from 'react';
import { imageSources, type ProductImage } from '../../client';
import { useMorph } from '../core/MorphContext';

type Stage = 'optimized' | 'original' | 'failed';

interface PictureProps {
  readonly image: ProductImage;
  /** Largest box needed for `src` (CSS pixels × density is handled by srcset). */
  readonly box?: number;
  readonly sizes: string;
  readonly className?: string;
  readonly alt?: string;
  readonly priority?: boolean;
  /** Decorative images get an empty alt. */
  readonly decorative?: boolean;
}

export function Picture({ image, box = 960, sizes, className, alt, priority = false, decorative = false }: PictureProps) {
  return <PictureInner key={image.url} image={image} box={box} sizes={sizes} className={className} alt={alt} priority={priority} decorative={decorative} />;
}

function PictureInner({ image, box, sizes, className, alt, priority, decorative }: Required<Omit<PictureProps, 'className' | 'alt'>> & Pick<PictureProps, 'className' | 'alt'>) {
  const { t } = useMorph();
  const sources = imageSources(image, { box });
  const [stage, setStage] = useState<Stage>(sources.optimized ? 'optimized' : 'original');
  const text = decorative ? '' : (alt ?? image.alt);
  if (stage === 'failed') {
    return (
      <div className={`picture picture--failed ${className ?? ''}`} role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : text} data-stage="failed">
        <span aria-hidden="true">{t.imageUnavailable}</span>
      </div>
    );
  }
  const optimized = stage === 'optimized';
  return (
    <img
      // A new element per stage: reusing the one whose srcset request failed can leave Chromium
      // reporting the fallback as complete but undrawn (naturalWidth 0).
      key={stage}
      className={`picture ${className ?? ''}`}
      src={optimized ? sources.src : sources.fallbackSrc}
      srcSet={optimized && sources.srcSet ? sources.srcSet : undefined}
      sizes={optimized && sources.srcSet ? sizes : undefined}
      alt={text}
      width={image.intrinsicSize?.width}
      height={image.intrinsicSize?.height}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      data-stage={stage}
      onError={() => setStage(optimized ? 'original' : 'failed')}
    />
  );
}
