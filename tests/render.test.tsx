/**
 * Server-side render of the React experience: the same UI renders the official products and a
 * synthetic product it has never seen, with structurally different markup.
 */
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createContextValue, MorphProvider } from '../src/app/core/MorphContext';
import { MorphExperience } from '../src/app/core/MorphExperience';
import { normalizeProduct, type ContentMode, type ProductModel } from '../src/index';
import synthetic from './fixtures/synthetic-product.json';
import { normalizeOrFail, rawDataset } from './helpers';

const host = createContextValue({ locale: 'fr', embedded: false, productHref: (slug) => `/produit/${slug}`, onNavigateProduct: () => undefined, onModeChange: () => undefined });
const NOW = new Date('2026-12-03T12:00:00Z');

function render(product: ProductModel, mode: ContentMode = 'beginner'): string {
  return renderToString(
    <MorphProvider value={host}>
      <MorphExperience product={product} mode={mode} now={NOW} />
    </MorphProvider>,
  );
}

const sections = (html: string): string[] => [...html.matchAll(/data-section="([^"]+)"/g)].map((m) => m[1] ?? '');

describe('React experience (SSR)', () => {
  const socks = normalizeOrFail(rawDataset('chaussettes'), 'chaussettes');
  const bike = normalizeOrFail(rawDataset('velo'), 'velo');

  it('renders two structurally different templates', () => {
    const essential = render(socks);
    const performance = render(bike);
    expect(essential).toContain('data-template="editorial-split"');
    expect(performance).toContain('data-template="cinematic-scroll"');
    expect(sections(essential)[0]).toBe('variant-picker');
    // The Performance Studio is the hero: anatomy first, then the chapters.
    expect(sections(performance).slice(0, 2)).toEqual(['anatomy', 'key-figures']);
  });

  it('never renders a price by default', () => {
    for (const html of [render(socks), render(bike, 'expert')]) {
      expect(html).not.toContain('€');
      expect(html).not.toContain('1149');
    }
  });

  it('renders a synthetic product with only the sections its data supports', () => {
    const result = normalizeProduct(synthetic, { id: 'synthetic', file: '-', sha256: '-', upstreamRepository: '-', upstreamCommit: '-' });
    if (!result.ok) throw new Error('fixture invalid');
    const html = render(result.value);
    expect(html).toContain('data-experience="essential"');
    expect(html).toContain('Produit synthétique de test');
    expect(sections(html)).toContain('variant-picker');
    expect(sections(html)).not.toContain('fit-finder');
    expect(sections(html)).not.toContain('anatomy');
    expect(html).toContain('disabled=""');
  });
});
