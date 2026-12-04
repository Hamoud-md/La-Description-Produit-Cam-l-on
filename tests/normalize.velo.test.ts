import { describe, expect, it } from 'vitest';
import { isOfferExpired, lookupByBodyHeight, lookupByCoveredLabel } from '../src/index';
import { normalizeOrFail, rawDataset } from './helpers';

const bike = normalizeOrFail(rawDataset('velo'), 'velo');
const bikeVariant = bike.variants[0]!;

describe('vélo — identity and technical content', () => {
  it('maps identity, practice level and non-applicable attributes', () => {
    expect(bike.id).toBe('342976');
    expect(bike.identity.brand?.value).toBe('VAN RYSEL');
    expect(bike.identity.family?.value).toBe('MATERIEL');
    expect(bike.audience.practiceLevels.map((l) => l.value)).toEqual(['confirmé']);
    expect(bike.attributes).toHaveLength(12);
    expect(bike.notApplicableAttributes.map((a) => a.value)).toEqual([
      'type de chargeur',
      'capacité de la batterie (en Wh)',
      'position moteur',
      'couple moteur maximum',
      'batterie amovible',
      'batterie intégrée',
      'autonomie (en km)',
    ]);
  });

  it('keeps the 14 features in order with line-level text', () => {
    expect(bike.features).toHaveLength(14);
    expect(bike.features[0]?.title).toBe('LA GAMME GRAVEL AF');
    expect(bike.features[13]?.title).toBe('CHOISIR LA TAILLE DE MON VELO');
    expect(bike.features.reduce((n, f) => n + f.body.lines.length, 0)).toBe(95);
  });

  it('extracts the six size-keyed tables from the free text, with line provenance', () => {
    const summary = bike.sizeKeyedTables.map((t) => [t.featureTitle, t.caption, t.rows.map((r) => r.raw)]);
    expect(summary).toEqual([
      ['POSTE DE PILOTAGE : CINTRE ET POTENCE', 'Largeur du cintre selon les tailles de vélo :', ['XS - 400 mm', 'S - 420 mm', 'M/L - 440 mm', 'XL - 460 mm']],
      ['POSTE DE PILOTAGE : CINTRE ET POTENCE', 'Longueur de potence selon la taille du vélo :', ['XS - 60 mm', 'S - 70 mm', 'M - 80 mm', 'L - 90 mm', 'XL - 100 mm']],
      ['TRANSMISSION SRAM APEX 1x12 VITESSES', 'Longueur de manivelle :', ['XS/S - 165 mm', 'M/L - 172,5 mm', 'XL - 175 mm']],
      ['POSITION', 'Hauteur :', ['XS/S : 300 mm', 'M/L/XL : 350 mm']],
      ['POIDS DU VELO', 'Cette configuration avec la transmission SRAM Apex pèse approximativement :', ['XS : 10,50 Kg', 'S : 10,70 Kg', 'M : 10,88 Kg', 'L : 10,95 Kg', 'XL: 10,98 Kg']],
      [
        'CHOISIR LA TAILLE DE MON VELO',
        'Si vous êtes entre 2 tailles, en prenant la plus petite, vous aurez une position plus confortable et plus maniable sur les chemins gravel.',
        ['XS : 154 - 165 cm', 'S : 165 - 173 cm', 'M : 173 - 180 cm', 'L : 180 - 188 cm', 'XL : 188 - 200 cm'],
      ],
    ]);
    const crank = bike.sizeKeyedTables[2]!.rows[1]!;
    expect(crank.sizes).toEqual(['M', 'L']);
    expect(crank.quantity).toEqual({ value: 172.5, unit: 'mm' });
    expect(crank.source).toEqual({ kind: 'official', dataset: 'velo', path: '$.functionalities[4].functionalityValue', line: 'M/L - 172,5 mm' });
  });

  it('keeps trust information, manual and storage advice', () => {
    expect(bike.trust.usageRestriction?.text).toBe('Ne pas dépasser le poids maximal cycliste + équipement de 110 Kg');
    expect(bike.trust.guarantee).toMatchObject({ leadingNumber: 2, unitStated: false });
    expect(bike.trust.guarantee?.details[0]).toMatch(/^Garantie à vie pour le cadre/);
    expect(bike.trust.manual?.mediaType).toBe('application/pdf');
    expect(bike.trust.manual?.sizeBytes?.value).toBe(81318410);
    expect(bike.trust.manual?.sizeBytes?.source.kind).toBe('measurement');
    expect(bike.care.storage?.lines).toHaveLength(2);
    expect(bike.environment).toBeNull();
    expect(bike.reviews).toMatchObject({ rating: 4.46, count: 137, scaleMax: null });
  });
});

