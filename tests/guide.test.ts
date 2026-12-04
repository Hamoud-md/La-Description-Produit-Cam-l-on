import { describe, expect, it } from 'vitest';
import { answerGuideQuestion, buildContent, guideSuggestions, readHeightCm, resolveExperience, type ContentMode, type GuideAnswer, type ProductModel } from '../src/index';
import { normalizeOrFail, rawDataset } from './helpers';

const socks = normalizeOrFail(rawDataset('chaussettes'), 'chaussettes');
const bike = normalizeOrFail(rawDataset('velo'), 'velo');
const ask = (product: ProductModel, question: string, mode: ContentMode = 'beginner'): GuideAnswer =>
  answerGuideQuestion({ product, content: buildContent(product, mode), config: resolveExperience(product, { mode }) }, question);

describe('MORPH Guide (deterministic, offline)', () => {
  it('reads rider heights in the usual forms', () => {
    expect(readHeightCm('je mesure 1m81')).toBe(181);
    expect(readHeightCm('1,75 m')).toBe(175);
    expect(readHeightCm('181 cm')).toBe(181);
    expect(readHeightCm('taille 42')).toBeNull();
  });

  it('answers a rider height from the official text guide and runs the size tool', () => {
    const answer = ask(bike, 'Quelle taille pour 1m81 ?');
    expect(answer.intent).toBe('size');
    expect(answer.actions[0]).toEqual({ kind: 'body-height', heightCm: 181 });
    expect(answer.statements[0]?.text).toContain('181 cm');
    expect(answer.statements[0]?.sources.length).toBeGreaterThan(0);
    expect(ask(bike, 'je fais 210 cm').statements[0]?.text).toContain('hors du guide officiel');
  });

  it('maps a shoe size to the covering sock size', () => {
    const answer = ask(socks, 'Je chausse du 41');
    expect(answer.actions[0]).toEqual({ kind: 'shoe-size', label: '41' });
    expect(answer.statements[0]?.text).toBe('Pointure 41 → taille 39/42.');
  });

  it('navigates to anatomy hotspots from everyday words, quoting the official text', () => {
    const cases: [string, string][] = [
      ['montre-moi les freins', 'brakes'],
      ['et les vitesses ?', 'drivetrain'],
      ['la fourche est-elle en carbone ?', 'fork'],
      ['quels pneus ?', 'tyres'],
      ['le guidon', 'cockpit'],
      ['la selle est confortable ?', 'saddle'],
    ];
    for (const [question, id] of cases) {
      const answer = ask(bike, question);
      expect(answer.actions[0], question).toEqual({ kind: 'hotspot', hotspotId: id });
      const hotspot = bike.anatomy[0]!.hotspots.find((h) => h.id === id)!;
      expect(answer.statements[0]?.text).toBe(hotspot.excerpt.value);
      expect(answer.statements[0]?.origin).toBe('official');
    }
  });

  it('uses the engine answers (weight conflict kept) and points to the verified detail', () => {
    const weight = ask(bike, 'Combien pèse-t-il ?');
    expect(weight.intent).toBe('question');
    expect(weight.status).toBe('partial');
    expect(weight.actions[0]).toEqual({ kind: 'section', section: 'key-figures' });
    const care = ask(socks, 'comment laver ces chaussettes ?');
    expect(care.understood).toBe('Comment l’entretenir ?');
    expect(care.actions[0]).toEqual({ kind: 'section', section: 'care' });
  });

  it('finds benefits and colours on the socks', () => {
    const benefit = ask(socks, 'est-ce que ça irrite ?');
    expect(benefit.intent).toBe('benefit');
    expect(benefit.statements[0]?.origin).toBe('official');
    const colour = ask(socks, 'je les veux en noir');
    expect(colour.intent).toBe('variant');
  });

  it('never invents: unknown questions say so, prices stay behind their disclosure', () => {
    const unknown = ask(socks, 'Qui a gagné le match hier soir ?');
    expect(unknown.intent).toBe('unknown');
    expect(unknown.actions).toEqual([]);
    const price = ask(bike, 'quel est le prix ?');
    expect(price.actions[0]).toEqual({ kind: 'section', section: 'transparency' });
    expect(JSON.stringify(price)).not.toMatch(/€|1149/);
  });

  it('does not offer hotspots when the engine omitted the anatomy (simplified mode)', () => {
    const answer = ask(bike, 'montre-moi les freins', 'simplified');
    expect(answer.actions.some((a) => a.kind === 'hotspot')).toBe(false);
  });

  it('offers suggestions built from what the data supports, and is serializable', () => {
    const forBike = guideSuggestions({ product: bike, content: buildContent(bike, 'beginner'), config: resolveExperience(bike) });
    expect(forBike[0]?.question).toContain('1,75 m');
    expect(forBike.some((s) => s.label.startsWith('Montrer'))).toBe(true);
    const forSocks = guideSuggestions({ product: socks, content: buildContent(socks, 'beginner'), config: resolveExperience(socks) });
    expect(forSocks[0]?.label).toMatch(/^Je chausse du \d+$/);
    const answer = ask(bike, 'freins');
    expect(JSON.parse(JSON.stringify(answer))).toEqual(answer);
  });
});
