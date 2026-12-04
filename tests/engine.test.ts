import { describe, expect, it } from 'vitest';
import {
  buildContent,
  CONTENT_MODES,
  contrastRatio,
  decideExperience,
  describeTransformation,
  detectCapabilities,
  normalizeProduct,
  resolveExperience,
  resolveJsonPath,
  type ContentMode,
  type ProductModel,
  type SectionId,
} from '../src/index';
import synthetic from './fixtures/synthetic-product.json';
import { deepFreeze, normalizeOrFail, rawDataset } from './helpers';

const socks = normalizeOrFail(rawDataset('chaussettes'), 'chaussettes');
const bike = normalizeOrFail(rawDataset('velo'), 'velo');

function normalizeSynthetic(input: unknown = synthetic): ProductModel {
  const result = normalizeProduct(input, { id: 'synthetic', file: 'tests/fixtures/synthetic-product.json', sha256: '-', upstreamRepository: '-', upstreamCommit: '-' });
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.value;
}
const syntheticProduct = normalizeSynthetic();

const ids = (sections: readonly { id: SectionId }[]): SectionId[] => sections.map((s) => s.id);
const collapse = (text: string): string => text.replace(/\s+/g, ' ').replace(/ ([,.])/g, '$1').trim();

function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (value && typeof value === 'object') return Object.values(value).flatMap(stringsIn);
  return [];
}

describe('experience decision', () => {
  it('classifies the official products from their data', () => {
    expect(resolveExperience(socks).kind).toBe('essential');
    expect(resolveExperience(bike).kind).toBe('performance');
  });

  it('reports every rule with its evidence, and the score is the sum of fired weights', () => {
    const decision = resolveExperience(bike).decision;
    expect(decision.rules.length).toBeGreaterThanOrEqual(10);
    expect(decision.score).toBe(decision.rules.filter((r) => r.fired).reduce((sum, r) => sum + r.weight, 0));
    for (const rule of decision.rules) expect(rule.evidence).not.toBe('');
  });

  it('does not depend on product names or ids', () => {
    for (const [id, expected] of [['chaussettes', 'essential'], ['velo', 'performance']] as const) {
      const raw = rawDataset(id);
      raw.webLabel = 'Produit renommé';
      raw.supermodelId = '000';
      raw.catchline = 'Texte neutre.';
      for (const model of raw.models) model.webLabel = 'Variante renommée';
      expect(resolveExperience(normalizeOrFail(raw, id)).kind).toBe(expected);
    }
  });

  it('records an override without hiding the computed decision', () => {
    const forced = resolveExperience(socks, { kind: 'performance' });
    expect(forced.kind).toBe('performance');
    expect(forced.decision.overridden).toBe(true);
    expect(forced.decision.score).toBe(resolveExperience(socks).decision.score);
    expect(resolveExperience(bike, { kind: 'performance' }).decision.overridden).toBe(false);
  });

  it('breaks ties toward Essential', () => {
    const caps = detectCapabilities(syntheticProduct);
    const neutral = { ...caps, family: 'unknown' as const, audience: { practiceLevels: [] }, content: { ...caps.content, featureLineCount: 20 } };
    const decision = decideExperience(neutral);
    expect(decision.score).toBe(0);
    expect(decision.kind).toBe('essential');
  });
});

