/**
 * Performance Studio. Hotspots come from data/annotations/anatomy.json and every explanation is a
 * verbatim official excerpt (checked at normalization). Nothing here is drawn or modelled: the
 * stage is the official packshot, the close-ups are the official detail photos (or, when there is
 * none, a close view of the same packshot), and every text is quoted.
 *
 * Controls: the component rail is the accessible control (roving focus, arrow keys, Home/End);
 * the "+" markers on the photo and the previous/next buttons of the lens mirror it for pointer
 * and touch. `lead` puts the product's title block beside the stage (the Performance hero).
 *
 * Progressive discovery: markers appear one after another, the next unexplored one pulses, and a
 * counter tracks what has been explored. The zoom brings the camera onto the chosen component
 * (the official photo, magnified). The MORPH Guide can select a component (useGuideCommand).
 */
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { AnatomyHotspot, AnatomyView } from '../../client';
import { Picture } from '../components/Picture';
import { SourceNote } from '../components/SourceNote';
import { flash, useGuideCommand } from '../core/guideBus';
import { useMorph } from '../core/MorphContext';
import { prefersReducedMotion } from '../core/motion';

const STAGE_SIZES = '(min-width: 1100px) 62vw, 100vw';

/** The official close-up of a component, or a close view of the official packshot around it. */
function CloseUp({
  hotspot,
  stage,
  box,
  sizes,
}: {
  readonly hotspot: AnatomyHotspot;
  readonly stage: AnatomyView['image'];
  readonly box: number;
  readonly sizes: string;
}) {
  return hotspot.detailImage ? (
    <Picture image={hotspot.detailImage} box={box} sizes={sizes} decorative />
  ) : (
    <span className="studio-zoom" style={{ transformOrigin: `${hotspot.x}% ${hotspot.y}%` }}>
      <Picture image={stage} box={1280} sizes={sizes} decorative />
    </span>
  );
}

