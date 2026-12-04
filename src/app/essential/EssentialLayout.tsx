/**
 * Essential experience — "editorial-split": a sticky gallery beside a decision column. Ten-second
 * discovery: image, title, colours, size and three benefits are on the first screen; the shoe-size
 * guide is one tap away, and everything else (care, materials, reviews…) is in the "Détails
 * techniques" drawer, reached from the "Comprendre" band.
 */
import { Brief } from '../components/Brief';
import { UnderstandBand } from '../components/DetailsDrawer';
import { Section } from '../components/Section';
import { sectionBody } from '../components/renderSection';
import { sectionTitle } from '../components/sectionTitles';
import { capitalize } from '../core/format';
import { MAIN_SECTIONS, type LayoutProps } from '../core/MorphExperience';
import { useMorph } from '../core/MorphContext';
import { Gallery } from './Gallery';

export function EssentialLayout(props: LayoutProps) {
  const { t } = useMorph();
  const { product, config, content, state, drawerSections, openDetails } = props;
  const variant = product.variants.find((v) => v.modelId === state.variantId) ?? product.variants[0];
  // The decision column: what a reader needs to choose (the rest is in the details drawer).
  const column = config.layout.sections.filter((s) => s.id !== 'hero' && MAIN_SECTIONS.essential.has(s.id));
  const intro = content.summary.filter((s) => !s.sources.some((src) => src.kind === 'official' && src.path.startsWith('$.productBenefits')));
  const eyebrow = [product.identity.nature?.value, product.identity.brand?.value].filter(Boolean).join(' · ');

  return (
    <article className="ess" data-template={config.layout.template}>
      <div className="ess-stage">
        <div className="ess-gallery">{variant ? <Gallery variant={variant} /> : null}</div>
        <div className="ess-panel">
          <header className="ess-head">
            <p className="eyebrow">
              <span>{t.experienceEssential}</span>
              {eyebrow ? <span lang="fr"> · {capitalize(eyebrow.toLowerCase())}</span> : null}
            </p>
            <h1 className="ess-title" id="morph-title" tabIndex={-1} lang="fr" style={{ viewTransitionName: 'morph-title' }}>
              {product.identity.title.value}
            </h1>
            <p className="ess-headline" lang="fr">
              {content.headline.text}
            </p>
            <Brief statements={intro} mode={config.mode} className="ess-intro" />
          </header>
          {column.map((section) => (
            <Section key={section.id} id={section.id} title={sectionTitle(section.id, t)} emphasis={section.emphasis} disclosure={section.disclosure} className="ess-block">
              {sectionBody(section.id, props)}
            </Section>
          ))}
        </div>
      </div>
      <UnderstandBand sections={drawerSections} onOpen={openDetails} />
    </article>
  );
}
