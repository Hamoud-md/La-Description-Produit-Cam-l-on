/** Shared section bodies, keyed by the engine's SectionId. */
import type { ReactNode } from 'react';
import type { SectionId } from '../../client';
import type { LayoutProps } from '../core/MorphExperience';
import { FitFinder } from '../essential/FitFinder';
import { VariantPicker } from '../essential/VariantPicker';
import { AnatomyExplorer } from '../performance/AnatomyExplorer';
import { Geometry } from '../performance/Geometry';
import { SizeFinder } from '../performance/SizeFinder';
import { SpecExplorer } from '../performance/SpecExplorer';
import { Accessories, Benefits, Care, Durability, Environment, KeyFigures, Materials, Repair, Reviews } from './FactSections';
import { Glossary } from './Glossary';
import { Transparency } from './Transparency';

export function sectionBody(id: SectionId, props: LayoutProps): ReactNode {
  const { product, config, content, state, now } = props;
  const variant = product.variants.find((v) => v.modelId === state.variantId) ?? product.variants[0];
  switch (id) {
    case 'hero':
      return null;
    case 'variant-picker':
      return <VariantPicker variants={product.variants} selected={state.variantId} onSelect={props.onVariant} />;
    case 'fit-finder':
      return variant ? <FitFinder product={product} variant={variant} size={state.sizes[0] ?? null} onSize={(size) => props.onSizes(size ? [size] : [])} /> : null;
    case 'size-finder':
      return <SizeFinder product={product} onSizes={props.onSizes} />;
    case 'benefits':
      // Three benefits at a glance; the rest one click away (all of them in Expert mode).
      return <Benefits product={product} mode={config.mode} limit={config.mode === 'expert' ? undefined : 3} />;
    case 'key-figures':
      return <KeyFigures product={product} figures={content.keyFigures} />;
    case 'anatomy':
      return product.anatomy[0] ? <AnatomyExplorer view={product.anatomy[0]} /> : null;
    case 'spec-explorer':
      return <SpecExplorer product={product} mode={config.mode} highlight={state.sizes} />;
    case 'materials':
      return <Materials variant={variant} />;
    case 'durability':
      return <Durability product={product} />;
    case 'care':
      return <Care product={product} />;
    case 'geometry': {
      const geometry = product.infographics.find((i) => i.kind === 'geometry');
      return geometry ? <Geometry infographic={geometry} highlight={state.sizes} /> : null;
    }
    case 'accessories':
      return <Accessories product={product} />;
    case 'repair':
      return <Repair product={product} />;
    case 'guided-questions':
      // The guided answers are given by the MORPH Guide; the glossary stays in the details.
      return content.glossary.length > 0 ? <Glossary entries={content.glossary} /> : null;
    case 'reviews':
      return <Reviews product={product} />;
    case 'environment':
      return <Environment product={product} />;
    case 'transparency':
      return <Transparency product={product} config={config} now={now} />;
  }
}