describe('vélo — sizing reference (decision 3)', () => {
  it('uses the official text ranges as display reference', () => {
    expect(bike.sizing.lookup).toBe('body-height');
    expect(bike.sizing.bodyRanges.map((r) => [r.size, r.range.min, r.range.max, r.source.kind])).toEqual([
      ['XS', 154, 165, 'official'],
      ['S', 165, 173, 'official'],
      ['M', 173, 180, 'official'],
      ['L', 180, 188, 'official'],
      ['XL', 188, 200, 'official'],
    ]);
    expect(bike.sizing.advice.map((a) => a.value)).toHaveLength(2);
  });

  it('flags XXL as sold but absent from every size guide', () => {
    expect(bike.sizing.options.map((o) => o.label)).toEqual(['XS', 'S', 'M', 'L', 'XL', 'XXL']);
    expect(bike.sizing.uncoveredSizes).toEqual(['XXL']);
    const xxl = bikeVariant.sizes.find((s) => s.label === 'XXL')!;
    expect(xxl.covers).toEqual(['2XL']);
    expect(xxl.notices.map((n) => n.code)).toEqual(['SIZE_NOT_COVERED_BY_GUIDE']);
    expect(bike.issues.find((i) => i.id === 'coverage-gap:size-guide')).toBeDefined();
  });

  it('returns every matching range without choosing one (shared bounds)', () => {
    const result = lookupByBodyHeight(bike.sizing, 165);
    expect(result.status).toBe('match');
    if (result.status === 'match') {
      expect(result.ranges.map((r) => r.size)).toEqual(['XS', 'S']);
      expect(result.uncoveredSizes).toEqual(['XXL']);
    }
    const single = lookupByBodyHeight(bike.sizing, 176);
    expect(single.status === 'match' && single.ranges.map((r) => r.size)).toEqual(['M']);
  });

  it.each([150, 153.9, 200.5, 230])('has no supported match outside the guide (%s cm)', (height) => {
    expect(lookupByBodyHeight(bike.sizing, height)).toEqual({ status: 'no-match', reason: 'outside-guide', uncoveredSizes: ['XXL'] });
  });

  it.each([Number.NaN, -170, 0, Number.POSITIVE_INFINITY])('rejects invalid height %s', (height) => {
    expect(lookupByBodyHeight(bike.sizing, height)).toEqual({ status: 'invalid-input' });
  });

  it('never suggests XXL from a body height', () => {
    for (let height = 140; height <= 220; height += 0.5) {
      const result = lookupByBodyHeight(bike.sizing, height);
      if (result.status === 'match') expect(result.ranges.some((r) => r.size === 'XXL')).toBe(false);
    }
  });

  it('does not offer shoe-size style lookups for the bike', () => {
    expect(lookupByCoveredLabel(bike.sizing, 'M')).toEqual({ status: 'unsupported', reason: 'no-covered-labels' });
  });
});

describe('vélo — conflicts are preserved with provenance (decision 6)', () => {
  it('keeps all 14 weight claims and reports the conflict without choosing', () => {
    const claims = bike.facts.weightClaims;
    expect(claims).toHaveLength(14);
    expect(claims.map((c) => [c.scope, c.normalized])).toEqual([
      [null, 11.3],
      [null, 10.5],
      ['M', 10.88],
      ['XS', 10.5],
      ['S', 10.7],
      ['M', 10.88],
      ['L', 10.95],
      ['XL', 10.98],
      ['XS', 11.3],
      ['S', 11.3],
      ['M', 11.3],
      ['L', 11.3],
      ['XL', 11.3],
      ['XXL', 11.3],
    ]);
    expect(claims.every((c) => c.source.kind === 'official')).toBe(true);
    const issue = bike.issues.find((i) => i.id === 'conflict:weight');
    expect(issue?.severity).toBe('warning');
    expect(issue?.claims).toBe(claims);
  });

  it('keeps text and image size ranges side by side and flags all five sizes', () => {
    const claims = bike.facts.bodyRangeClaims;
    expect(claims.filter((c) => c.source.kind === 'official')).toHaveLength(5);
    const fromImage = claims.filter((c) => c.source.kind === 'annotation');
    expect(fromImage.map((c) => [c.scope, c.value])).toEqual([
      ['XS', '155/166'],
      ['S', '166/173'],
      ['M', '173/181'],
      ['L', '181/186'],
      ['XL', '186/196'],
    ]);
    const issue = bike.issues.find((i) => i.id === 'conflict:body-height-ranges');
    expect(issue?.message).toContain('XS, S, M, L, XL');
  });
});

