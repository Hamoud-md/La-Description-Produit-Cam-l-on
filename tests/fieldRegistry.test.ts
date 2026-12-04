import { describe, expect, it } from 'vitest';
import { MODEL_FIELDS, SKU_FIELDS, SUPERMODEL_FIELDS, rawSupermodelSchema } from '../src/index';
import { rawDataset } from './helpers';

const datasets = [rawDataset('chaussettes'), rawDataset('velo')];
const supermodelKeys = new Set(datasets.flatMap((raw) => Object.keys(raw)));
const modelKeys = new Set(datasets.flatMap((raw) => raw.models.flatMap((m) => Object.keys(m))));
const skuKeys = new Set(datasets.flatMap((raw) => raw.models.flatMap((m) => m.skus.flatMap((s) => Object.keys(s)))));

describe('field registry — no official field is silently dropped', () => {
  it.each([
    ['supermodel', supermodelKeys, SUPERMODEL_FIELDS],
    ['model', modelKeys, MODEL_FIELDS],
    ['sku', skuKeys, SKU_FIELDS],
  ] as const)('every %s key present in the datasets is classified', (_level, keys, registry) => {
    const unclassified = [...keys].filter((key) => !(key in registry));
    expect(unclassified).toEqual([]);
  });

  it.each([
    ['supermodel', supermodelKeys, SUPERMODEL_FIELDS],
    ['model', modelKeys, MODEL_FIELDS],
    ['sku', skuKeys, SKU_FIELDS],
  ] as const)('the %s registry has no stale entry', (_level, keys, registry) => {
    expect(Object.keys(registry).filter((key) => !keys.has(key))).toEqual([]);
  });

  it('every excluded field has a reason and every mapped field a target', () => {
    for (const registry of [SUPERMODEL_FIELDS, MODEL_FIELDS, SKU_FIELDS]) {
      for (const [key, entry] of Object.entries(registry)) {
        if (entry.status === 'excluded') expect(entry.reason.length, key).toBeGreaterThan(10);
        else expect(entry.target.length, key).toBeGreaterThan(0);
      }
    }
  });

  it('every field read by the raw schema is classified as mapped or commercial (or explicitly checked for redundancy)', () => {
    for (const key of Object.keys(rawSupermodelSchema.shape)) {
      const entry = SUPERMODEL_FIELDS[key];
      expect(entry, key).toBeDefined();
      if (entry?.status === 'excluded') expect(key).toBe('description');
    }
  });

  it('keeps prices out of the mapped presentation fields', () => {
    for (const key of ['price', 'previousPrice', 'discountRate', 'priceEnd']) expect(SKU_FIELDS[key]?.status).toBe('commercial');
  });
});
