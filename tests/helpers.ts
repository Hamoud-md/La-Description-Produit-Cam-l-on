/** Test helpers: read the official files from disk, independently of the bundled imports. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { datasetDescriptors, loadEnrichment, normalizeProduct, type DatasetDescriptor, type ProductModel } from '../src/index';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function readRepoFile(relativePath: string): Buffer {
  return readFileSync(path.join(repoRoot, relativePath));
}

export function readRepoJson<T = unknown>(relativePath: string): T {
  return JSON.parse(readRepoFile(relativePath).toString('utf8')) as T;
}

export type RawJson = Record<string, unknown> & { models: Array<Record<string, unknown> & { skus: Array<Record<string, unknown>> }> };

export function rawDataset(id: 'chaussettes' | 'velo'): RawJson {
  return readRepoJson<RawJson>(`data/${id}.json`);
}

export function descriptor(id: string): DatasetDescriptor {
  const found = datasetDescriptors().find((entry) => entry.id === id);
  if (!found) throw new Error(`unknown dataset ${id}`);
  return found;
}

export const enrichment = loadEnrichment().enrichment;

/** Normalizes a (possibly mutated) raw dataset and fails the test on validation errors. */
export function normalizeOrFail(input: unknown, id: string, withEnrichment = true): ProductModel {
  const result = normalizeProduct(input, descriptor(id), withEnrichment ? enrichment : undefined);
  if (!result.ok) throw new Error(`normalization failed: ${JSON.stringify(result.errors, null, 2)}`);
  return result.value;
}

export function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as object)) deepFreeze(child);
  }
  return value;
}
