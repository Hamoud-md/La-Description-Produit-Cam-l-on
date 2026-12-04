import { describe, expect, it } from 'vitest';
import { detectCapabilities, normalizeProduct } from '../src/index';
import { descriptor, enrichment, normalizeOrFail, rawDataset } from './helpers';

const socks = detectCapabilities(normalizeOrFail(rawDataset('chaussettes'), 'chaussettes'));
const bike = detectCapabilities(normalizeOrFail(rawDataset('velo'), 'velo'));

describe('data-layer capabilities of the official products', () => {
  it('describes the socks as a simple apparel product', () => {
    expect(socks).toMatchObject({
      family: 'apparel',
      variants: { total: 4, selectable: 2, withNotices: 2 },
      sizing: { optionCount: 3, lookup: 'covered-label', hasBodyRangeGuide: false, uncoveredSizeCount: 0 },
      content: { featureCount: 1, benefitCount: 3, attributeGroupCount: 11, sizeKeyedTableCount: 0 },
      media: { uniqueImageCount: 28, hasProfileImage: false, verifiedInfographics: [] },
      documentation: { hasManual: false, hasUsageRestriction: false, hasLabTests: true },
      audience: { practiceLevels: ['débutant', 'tous niveaux'] },
      hasClimateImpact: true,
      dataQuality: { conflicts: 0 },
    });
    expect(socks.materials.distinctMaterials).toEqual(['Coton', 'Élasthanne', 'Polyamide', 'Polyester']);
  });

  it('describes the bike as rich technical equipment', () => {
    expect(bike).toMatchObject({
      family: 'equipment',
      variants: { total: 1, selectable: 1 },
      sizing: { optionCount: 6, lookup: 'body-height', hasBodyRangeGuide: true, uncoveredSizeCount: 1 },
      content: { featureCount: 14, featureLineCount: 95, benefitCount: 5, sizeKeyedTableCount: 6 },
      media: { uniqueImageCount: 12, annotatedImageCount: 12, detailImageCount: 6, hasProfileImage: true, verifiedInfographics: ['size-chart', 'geometry'] },
      documentation: { hasManual: true, hasUsageRestriction: true, hasStorageAdvice: true },
      audience: { practiceLevels: ['confirmé'] },
      hasClimateImpact: false,
      dataQuality: { conflicts: 2 },
    });
  });
});

describe('capabilities never depend on a product name or id (Gate 02 prerequisite)', () => {
  it.each(['chaussettes', 'velo'] as const)('renaming %s does not change its capabilities', (id) => {
    const raw = rawDataset(id);
    raw.webLabel = 'Produit anonyme';
    raw.supermodelId = '000000';
    raw.models.forEach((model, index) => {
      model.webLabel = `Modèle ${index}`;
    });
    const renamed = normalizeProduct(raw, { ...descriptor(id), id: 'anonyme' }, enrichment);
    expect(renamed.ok).toBe(true);
    const original = id === 'chaussettes' ? socks : bike;
    if (renamed.ok) {
      const caps = detectCapabilities(renamed.value);
      // Only the curated notes are keyed by supermodelId; they are data-quality notes, not capabilities.
      expect({ ...caps, dataQuality: undefined }).toEqual({ ...original, dataQuality: undefined });
    }
  });

  it('follows the data when technical content is removed', () => {
    const raw = rawDataset('velo');
    delete raw.functionalities;
    const caps = detectCapabilities(normalizeOrFail(raw, 'velo'));
    expect(caps.content.featureCount).toBe(0);
    expect(caps.content.sizeKeyedTableCount).toBe(0);
    expect(caps.sizing.lookup).toBe('none');
    expect(caps.sizing.hasBodyRangeGuide).toBe(false);
  });

  it('follows the data when the socks gain a nominal state everywhere', () => {
    const raw = rawDataset('chaussettes');
    raw.models.forEach((model) => {
      model.isModelAvailable = true;
      model.skus.forEach((sku) => {
        sku.state = 'ACTIVE';
        sku.availability = true;
        sku.isSkuAvailable = true;
        delete sku.outOfStock;
      });
    });
    expect(detectCapabilities(normalizeOrFail(raw, 'chaussettes')).variants.selectable).toBe(4);
  });

  it('reports an unknown family for an unknown parent nature', () => {
    const raw = rawDataset('velo');
    raw.parentProductNatureLabel = 'AUTRE';
    expect(detectCapabilities(normalizeOrFail(raw, 'velo')).family).toBe('unknown');
  });
});