export function AnatomyExplorer({ view, lead }: { readonly view: AnatomyView; readonly lead?: ReactNode }) {
  const { t } = useMorph();
  const [active, setActive] = useState(0);
  const [visited, setVisited] = useState<ReadonlySet<number>>(() => new Set([0]));
  const [zoomed, setZoomed] = useState(false);
  const rail = useRef<HTMLOListElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const hotspots = view.hotspots;
  const current = hotspots[active];

  // Keep the chosen component in view inside the rail (never scrolls the page itself).
  useEffect(() => {
    if (!moved.current) return;
    const list = rail.current;
    const item = list?.children[active] as HTMLElement | undefined;
    if (!list || !item) return;
    list.scrollTo({
      left: item.offsetLeft - (list.clientWidth - item.clientWidth) / 2,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [active]);

  useGuideCommand((action) => {
    if (action.kind !== 'hotspot') return;
    const index = hotspots.findIndex((h) => h.id === action.hotspotId);
    if (index < 0) return;
    select(index);
    flash(stage.current, 'center');
  });

  if (!current) return null;

  function select(index: number, focus = false) {
    const next = (index + hotspots.length) % hotspots.length;
    moved.current = true;
    setActive(next);
    setVisited((seen) => (seen.has(next) ? seen : new Set([...seen, next])));
    if (focus) rail.current?.querySelectorAll<HTMLButtonElement>('.rail-button')[next]?.focus({ preventScroll: true });
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const keys: Record<string, number> = {
      ArrowDown: 1,
      ArrowRight: 1,
      ArrowUp: -1,
      ArrowLeft: -1,
    };
    if (event.key in keys) {
      event.preventDefault();
      select(active + (keys[event.key] ?? 0), true);
    } else if (event.key === 'Home') {
      event.preventDefault();
      select(0, true);
    } else if (event.key === 'End') {
      event.preventDefault();
      select(hotspots.length - 1, true);
    }
  }

  const spot = {
    '--morph-spot-x': `${current.x}%`,
    '--morph-spot-y': `${current.y}%`,
  } as CSSProperties;
  const pad = (n: number) => String(n).padStart(2, '0');
  const counter = `${pad(active + 1)} / ${pad(hotspots.length)}`;
  // The next component to discover: the first unexplored one after the current one.
  const upcoming = hotspots.map((_, i) => (active + 1 + i) % hotspots.length).find((i) => !visited.has(i));

  return (
    <div className={`studio anatomy ${lead ? 'studio--hero' : ''} ${zoomed ? 'studio--zoomed' : ''}`} data-testid="anatomy" style={spot}>
      {lead ? <div className="studio-lead">{lead}</div> : null}

      <div className="studio-stage" ref={stage}>
        <figure className="studio-canvas" style={lead ? { viewTransitionName: 'morph-hero' } : undefined}>
          <div className="studio-photo">
            <Picture image={view.image} box={1920} sizes={STAGE_SIZES} priority={Boolean(lead)} />
            <span className="studio-light" aria-hidden="true" />
            {hotspots.map((hotspot, index) => (
              <button
                key={hotspot.id}
                type="button"
                className={`hotspot ${index === active ? 'hotspot--active' : ''} ${visited.has(index) ? 'hotspot--visited' : ''} ${index === upcoming ? 'hotspot--next' : ''}`}
                style={{ left: `${hotspot.x}%`, top: `${hotspot.y}%`, '--i': index } as CSSProperties}
                tabIndex={-1}
                aria-hidden="true"
                onClick={() => select(index)}
                data-hotspot={hotspot.id}
              >
                <span className="hotspot-plus" />
              </button>
            ))}
            <span className="studio-tag" aria-hidden="true" style={{ left: `${current.x}%`, top: `${current.y}%` }}>
              {current.label}
            </span>
          </div>
          <button type="button" className="studio-zoom-toggle" aria-pressed={zoomed} onClick={() => setZoomed((z) => !z)} data-testid="studio-zoom">
            <span aria-hidden="true" className="studio-zoom-icon" />
            <span className="visually-hidden">{t.studioZoom}</span>
          </button>
          <figcaption className="studio-hint">
            <span className="visually-hidden">{view.image.alt} </span>
            <span className="studio-hint-text">{t.studioHint}</span>
            <span className="studio-progress" data-testid="studio-progress">
              <span className="studio-progress-bar" aria-hidden="true">
                <span style={{ width: `${(visited.size / hotspots.length) * 100}%` }} />
              </span>
              {t.studioProgress(visited.size, hotspots.length)}
            </span>
          </figcaption>
        </figure>

        <div id="anatomy-panel" className="studio-lens anatomy-panel" aria-live="polite" data-testid="anatomy-panel">
          <figure className="studio-closeup" key={current.id}>
            <span className="studio-lens-glass">
              <CloseUp hotspot={current} stage={view.image} box={480} sizes="(min-width: 760px) 13rem, 7rem" />
            </span>
            <figcaption className="studio-closeup-note">{current.detailImage ? t.closeupOfficial : t.closeupZoom}</figcaption>
          </figure>
          <p className="studio-lens-label">
            <span className="num">{counter}</span> <span className="studio-lens-name">{current.label}</span>
          </p>
          <p className="visually-hidden" lang="fr">
            {current.featureTitle}. {current.excerpt.value}
          </p>
          <div className="anatomy-nav">
            <button type="button" className="lens-step" onClick={() => select(active - 1)} aria-label={t.anatomyPrev}>
              <span aria-hidden="true">←</span>
            </button>
            <button type="button" className="lens-step" onClick={() => select(active + 1)} aria-label={t.anatomyNext}>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </div>

      <h2 className="visually-hidden">{t.anatomySectionTitle}</h2>
      <ol className="studio-rail anatomy-index" ref={rail} aria-label={t.anatomyTitle}>
        {hotspots.map((hotspot, index) => (
          <li key={hotspot.id} className={index === active ? 'is-active' : undefined}>
            <button
              type="button"
              className="rail-button"
              aria-current={index === active ? 'true' : undefined}
              aria-controls="anatomy-panel"
              tabIndex={index === active ? 0 : -1}
              onClick={() => select(index)}
              onKeyDown={onKeyDown}
            >
              <span className="rail-thumb" aria-hidden="true">
                <CloseUp hotspot={hotspot} stage={view.image} box={160} sizes="4rem" />
              </span>
              <span className="rail-text">
                <span className="anatomy-num num" aria-hidden="true">
                  {pad(index + 1)}
                </span>
                <span className="rail-label">{hotspot.label}</span>
              </span>
            </button>
            <p className="rail-excerpt" lang="fr" aria-hidden="true">
              {hotspot.excerpt.value}
            </p>
            {index === active ? <SourceNote sources={[hotspot.excerpt.source, hotspot.placement]} label={hotspot.label} /> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
