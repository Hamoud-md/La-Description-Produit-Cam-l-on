import { describe, expect, it } from 'vitest';
import {
  imageRolesFileSchema,
  infographicsFileSchema,
  mediaManifestSchema,
  notesFileSchema,
} from '../src/data/annotations/schema';
import { loadEnrichment, quoteExists } from '../src/index';
import { rawDataset, readRepoJson, type RawJson } from './helpers';

const datasets: Record<string, RawJson> = { chaussettes: rawDataset('chaussettes'), velo: rawDataset('velo') };

type RawImageList = { images: { product: { url: string }[] } };
const imageUrls = (raw: RawJson): string[] => raw.models.flatMap((m) => (m.medias as RawImageList).images.product.map((i) => i.url));
const allImageUrls = Object.values(datasets).flatMap(imageUrls);
const resourceId = (url: string) => /\/(p\d+)\//.exec(url)?.[1];
const allResourceIds = new Set(allImageUrls.map(resourceId));
const featureTitles = new Set(
  Object.values(datasets).flatMap((raw) => ((raw.functionalities as { functionalityTitle: string }[] | undefined) ?? []).map((f) => f.functionalityTitle)),
);

describe('annotation files', () => {
  it('all validate against their schema and load without errors', () => {
    expect(infographicsFileSchema.safeParse(readRepoJson('data/annotations/infographics.json')).success).toBe(true);
    expect(imageRolesFileSchema.safeParse(readRepoJson('data/annotations/image-roles.json')).success).toBe(true);
    expect(notesFileSchema.safeParse(readRepoJson('data/annotations/notes.json')).success).toBe(true);
    expect(mediaManifestSchema.safeParse(readRepoJson('data/annotations/media-manifest.json')).success).toBe(true);
    expect(loadEnrichment().errors).toEqual([]);
  });
});

describe('curated notes — every quote exists verbatim in the official data (R1)', () => {
  const { enrichment } = loadEnrichment();
  const bySupermodel = Object.fromEntries(Object.values(datasets).map((raw) => [raw.supermodelId as string, raw]));
  const quotes = enrichment.notes.entries.flatMap((note) => note.quotes.map((quote) => ({ note: note.id, supermodelId: note.supermodelId, ...quote })));

  it.each(quotes)('$note: "$excerpt" at $path', ({ supermodelId, path, excerpt }) => {
    const raw = bySupermodel[supermodelId];
    expect(raw).toBeDefined();
    expect(quoteExists(raw, path, excerpt)).toBe(true);
  });

  it('visual evidence references existing images', () => {
    for (const note of enrichment.notes.entries) {
      for (const evidence of note.visualEvidence) expect(allResourceIds.has(evidence.imageResourceId)).toBe(true);
    }
  });
});

describe('image roles', () => {
  const { enrichment } = loadEnrichment();

  it('reference existing images only, once each', () => {
    const ids = enrichment.imageRoles.entries.map((entry) => entry.resourceId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(allResourceIds.has(id)).toBe(true);
  });

  it('link only to feature titles that exist verbatim', () => {
    for (const entry of enrichment.imageRoles.entries) {
      for (const title of entry.relatedFeatureTitles) expect(featureTitles.has(title), title).toBe(true);
    }
  });
});

describe('infographic transcriptions (decision 5)', () => {
  const { enrichment } = loadEnrichment();

  it.each(enrichment.infographics.entries)('$id points at an official image and is complete', (entry) => {
    expect(allImageUrls).toContain(entry.imageUrl);
    expect(resourceId(entry.imageUrl)).toBe(entry.imageResourceId);
    expect(entry.verification.passes.length).toBeGreaterThanOrEqual(2);
    for (const row of entry.rows) expect(row.cells).toHaveLength(entry.columns.length);
    const rowKeys = entry.rows.map((row) => row.key);
    expect(new Set(rowKeys).size).toBe(rowKeys.length);
  });

  it('cover exactly the sizes documented by the images (XS to XL)', () => {
    for (const entry of enrichment.infographics.entries) expect(entry.columns).toEqual(['XS', 'S', 'M', 'L', 'XL']);
    const geometry = enrichment.infographics.entries.find((e) => e.kind === 'geometry');
    expect(geometry?.rows.map((r) => r.key)).toEqual(['ST', 'HT', 'TT', 'HTA', 'STA', 'CS', 'FL', 'FR', 'S', 'R', 'E']);
  });
});

describe('media manifest (decision 4)', () => {
  const { enrichment } = loadEnrichment();
  const media = enrichment.mediaManifest?.media ?? [];

  it('measured every official image URL with HTTP 200 and its pixel size', () => {
    for (const url of allImageUrls) {
      const entry = media.find((m) => m.url === url);
      expect(entry, url).toBeDefined();
      expect(entry?.status).toBe(200);
      expect(entry?.size?.width).toBeGreaterThan(0);
    }
  });

  it('records whether the undocumented resize parameter was honoured', () => {
    const probes = media.filter((m) => m.resizeProbe);
    expect(probes.length).toBeGreaterThan(0);
    for (const probe of probes) expect(typeof probe.resizeProbe?.honoured).toBe('boolean');
  });
});
