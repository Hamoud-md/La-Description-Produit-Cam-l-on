import { describe, expect, it } from 'vitest';
import { lookupByBodyHeight, lookupByCoveredLabel } from '../src/index';
import { normalizeOrFail, rawDataset } from './helpers';

const socks = normalizeOrFail(rawDataset('chaussettes'), 'chaussettes');
const variant = (modelId: string) => {
  const found = socks.variants.find((v) => v.modelId === modelId);
  if (!found) throw new Error(`variant ${modelId} missing`);
  return found;
};

describe('chaussettes — identity and content', () => {
  it('maps identity fields verbatim with provenance', () => {
    expect(socks.id).toBe('300219');
    expect(socks.identity.title).toEqual({ value: 'Chaussettes de sport hautes rs 100', source: { kind: 'official', dataset: 'chaussettes', path: '$.webLabel' } });
    expect(socks.identity.brand?.value).toBe('DECATHLON');
    expect(socks.identity.family?.value).toBe('HABILLEMENT');
    expect(socks.identity.natureGroups.map((g) => g.value)).toEqual(['Textile', 'chaussettes et guêtres']);
  });

  it('keeps narrative text verbatim and split into lines', () => {
    expect(socks.narrative.catchline?.lines).toEqual([
      'Cette chaussette de tennis Artengo à majorité coton , permet de débuter la pratique du tennis  en toute confiance, avec un produit adapté aux contraintes de ce sport.',
      'Vendues en lot de 3 paires.',
    ]);
    expect(socks.narrative.designedFor?.text).toBe('le joueur de tennis DEBUTANT souhaitant une chaussette confortable adaptée à sa pratique.');
  });

  it('never carries the HTML description field', () => {
    expect(JSON.stringify(socks)).not.toMatch(/<p>/);
    expect(socks.issues.map((i) => i.id)).toContain('redundant-field:description');
  });

  it('maps attributes, practice levels, benefits, features and care', () => {
    expect(socks.attributes).toHaveLength(11);
    expect(socks.attributes.find((a) => a.type === 'zones renforcées')?.values.map((v) => v.value)).toEqual(['renforts talons', 'renforts pointes']);
    expect(socks.audience.practiceLevels.map((l) => l.value)).toEqual(['débutant', 'tous niveaux']);
    expect(socks.notApplicableAttributes).toEqual([]);
    expect(socks.benefits.map((b) => b.label)).toEqual(['résistance au frottement', 'limitation des irritations', 'maintien du produit']);
    expect(socks.benefits[0]?.pictogramId).toBe('82656');
    expect(socks.features).toHaveLength(1);
    expect(socks.features[0]?.title).toBe('La bouclette');
    expect(socks.sizeKeyedTables).toEqual([]);
    expect(socks.care.symbols).toHaveLength(5);
    expect(socks.care.storage).toBeNull();
    expect(socks.audience.genders.map((g) => g.value)).toEqual(['Homme', 'Femme']);
    expect(socks.audience.sports).toHaveLength(16);
  });

  it('parses the composition of each variant', () => {
    for (const v of socks.variants) {
      expect(v.composition?.parts?.[0]?.materials.map((m) => m.material)).toEqual(['Coton', 'Élasthanne', 'Polyamide', 'Polyester']);
    }
  });

  it('keeps the guarantee without inventing a unit', () => {
    expect(socks.trust.guarantee).toMatchObject({ raw: '1', leadingNumber: 1, unitStated: false, details: [] });
    expect(socks.trust.manual).toBeNull();
    expect(socks.trust.usageRestriction).toBeNull();
  });

  it('exposes reviews without assuming a rating scale', () => {
    expect(socks.reviews).toMatchObject({ rating: 4.76, count: 6927, scaleMax: null });
  });
});

