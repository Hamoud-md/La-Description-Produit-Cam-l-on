import { describe, expect, it } from 'vitest';
import { normalizeProduct, validateRawSupermodel } from '../src/index';
import { descriptor, rawDataset } from './helpers';

describe('raw schema validation', () => {
  it.each(['chaussettes', 'velo'] as const)('accepts the official %s dataset', (id) => {
    const result = validateRawSupermodel(id, rawDataset(id));
    expect(result.ok).toBe(true);
  });

  it.each([null, undefined, 42, 'text', [], {}])('returns errors (never throws) for %j', (input) => {
    const result = validateRawSupermodel('test', input);
    expect(result.ok).toBe(false);
  });

  it('reports the JSONPath of a missing required field', () => {
    const raw = rawDataset('velo');
    delete raw.webLabel;
    const result = validateRawSupermodel('velo', raw);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors).toContainEqual(expect.objectContaining({ origin: 'velo', path: '$.webLabel' }));
  });

  it('rejects a supermodel without models and a model without SKUs', () => {
    const noModels = rawDataset('velo');
    noModels.models = [];
    const noSkus = rawDataset('velo');
    noSkus.models[0]!.skus = [];
    const a = validateRawSupermodel('velo', noModels);
    const b = validateRawSupermodel('velo', noSkus);
    expect(a.ok || b.ok).toBe(false);
    if (!a.ok) expect(a.errors[0]?.path).toBe('$.models');
    if (!b.ok) expect(b.errors[0]?.path).toBe('$.models[0].skus');
  });

  it('reports wrongly typed nested values with their exact path', () => {
    const raw = rawDataset('chaussettes');
    raw.models[1]!.skus[2]!.weight = { value: '0.138', unitText: 'kg' };
    raw.models[0]!.skus[0]!.sizeValueSortOrder = 'first';
    const result = validateRawSupermodel('chaussettes', raw);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const paths = result.errors.map((error) => error.path);
      expect(paths).toContain('$.models[1].skus[2].weight.value');
      expect(paths).toContain('$.models[0].skus[0].sizeValueSortOrder');
    }
  });

  it('rejects a malformed image URL', () => {
    const raw = rawDataset('velo');
    const product = (raw.models[0]!.medias as { images: { product: { url: string }[] } }).images.product;
    product[0]!.url = 'not a url';
    const result = validateRawSupermodel('velo', raw);
    expect(result.ok).toBe(false);
  });

  it('tolerates unknown extra fields (they are classified by the field registry instead)', () => {
    const raw = rawDataset('velo');
    raw.someFutureField = { nested: true };
    expect(validateRawSupermodel('velo', raw).ok).toBe(true);
  });

  it('propagates validation errors through normalizeProduct without throwing', () => {
    const result = normalizeProduct({ supermodelId: 'x' }, descriptor('velo'));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.length).toBeGreaterThan(0);
  });
});
