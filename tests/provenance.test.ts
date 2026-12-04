import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { loadOfficialProducts } from '../src/index';
import { readRepoFile, readRepoJson } from './helpers';

interface Manifest {
  upstream: { repository: string; commit: string; rawBaseUrl: string };
  datasets: { id: string; file: string; bytes: number; sha256: string }[];
}

const manifest = readRepoJson<Manifest>('data/official-manifest.json');

describe('official dataset provenance', () => {
  it('pins exactly the two challenge datasets to a full upstream commit', () => {
    expect(manifest.datasets.map((d) => d.id)).toEqual(['chaussettes', 'velo']);
    expect(manifest.upstream.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(manifest.upstream.rawBaseUrl).toContain(manifest.upstream.commit);
  });

  it.each(manifest.datasets)('$file is byte-identical to the pinned official file', (entry) => {
    const bytes = readRepoFile(entry.file);
    expect(bytes.length).toBe(entry.bytes);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256);
  });

  it.each(manifest.datasets)('$file is UTF-8 without BOM nor replacement characters', (entry) => {
    const bytes = readRepoFile(entry.file);
    expect([...bytes.subarray(0, 3)]).not.toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    expect(text).not.toContain('�');
  });

  it('records dataset identity and capture date on every normalized product', () => {
    const { products } = loadOfficialProducts();
    for (const product of products) {
      const entry = manifest.datasets.find((d) => d.id === product.dataset.id);
      expect(product.dataset.sha256).toBe(entry?.sha256);
      expect(product.dataset.upstreamCommit).toBe(manifest.upstream.commit);
      expect(product.dataset.capturedAt).toMatch(/^2026-11-16T/);
    }
  });
});
