/**
 * Performance experience — "cinematic-scroll". Explore: the first screen is the Performance
 * Studio (title block beside the official packshot with its components, a rail of close-ups).
 * Then the official riding photo as an interlude, the key figures and the size finder. Understand:
 * everything else is one click away in the "Détails techniques" drawer. Without verified anatomy
 * the hero falls back to the photo alone.
 */
import type { MouseEvent } from 'react';
import type { SectionId } from '../../client';
import { Brief } from '../components/Brief';
import { UnderstandBand } from '../components/DetailsDrawer';
import { Picture } from '../components/Picture';
import { Section } from '../components/Section';
import { sectionBody } from '../components/renderSection';
import { sectionTitle } from '../components/sectionTitles';
import { capitalize, tidy } from '../core/format';
import { MAIN_SECTIONS, type LayoutProps } from '../core/MorphExperience';
import { useMorph } from '../core/MorphContext';
import { prefersReducedMotion } from '../core/motion';
import { AnatomyExplorer } from './AnatomyExplorer';

/** Scrolls to a chapter, opens it if folded, and moves focus to its first control. */
function jumpTo(id: SectionId) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    document.querySelector<HTMLButtonElement>(`[data-section="${id}"] .section-toggle[aria-expanded="false"]`)?.click();
    document.getElementById(`section-${id}`)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`#section-${id}-body :is(input, button, summary)`)?.focus({ preventScroll: true }));
  };
}

export function PerformanceLayout(props: LayoutProps) {
  const { t } = useMorph();
  const { product, config, content, drawerSections, openDetails } = props;
  const sections = config.layout.sections;
  const has = (id: SectionId) => sections.some((s) => s.id === id);
  const studio = has('anatomy') ? product.anatomy[0] : undefined;
  const images = product.variants.flatMap((v) => v.images);
  const lifestyle = images.find((i) => i.role === 'lifestyle');
  const fallbackImage = lifestyle ?? images.find((i) => i.role === 'packshot-profile') ?? images[0];
  const chapters = sections.filter((s) => MAIN_SECTIONS.performance.has(s.id) && s.id !== 'hero' && !(studio && s.id === 'anatomy'));
  const intro = content.summary.filter((s) => !s.sources.some((src) => src.kind === 'official' && src.path.startsWith('$.productBenefits')));
  const subLines = config.mode === 'simplified' ? [] : (product.narrative.catchline?.lines.slice(1) ?? []);
  const eyebrow = [product.identity.nature?.value, product.identity.brand?.value].filter(Boolean).join(' · ');
  // Two weights for one title: the text is the official title, unchanged.
  const title = product.identity.title.value;
  const cut = title.indexOf(', ');

  const copy = (
    <div className="perf-hero-copy">
      <p className="eyebrow">
        <span>{t.experiencePerformance}</span>
        {eyebrow ? <span lang="fr"> · {capitalize(eyebrow.toLowerCase())}</span> : null}
      </p>
      <h1 className="perf-title" id="morph-title" tabIndex={-1} lang="fr" style={{ viewTransitionName: 'morph-title' }}>
        {cut > 0 ? (
          <>
            <span className="perf-title-strong">{title.slice(0, cut + 1)}</span> <span className="perf-title-light">{title.slice(cut + 2)}</span>
          </>
        ) : (
          title
        )}
      </h1>
      <p className="perf-headline" lang="fr">
        {content.headline.text}
      </p>
      {has('size-finder') || drawerSections.some((s) => s.id === 'spec-explorer') ? (
        <p className="perf-actions">
          {has('size-finder') ? (
            <a className="button button--gold" href="#section-size-finder" onClick={jumpTo('size-finder')}>
              {t.findMySize}
            </a>
          ) : null}
          {drawerSections.some((s) => s.id === 'spec-explorer') ? (
            <button type="button" className="perf-link" onClick={() => openDetails('spec-explorer')}>
              {t.seeSpecs} <span aria-hidden="true">→</span>
            </button>
          ) : null}
        </p>
      ) : null}
    </div>
  );

  return (
    <article className="perf" data-template={config.layout.template}>
      {studio ? (
        <section className="perf-hero perf-hero--studio section section--anatomy" data-section="anatomy" data-disclosure="always" aria-labelledby="morph-title">
          <AnatomyExplorer view={studio} lead={copy} />
        </section>
      ) : (
        <header className="perf-hero perf-hero--plain">
          {fallbackImage ? (
            <div className="perf-hero-media" style={{ viewTransitionName: 'morph-hero' }}>
              <Picture image={fallbackImage} box={1920} sizes="100vw" priority />
            </div>
          ) : null}
          {copy}
        </header>
      )}

      {studio && lifestyle ? (
        <figure className="perf-interlude">
          <div className="perf-interlude-media">
            <Picture image={lifestyle} box={1920} sizes="100vw" />
          </div>
          {subLines.length > 0 ? (
            <figcaption className="perf-interlude-copy" lang="fr">
              {subLines.map((line) => (
                <span key={line}>{tidy(line)}</span>
              ))}
            </figcaption>
          ) : null}
        </figure>
      ) : null}

      <Brief statements={intro} mode={config.mode} className="perf-intro" />

      <div className="perf-chapters">
        {chapters.map((section) => (
          <Section key={section.id} id={section.id} title={sectionTitle(section.id, t)} emphasis={section.emphasis} disclosure={section.disclosure} className="chapter">
            {sectionBody(section.id, props)}
          </Section>
        ))}
      </div>

      <UnderstandBand sections={drawerSections} onOpen={openDetails} />
    </article>
  );
}