describe('vélo — media and infographics (decisions 4 and 5)', () => {
  it('annotates all 12 images with a role and an alt text', () => {
    expect(bikeVariant.images).toHaveLength(12);
    expect(bikeVariant.images.every((i) => i.altOrigin === 'annotation' && i.role !== 'unclassified')).toBe(true);
    expect(bikeVariant.images[0]).toMatchObject({ resourceId: 'p2833332', role: 'packshot-profile', intrinsicSize: { width: 8000, height: 8000 } });
    expect(bikeVariant.images.filter((i) => i.role === 'detail')).toHaveLength(6);
    expect(bikeVariant.images.find((i) => i.resourceId === 'p2877357')?.intrinsicSize).toEqual({ width: 7505, height: 5003 });
  });

  it('attaches both verified infographic transcriptions', () => {
    expect(bike.infographics.map((i) => [i.id, i.kind, i.verification.status, i.verification.passes.length])).toEqual([
      ['grvl-af-size-chart', 'size-chart', 'double-checked', 2],
      ['grvl-af-geometry', 'geometry', 'double-checked', 2],
    ]);
  });

  it('holds the geometry table as numbers, cell by cell', () => {
    const geometry = bike.infographics.find((i) => i.kind === 'geometry')!;
    const table = Object.fromEntries(geometry.rows.map((row) => [row.key, row.cells.map((c) => c.numbers[0])]));
    expect(table).toEqual({
      ST: [450, 480, 500, 520, 530],
      HT: [115, 130, 155, 185, 215],
      TT: [530, 540, 560, 575, 590],
      HTA: [70, 70, 70, 70, 70],
      STA: [73.5, 73.5, 73.5, 73.5, 73.5],
      CS: [435, 435, 435, 435, 435],
      FL: [396, 396, 396, 396, 396],
      FR: [45, 45, 45, 45, 45],
      S: [535, 549, 572, 600, 629],
      R: [372, 378, 391, 397, 404],
      E: [1020, 1031, 1052, 1069, 1086],
    });
    expect(geometry.columns).toEqual(['XS', 'S', 'M', 'L', 'XL']);
  });

  it('holds the size chart crotch and saddle heights', () => {
    const chart = bike.infographics.find((i) => i.kind === 'size-chart')!;
    const table = Object.fromEntries(chart.rows.map((row) => [row.key, row.cells.map((c) => c.numbers)]));
    expect(table.C).toEqual([[75.7, 80.2], [80.3, 83.6], [83.7, 87], [87.1, 91.5], [91.6, 97.2]]);
    expect(table.SH_MIN).toEqual([[531], [562], [581], [602], [612]]);
    expect(table.SH_MAX).toEqual([[712], [742], [802], [822], [832]]);
  });
});

describe('vélo — commercial snapshot (decision 1)', () => {
  it('is hidden by default, labelled, and its promotion end is checkable', () => {
    expect(bike.commercial.displayByDefault).toBe(false);
    expect(bike.commercial.captureLabel).toContain('16/11/2026');
    const offer = bike.commercial.offers[0]!;
    expect(offer).toMatchObject({ price: 1149.99, previousPrice: 1349.99, discountRate: 14, validUntil: '2026-12-05T23:00:00.000Z' });
    expect(isOfferExpired(offer, new Date('2026-12-03T12:00:00Z'))).toBe(false);
    expect(isOfferExpired(offer, new Date('2026-12-06T00:00:00Z'))).toBe(true);
    expect(isOfferExpired({ validUntil: null }, new Date('2030-01-01'))).toBe(false);
  });
});