describe('chaussettes — variants, availability and record integrity (decisions 2 and 7)', () => {
  it('keeps all four colour models in official order', () => {
    expect(socks.variants.map((v) => [v.modelId, v.color?.value.label])).toEqual([
      ['962376', 'noir'],
      ['8488911', 'blanc'],
      ['8795952', 'blanc ultra'],
      ['8795951', 'noir fumé'],
    ]);
  });

  it('shows the unavailable black socks as disabled with an accessible explanation', () => {
    const black = variant('962376');
    expect(black.availabilityAtCapture).toBe('unavailable');
    expect(black.selectable).toBe(false);
    expect(black.sizes.every((s) => !s.selectable)).toBe(true);
    const notice = black.notices.find((n) => n.code === 'UNAVAILABLE_AT_CAPTURE');
    expect(notice?.message).toBe(
      'Coloris noir indisponible à la date du relevé (16/11/2026). Il est présenté à titre informatif et ne peut pas être sélectionné.',
    );
    expect(notice?.sources.length).toBeGreaterThan(0);
    expect(black.images).toHaveLength(7);
  });

  it('never presents CORRUPTED records as selectable variants or sizes', () => {
    const white = variant('8488911');
    expect(white.recordIntegrity).toBe('undocumented-state');
    expect(white.availabilityAtCapture).toBe('partial');
    expect(white.selectable).toBe(false);
    expect(white.sizes.map((s) => [s.label, s.recordState.value, s.listedAvailableAtCapture, s.selectable])).toEqual([
      ['35/38', 'CORRUPTED', true, false],
      ['39/42', 'CORRUPTED', true, false],
      ['43/46', 'CORRUPTED', false, false],
    ]);
    expect(white.notices.map((n) => n.code)).toEqual(['PARTIALLY_AVAILABLE_AT_CAPTURE', 'UNDOCUMENTED_RECORD_STATE']);
    const issue = socks.issues.find((i) => i.id === 'undocumented-state:sku');
    expect(issue?.claims).toHaveLength(6);
    expect(issue?.claims.every((c) => c.source.kind === 'official' && c.source.path.endsWith('.state'))).toBe(true);
  });

  it('keeps the two nominal colours selectable in every size', () => {
    for (const id of ['8795952', '8795951']) {
      const v = variant(id);
      expect(v.recordIntegrity).toBe('nominal');
      expect(v.selectable).toBe(true);
      expect(v.sizes.every((s) => s.selectable && s.notices.length === 0)).toBe(true);
    }
  });

  it('generates factual alt texts when no annotation exists', () => {
    const image = variant('8488911').images[0]!;
    expect(image.altOrigin).toBe('generated');
    expect(image.alt).toBe('Chaussettes de sport hautes rs 100 blanche lot de 3 — image 1 sur 11');
    expect(image.intrinsicSize).toEqual({ width: 2500, height: 2500 });
    expect(image.role).toBe('unclassified');
  });
});

describe('chaussettes — sizing (Smart Fit data)', () => {
  it('exposes the shoe-size grid in sort order', () => {
    expect(socks.sizing.lookup).toBe('covered-label');
    expect(socks.sizing.groupLabels).toEqual(['taille de chaussure']);
    expect(socks.sizing.options.map((o) => [o.label, o.covers.join(',')])).toEqual([
      ['35/38', '35,36,37,38'],
      ['39/42', '39,40,41,42'],
      ['43/46', '43,44,45,46'],
    ]);
    expect(socks.sizing.bodyRanges).toEqual([]);
  });

  it.each([
    ['35', ['35/38']],
    [40, ['39/42']],
    ['46', ['43/46']],
  ])('shoe size %j maps to %j', (input, expected) => {
    expect(lookupByCoveredLabel(socks.sizing, input)).toEqual({ status: 'match', sizes: expected });
  });

  it.each(['34', '47', '40.5', '40,5', ''])('shoe size %j has no verified match', (input) => {
    expect(lookupByCoveredLabel(socks.sizing, input)).toEqual({ status: 'no-match', reason: 'not-in-grid' });
  });

  it('refuses body-height lookups (no such guide in the data)', () => {
    expect(lookupByBodyHeight(socks.sizing, 170)).toEqual({ status: 'unsupported', reason: 'no-body-guide' });
  });
});

describe('chaussettes — facts, environment and commercial data', () => {
  it('keeps every weight claim and finds no conflict (weights differ only by size)', () => {
    expect(socks.facts.weightClaims).toHaveLength(13);
    expect(socks.issues.find((i) => i.id === 'conflict:weight')).toBeUndefined();
  });

  it('flags the incomplete climate breakdown', () => {
    expect(socks.environment?.isBreakdownComplete).toBe(false);
    expect(socks.environment?.total).toBeCloseTo(1.45335, 5);
    expect(socks.environment?.componentsSum).toBeCloseTo(0.49413, 5);
    expect(socks.issues.find((i) => i.id === 'inconsistent-total:climate-impact')?.claims).toHaveLength(5);
  });

  it('hides prices by default and labels their capture date (decision 1)', () => {
    expect(socks.commercial.displayByDefault).toBe(false);
    expect(socks.commercial.captureLabel).toBe('Prix relevé le 16/11/2026 — donnée historique, non contractuelle et non mise à jour.');
    expect(socks.commercial.offers).toHaveLength(12);
    expect(new Set(socks.commercial.offers.map((o) => o.price))).toEqual(new Set([3, 3.79, 3.99]));
    expect(socks.commercial.offers.every((o) => o.itemQuantity === 3)).toBe(true);
  });

  it('attaches the curated notes with verbatim quotes', () => {
    const brand = socks.issues.find((i) => i.id === 'curated-note:brand-mention-mismatch');
    expect(brand?.severity).toBe('warning');
    expect(brand?.claims.map((c) => c.value)).toContain('DECATHLON');
    expect(socks.issues.find((i) => i.id === 'curated-note:declared-audience-scope')).toBeDefined();
    expect(socks.issues.some((i) => i.id.startsWith('curated-note-rejected'))).toBe(false);
  });
});
