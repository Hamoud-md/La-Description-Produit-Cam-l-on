import { describe, expect, it } from 'vitest';
import { loadOfficialProducts } from '../src/index';
import { normalizeOrFail, rawDataset } from './helpers';

describe('loadOfficialProducts (Gate 01: both official JSON files are loaded)', () => {
  const result = loadOfficialProducts();

  it('loads both products without any error', () => {
    expect(result.errors).toEqual([]);
    expect(result.products.map((p) => [p.dataset.id, p.id])).toEqual([
      ['chaussettes', '300219'],
      ['velo', '342976'],
    ]);
  });

  it('bundled imports and on-disk files normalize to the same model', () => {
    expect(result.products[0]).toEqual(normalizeOrFail(rawDataset('chaussettes'), 'chaussettes'));
    expect(result.products[1]).toEqual(normalizeOrFail(rawDataset('velo'), 'velo'));
  });

  it('serializes to plain JSON (no functions, no cycles)', () => {
    expect(() => JSON.parse(JSON.stringify(result.products))).not.toThrow();
  });
});