describe('composed experiences are structurally different', () => {
  const essential = resolveExperience(socks, { mode: 'beginner' });
  const performance = resolveExperience(bike, { mode: 'beginner' });

  it('uses different templates, motion, surfaces and typography', () => {
    expect(essential.layout.template).toBe('editorial-split');
    expect(performance.layout.template).toBe('cinematic-scroll');
    expect(essential.motion).not.toBe(performance.motion);
    expect(essential.theme.surface).toBe('light');
    expect(performance.theme.surface).toBe('dark');
    expect(essential.theme.typography).not.toBe(performance.theme.typography);
  });

  it('orders the journey differently: choice first vs exploration first', () => {
    expect(ids(essential.layout.sections).slice(0, 3)).toEqual(['hero', 'variant-picker', 'fit-finder']);
    expect(ids(performance.layout.sections).slice(0, 3)).toEqual(['hero', 'key-figures', 'anatomy']);
  });

  it('only offers interactions backed by data', () => {
    const available = (config: typeof essential) => config.interactions.filter((i) => i.available).map((i) => i.id);
    expect(available(essential)).toContain('covered-label-lookup');
    expect(available(essential)).not.toContain('body-height-lookup');
    expect(available(essential)).not.toContain('anatomy-explorer');
    expect(available(performance)).toEqual(expect.arrayContaining(['body-height-lookup', 'anatomy-explorer', 'spec-explorer']));
    expect(available(performance)).not.toContain('variant-picker');
  });

  it('explains every omitted section', () => {
    for (const config of [essential, performance]) {
      for (const omitted of config.layout.omitted) expect(omitted.reason.length).toBeGreaterThan(5);
      const all = [...ids(config.layout.sections), ...config.layout.omitted.map((o) => o.id)];
      expect(new Set(all).size).toBe(all.length);
      expect(all).toHaveLength(18);
    }
  });

  it('takes its accent from the data colour and picks a readable ink', () => {
    expect(performance.theme.accent?.hex).toBe('#DECDBB');
    expect(performance.theme.accent?.source).toMatchObject({ kind: 'official', dataset: 'velo' });
    expect(performance.theme.onAccent).toBe('dark');
    expect(resolveExperience(syntheticProduct).theme.onAccent).toBe('light');
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });
});

describe('content modes', () => {
  it('simplified keeps the decision path only, expert adds reference material', () => {
    const simplified = resolveExperience(bike, { mode: 'simplified' });
    const beginner = resolveExperience(bike, { mode: 'beginner' });
    const expert = resolveExperience(bike, { mode: 'expert' });
    expect(ids(simplified.layout.sections)).toEqual(['hero', 'size-finder', 'benefits', 'guided-questions', 'transparency']);
    expect(ids(beginner.layout.sections)).not.toContain('geometry');
    expect(ids(expert.layout.sections)).toContain('geometry');
    expect(expert.density).toBe('dense');
    expect(simplified.interactions.find((i) => i.id === 'anatomy-explorer')?.available).toBe(false);
  });

  it('adapts the amount of text to the mode', () => {
    for (const product of [socks, bike]) {
      const length = (mode: ContentMode) => buildContent(product, mode).summary.reduce((n, s) => n + s.text.length, 0);
      expect(length('simplified')).toBeLessThan(length('beginner'));
      expect(length('beginner')).toBeLessThan(length('expert'));
      expect(buildContent(product, 'simplified').glossary).toEqual([]);
    }
  });
});

describe('smart information reveal', () => {
  it('always shows primary sections and reveals the rest according to the mode', () => {
    for (const product of [socks, bike]) {
      const beginner = resolveExperience(product, { mode: 'beginner' }).layout.sections;
      const expert = resolveExperience(product, { mode: 'expert' }).layout.sections;
      const simplified = resolveExperience(product, { mode: 'simplified' }).layout.sections;
      for (const s of [...beginner, ...expert, ...simplified]) expect(s.disclosure === 'always').toBe(s.emphasis === 'primary');
      expect(beginner.filter((s) => s.emphasis !== 'primary').every((s) => s.disclosure === 'collapsed')).toBe(true);
      expect(expert.every((s) => s.disclosure !== 'collapsed')).toBe(true);
      expect(simplified.filter((s) => s.emphasis === 'reference').every((s) => s.disclosure === 'collapsed')).toBe(true);
    }
  });

  it('keeps the decision tools visible on the socks and the exploration tools visible on the bike', () => {
    const open = (product: ProductModel) => ids(resolveExperience(product).layout.sections.filter((s) => s.disclosure === 'always'));
    expect(open(socks)).toEqual(['hero', 'variant-picker', 'fit-finder', 'benefits']);
    expect(open(bike)).toEqual(['hero', 'key-figures', 'anatomy', 'size-finder', 'spec-explorer']);
  });
});

