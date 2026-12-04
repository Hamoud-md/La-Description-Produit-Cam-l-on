import { describe, expect, it } from 'vitest';
import { EMPTY_ENRICHMENT, normalizeProduct } from '../src/index';
import { deepFreeze, descriptor, enrichment, normalizeOrFail, rawDataset } from './helpers';

const OPTIONAL_ROOT_FIELDS = [
  'freshness',
  'brandLabel',
  'brandLogoUrl',
  'natureLabel',
  'parentProductNatureLabel',
  'productNatureGroupLevel1',
  'productNatureGroupLevel2',
  'catchline',
  'designedFor',
  'description',
  'labTests',
  'guarantee',
  'maintenanceAdv',
  'storageAdv',
  'usageRestriction',
  'notice',
  'communicationWeight',
  'productBenefits',
  'functionalities',
  'structurationValues',
  'careSymbols',
  'careInstructions',
  'genderSuitabilities',
  'sports',
  'reviews',
  'climateImpactKgCO2e',
];

describe('missing optional data produces explicit fallbacks', () => {
  it.each(['chaussettes', 'velo'] as const)('%s normalizes with every optional root field removed', (id) => {
    const raw = rawDataset(id);
    for (const key of OPTIONAL_ROOT_FIELDS) delete raw[key];
    const product = normalizeOrFail(raw, id, false);
    expect(product.narrative).toEqual({ catchline: null, designedFor: null });
    expect(product.identity.brand).toBeNull();
    expect(product.identity.natureGroups).toEqual([]);
    expect(product.features).toEqual([]);
    expect(product.benefits).toEqual([]);
    expect(product.attributes).toEqual([]);
    expect(product.trust).toEqual({ labTests: null, guarantee: null, usageRestriction: null, manual: null });
    expect(product.reviews).toBeNull();
    expect(product.environment).toBeNull();
    expect(product.dataset.capturedAt).toBeNull();
    expect(product.commercial.captureLabel).toBe('Prix relevé à une date inconnue — donnée historique, non contractuelle et non mise à jour.');
    expect(product.variants.length).toBeGreaterThan(0);
  });

  it('keeps an unparseable composition verbatim and reports it', () => {
    const raw = rawDataset('velo');
    raw.models[0]!.composition = 'Aluminium et carbone';
    const product = normalizeOrFail(raw, 'velo');
    expect(product.variants[0]?.composition).toMatchObject({ raw: 'Aluminium et carbone', parts: null });
    expect(product.issues.some((i) => i.kind === 'unparsed-value')).toBe(true);
  });

  it('reports a composition that does not total 100 %', () => {
    const raw = rawDataset('velo');
    raw.models[0]!.composition = 'Cadre: 90.0% Aluminium';
    expect(normalizeOrFail(raw, 'velo').issues.some((i) => i.id.startsWith('inconsistent-total:composition'))).toBe(true);
  });

  it('treats any non-ACTIVE state as undocumented, whatever its name', () => {
    const raw = rawDataset('velo');
    raw.models[0]!.skus[2]!.state = 'ARCHIVED';
    const product = normalizeOrFail(raw, 'velo');
    const variant = product.variants[0]!;
    expect(variant.recordIntegrity).toBe('undocumented-state');
    expect(variant.selectable).toBe(false);
    expect(variant.sizes[2]?.notices.map((n) => n.code)).toContain('UNDOCUMENTED_RECORD_STATE');
  });

  it('ignores a curated note whose quote no longer matches the official text', () => {
    const raw = rawDataset('chaussettes');
    raw.catchline = 'Texte modifié';
    const product = normalizeOrFail(raw, 'chaussettes');
    expect(product.issues.map((i) => i.id)).toContain('curated-note-rejected:brand-mention-mismatch');
    expect(product.issues.map((i) => i.id)).not.toContain('curated-note:brand-mention-mismatch');
  });

  it('works without any enrichment (official data only)', () => {
    const result = normalizeProduct(rawDataset('velo'), descriptor('velo'), EMPTY_ENRICHMENT);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.infographics).toEqual([]);
      expect(result.value.variants[0]?.images.every((i) => i.altOrigin === 'generated' && i.intrinsicSize === null)).toBe(true);
      expect(result.value.facts.bodyRangeClaims.every((c) => c.source.kind === 'official')).toBe(true);
      expect(result.value.issues.find((i) => i.id === 'conflict:body-height-ranges')).toBeUndefined();
      expect(result.value.trust.manual?.sizeBytes).toBeNull();
    }
  });
});

describe('determinism and purity', () => {
  it.each(['chaussettes', 'velo'] as const)('%s: same input gives a deep-equal model', (id) => {
    expect(normalizeOrFail(rawDataset(id), id)).toEqual(normalizeOrFail(rawDataset(id), id));
  });

  it.each(['chaussettes', 'velo'] as const)('%s: never mutates the raw input', (id) => {
    const frozen = deepFreeze(rawDataset(id));
    const before = JSON.stringify(frozen);
    expect(normalizeProduct(frozen, descriptor(id), enrichment).ok).toBe(true);
    expect(JSON.stringify(frozen)).toBe(before);
  });

  it('every official source path in the model resolves in the raw dataset', async () => {
    const { resolveJsonPath } = await import('../src/index');
    for (const id of ['chaussettes', 'velo'] as const) {
      const raw = rawDataset(id);
      const paths = new Set<string>();
      JSON.stringify(normalizeOrFail(raw, id), (_key, value: unknown) => {
        if (value && typeof value === 'object' && (value as { kind?: string }).kind === 'official') paths.add((value as { path: string }).path);
        return value;
      });
      expect(paths.size).toBeGreaterThan(50);
      for (const path of paths) expect(resolveJsonPath(raw, path).found, `${id} ${path}`).toBe(true);
    }
  });

  it('every line-level source quotes an existing line verbatim', () => {
    const raw = rawDataset('velo');
    const product = normalizeOrFail(raw, 'velo');
    const functionalities = raw.functionalities as { functionalityValue: string }[];
    for (const table of product.sizeKeyedTables) {
      for (const row of table.rows) {
        if (row.source.kind !== 'official' || !row.source.line) throw new Error('missing line provenance');
        const index = Number(/functionalities\[(\d+)\]/.exec(row.source.path)?.[1]);
        expect(functionalities[index]?.functionalityValue).toContain(row.source.line);
      }
    }
  });
});
