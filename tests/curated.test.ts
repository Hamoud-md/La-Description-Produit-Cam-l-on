import { describe, expect, it } from 'vitest';
import { accessoriesFileSchema, anatomyFileSchema, type Enrichment } from '../src/data/annotations/schema';
import { normalizeProduct, quoteExists } from '../src/index';
import { descriptor, enrichment, normalizeOrFail, rawDataset, readRepoJson } from './helpers';

const bike = normalizeOrFail(rawDataset('velo'), 'velo');
const socks = normalizeOrFail(rawDataset('chaussettes'), 'chaussettes');

describe('anatomy annotations', () => {
  it('validate and attach every hotspot to the bike profile image', () => {
    expect(anatomyFileSchema.safeParse(readRepoJson('data/annotations/anatomy.json')).success).toBe(true);
    expect(bike.anatomy).toHaveLength(1);
    const view = bike.anatomy[0]!;
    expect(view.image.role).toBe('packshot-profile');
    expect(view.hotspots.map((h) => h.id)).toEqual(['cockpit', 'fork', 'brakes', 'tyres', 'frame', 'saddle', 'crankset', 'drivetrain', 'wheels']);
    expect(socks.anatomy).toEqual([]);
  });

  it('quote each excerpt verbatim from the official feature it cites', () => {
    const raw = rawDataset('velo');
    for (const hotspot of bike.anatomy.flatMap((v) => v.hotspots)) {
      const source = hotspot.excerpt.source;
      expect(source.kind).toBe('official');
      if (source.kind === 'official') expect(quoteExists(raw, source.path, hotspot.excerpt.value)).toBe(true);
      expect(hotspot.placement).toMatchObject({ kind: 'annotation', file: 'data/annotations/anatomy.json' });
      if (hotspot.detailImage) expect(hotspot.detailImage.role).toBe('detail');
    }
  });

  it('reject a hotspot whose excerpt is not in the official text', () => {
    const tampered: Enrichment = structuredClone(enrichment);
    tampered.anatomy.images[0]!.hotspots[0]!.excerpt = 'Cadre en carbone ultra léger.';
    const result = normalizeProduct(rawDataset('velo'), descriptor('velo'), tampered);
    if (!result.ok) throw new Error('normalization failed');
    expect(result.value.anatomy[0]!.hotspots.map((h) => h.id)).not.toContain('cockpit');
    expect(result.value.issues.map((i) => i.id)).toContain('curated-note-rejected:anatomy:cockpit');
  });
});

describe('accessory mentions', () => {
  it('validate and keep only verbatim quotes', () => {
    expect(accessoriesFileSchema.safeParse(readRepoJson('data/annotations/accessories.json')).success).toBe(true);
    expect(bike.accessories.map((a) => a.id)).toEqual(['tubeless-valves', 'tubeless-sealant', 'frame-protection', 'clipless-pedals', 'mudguards-rack', 'fork-bags']);
    expect(socks.accessories).toEqual([]);
    for (const mention of bike.accessories) {
      if (mention.reference) expect(mention.excerpt.value).toContain(mention.reference);
    }
  });

  it('reject a mention whose reference is not in its quote', () => {
    const tampered: Enrichment = structuredClone(enrichment);
    tampered.accessories.entries[0]!.reference = '9999999';
    const result = normalizeProduct(rawDataset('velo'), descriptor('velo'), tampered);
    if (!result.ok) throw new Error('normalization failed');
    expect(result.value.accessories.map((a) => a.id)).not.toContain('tubeless-valves');
    expect(result.value.issues.map((i) => i.id)).toContain('curated-note-rejected:accessory:tubeless-valves');
  });
});
