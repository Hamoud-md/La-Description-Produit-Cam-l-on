import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import type { Variant } from '../../client';
import { Picture } from '../components/Picture';
import { useMorph } from '../core/MorphContext';

/**
 * Editorial gallery: one large image and a thumbnail rail (arrow keys move between thumbnails).
 * The photo can be examined up close: with a mouse, the magnifier follows the pointer; on touch or
 * keyboard, the zoom button magnifies it (then the pointer or a drag moves around). It is always
 * the official photo, simply enlarged.
 */
export function Gallery({ variant }: { readonly variant: Variant }) {
  return <GalleryInner key={variant.modelId} variant={variant} />;
}

function GalleryInner({ variant }: { readonly variant: Variant }) {
  const { t } = useMorph();
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [focus, setFocus] = useState({ x: 50, y: 50 });
  const images = variant.images;
  const current = images[index];
  if (!current) return <div className="gallery gallery--empty" />;

  function follow(event: PointerEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setFocus({ x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 });
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + images.length) % images.length;
    setIndex(next);
    const rail = event.currentTarget.parentElement?.parentElement;
    rail?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
  }

  return (
    <div className="gallery" data-testid="gallery">
      <figure
        className={`gallery-main ${zoom ? 'is-zoomed' : ''}`}
        style={{ viewTransitionName: 'morph-hero', '--zoom-x': `${focus.x}%`, '--zoom-y': `${focus.y}%` } as CSSProperties}
        onPointerMove={follow}
        onPointerEnter={(event) => event.pointerType === 'mouse' && setZoom(true)}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setZoom(false)}
      >
        <Picture image={current} box={1280} sizes="(min-width: 960px) 55vw, 100vw" priority={index === 0} />
        <button type="button" className="gallery-zoom" aria-pressed={zoom} onClick={() => setZoom((z) => !z)} data-testid="gallery-zoom">
          <span aria-hidden="true" className="gallery-zoom-icon" />
          <span className="visually-hidden">{t.galleryZoom}</span>
        </button>
        <figcaption className="gallery-count" aria-live="polite">
          {t.imageOf(index + 1, images.length)}
        </figcaption>
      </figure>
      <ul className="gallery-rail">
        {images.map((image, i) => (
          <li key={image.resourceId}>
            <button
              type="button"
              className="gallery-thumb"
              aria-pressed={i === index}
              aria-label={t.imageOf(i + 1, images.length)}
              tabIndex={i === index ? 0 : -1}
              onClick={() => {
                setIndex(i);
                setZoom(false);
              }}
              onKeyDown={onKeyDown}
            >
              <Picture image={image} box={320} sizes="80px" decorative />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