describe('the Morph Moment', () => {
  it('describes structure, density, tools and atmosphere from the two configs only', () => {
    const moment = describeTransformation(resolveExperience(socks), resolveExperience(bike));
    expect(moment.kindChanged).toBe(true);
    expect([moment.from.template, moment.to.template]).toEqual(['editorial-split', 'cinematic-scroll']);
    expect([moment.from.surface, moment.to.surface]).toEqual(['light', 'dark']);
    expect(moment.to.sectionCount).toBeGreaterThan(moment.from.sectionCount);
    expect(moment.toolsRemoved).toEqual(['variant-picker', 'covered-label-lookup']);
    expect(moment.toolsAdded).toEqual(['body-height-lookup', 'anatomy-explorer', 'spec-explorer']);
    expect(JSON.parse(JSON.stringify(moment))).toEqual(moment);
  });

  it('is symmetric and reports no change between identical configs', () => {
    const there = describeTransformation(resolveExperience(socks), resolveExperience(bike));
    const back = describeTransformation(resolveExperience(bike), resolveExperience(socks));
    expect(back.toolsAdded).toEqual(there.toolsRemoved);
    expect(back.toolsRemoved).toEqual(there.toolsAdded);
    const same = describeTransformation(resolveExperience(bike), resolveExperience(bike));
    expect(same.kindChanged).toBe(false);
    expect([...same.toolsAdded, ...same.toolsRemoved]).toEqual([]);
  });
});

describe('content is grounded in the data', () => {
  const products = [
    { product: socks, raw: rawDataset('chaussettes') },
    { product: bike, raw: rawDataset('velo') },
  ];

  it('every official statement is found verbatim (up to spacing) at its source path', () => {
    for (const { product, raw } of products) {
      for (const mode of CONTENT_MODES) {
        const content = buildContent(product, mode);
        const statements = [content.headline, ...content.summary, ...content.questions.flatMap((q) => q.statements)];
        for (const statement of statements.filter((s) => s.origin === 'official')) {
          const source = statement.sources[0];
          expect(source?.kind).toBe('official');
          if (source?.kind !== 'official') continue;
          const resolved = resolveJsonPath(raw, source.path);
          expect(resolved.found, source.path).toBe(true);
          const haystack = collapse(stringsIn(resolved.value).join('\n'));
          // "Label — text" statements combine two fields of the same source object.
          for (const part of statement.text.split(' — ')) {
            const quoted = /« (.+) »/.exec(part)?.[1] ?? part.replace(/^[^:]+ : (?=«)/, '');
            expect(haystack.toLowerCase(), `${source.path}: ${part}`).toContain(collapse(quoted).toLowerCase());
          }
        }
      }
    }
  });

  it('editorial statements carry no product source, and glossary entries cite where the term appears', () => {
    for (const product of [socks, bike, syntheticProduct]) {
      const content = buildContent(product, 'expert');
      for (const statement of content.questions.flatMap((q) => q.statements)) {
        if (statement.origin === 'editorial') expect(statement.sources).toEqual([]);
      }
      for (const entry of content.glossary) {
        expect(entry.origin).toBe('editorial');
        expect(entry.foundIn.length).toBeGreaterThan(0);
      }
    }
    expect(buildContent(socks, 'beginner').glossary.map((g) => g.term)).not.toContain('Tubeless');
  });

  it('never states a single bike weight: the conflict is surfaced with every claim', () => {
    const figures = buildContent(bike, 'expert').keyFigures;
    const weight = figures.find((f) => /poids/i.test(f.label));
    expect(weight?.status).toBe('conflict');
    expect(weight?.value).not.toMatch(/\d/);
    const answer = buildContent(bike, 'beginner').questions.find((q) => q.id === 'weight');
    expect(answer?.status).toBe('partial');
    expect(answer?.statements.some((s) => /11,3 kg/.test(s.text))).toBe(true);
    expect(answer?.statements.some((s) => /10,88 kg \(taille M\)/.test(s.text))).toBe(true);
  });

  it('discloses the height-range conflict and never maps XXL', () => {
    const fit = buildContent(bike, 'beginner').questions.find((q) => q.id === 'fit');
    expect(fit?.statements.some((s) => /infographie officielle/.test(s.text))).toBe(true);
    expect(fit?.statements.some((s) => /XXL.*aucune correspondance/.test(s.text))).toBe(true);
    expect(fit?.statements.some((s) => /Taille XXL :/.test(s.text))).toBe(false);
  });

  it('states unavailable information instead of inventing it', () => {
    const reviews = buildContent(socks, 'beginner').questions.find((q) => q.id === 'reviews');
    expect(reviews?.statements.some((s) => /Aucun avis rédigé/.test(s.text))).toBe(true);
    expect(reviews?.statements.some((s) => /échelle non précisée/.test(s.text))).toBe(true);
    expect(buildContent(bike, 'beginner').questions.find((q) => q.id === 'environment')?.status).toBe('unavailable');
    const guarantee = buildContent(socks, 'beginner').questions.find((q) => q.id === 'durability');
    expect(guarantee?.statements.some((s) => /sans préciser l’unité/.test(s.text))).toBe(true);
  });

  it('does not turn the carbon fork into a carbon bike', () => {
    const text = JSON.stringify([buildContent(bike, 'expert'), resolveExperience(bike, { mode: 'expert' })]);
    expect(text).not.toMatch(/(vélo|cadre) (en )?carbone/i);
    const figures = buildContent(bike, 'expert').keyFigures;
    expect(figures.find((f) => /cadre/.test(f.label))?.value).toBe('cadre aluminium');
  });

  it('keeps prices out of every engine output', () => {
    for (const product of [socks, bike]) {
      for (const mode of CONTENT_MODES) {
        const text = JSON.stringify([buildContent(product, mode), resolveExperience(product, { mode })]);
        for (const offer of product.commercial.offers) {
          expect(text).not.toContain(offer.price.toFixed(2).replace('.', ','));
          expect(text).not.toContain(offer.price.toFixed(2));
        }
        expect(text).not.toMatch(/"(previousP|p)rice"/);
        expect(text).not.toContain('€');
      }
    }
  });
});

describe('engine contract', () => {
  it('is deterministic, pure and serializable', () => {
    const frozen = deepFreeze(normalizeOrFail(rawDataset('velo'), 'velo'));
    for (const mode of CONTENT_MODES) {
      const a = resolveExperience(frozen, { mode });
      const b = resolveExperience(frozen, { mode });
      expect(a).toEqual(b);
      expect(JSON.parse(JSON.stringify(a))).toEqual(a);
      const content = buildContent(frozen, mode);
      expect(JSON.parse(JSON.stringify(content))).toEqual(content);
    }
  });

  it('works on a synthetic product it has never seen', () => {
    const config = resolveExperience(syntheticProduct);
    expect(config.kind).toBe('essential');
    expect(ids(config.layout.sections)).toContain('variant-picker');
    expect(config.layout.omitted.find((o) => o.id === 'fit-finder')?.reason).toMatch(/Aucune/);
    const content = buildContent(syntheticProduct, 'beginner');
    expect(content.questions.find((q) => q.id === 'fit')?.status).toBe('unavailable');
    expect(content.questions.find((q) => q.id === 'weight')?.status).toBe('unavailable');
    expect(content.keyFigures).toEqual([expect.objectContaining({ label: 'contenance', value: '0,75 L', status: 'verified' })]);
  });

  it('moves a synthetic product to Performance when its data becomes technical', () => {
    const technical = structuredClone(synthetic) as typeof synthetic & { usageRestriction?: string };
    technical.parentProductNatureLabel = 'MATERIEL';
    technical.functionalities = Array.from({ length: 8 }, (_, i) => ({
      functionalityTitle: `BLOC ${i}`,
      functionalityValue: 'ligne 1\nligne 2\nligne 3\nligne 4',
    }));
    technical.usageRestriction = 'Limite fictive.';
    const config = resolveExperience(normalizeSynthetic(technical));
    expect(config.kind).toBe('performance');
    expect(config.decision.rules.filter((r) => r.fired).map((r) => r.id)).toEqual(
      expect.arrayContaining(['family-equipment', 'deep-technical-text', 'technical-documentation']),
    );
  });
});
