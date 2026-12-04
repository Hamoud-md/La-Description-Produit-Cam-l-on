/**
 * MORPH Guide — deterministic question understanding, offline.
 *
 * This is NOT generative AI. A question is normalized, numbers are read (rider height, shoe size),
 * and its words are matched against the product's own verified data: anatomy hotspots (label,
 * feature title, quoted excerpt), benefits, colours, the engine's guided answers and the sections
 * the engine composed. The answer is made only of existing statements (official, derived, editorial
 * with their sources) plus navigation actions that the interface executes (show a hotspot, run the
 * size tool, open a verified detail). When nothing matches, the guide says so.
 *
 * The only vocabulary written here is a small table of everyday French words pointing to words that
 * appear in the data ("vitesses" → "transmission"); it never adds a product fact.
 */
import type { ProductModel } from '../data/model/product';
import { lookupByBodyHeight, lookupByCoveredLabel } from '../data/normalize/sizing';
import type { AnswerStatus, ExperienceConfig, ProductContent, SectionId, Statement } from './types';

export type GuideAction =
  | { readonly kind: 'hotspot'; readonly hotspotId: string }
  | { readonly kind: 'body-height'; readonly heightCm: number | null }
  | { readonly kind: 'shoe-size'; readonly label: string | null }
  | { readonly kind: 'variant'; readonly modelId: string }
  | { readonly kind: 'benefit'; readonly index: number }
  | { readonly kind: 'section'; readonly section: SectionId };

export type GuideIntent = 'hotspot' | 'size' | 'variant' | 'benefit' | 'question' | 'section' | 'unknown';

export interface GuideAnswer {
  readonly intent: GuideIntent;
  /** What was understood, for the reader to check (e.g. "Composant : Freins à disque"). */
  readonly understood: string;
  readonly statements: readonly Statement[];
  /** The first action is the one the interface runs; the others are offered as buttons. */
  readonly actions: readonly GuideAction[];
  readonly status: AnswerStatus;
}

export interface GuideSuggestion {
  readonly label: string;
  /** The text sent to the guide when the suggestion is chosen. */
  readonly question: string;
}

interface GuideInput {
  readonly product: ProductModel;
  readonly content: ProductContent;
  readonly config: ExperienceConfig;
}

// ─── Text normalization ─────────────────────────────────────────────────────────────────────

const STOP = new Set(
  'avec dans pour quel quelle quels quelles comment combien montre montrer moi voir veux voudrais est-ce cette cela elle elles ils sont etre avoir fait faire quoi peut peux puis tres plus moins bien leur leurs votre vos notre nos mais donc aussi ainsi alors chez sur sous entre vers produit article celui celle'.split(
    ' ',
  ),
);

export function normalizeQuestion(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’'`]/g, ' ')
    .replace(/[^a-z0-9,.\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stem(word: string): string {
  const w = word.replace(/(aux|eaux|s|x)$/, '');
  return w.length >= 5 ? w.slice(0, 5) : w;
}

function tokens(text: string): string[] {
  return normalizeQuestion(text)
    .split(/[\s,.-]+/)
    .filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w))
    .map(stem);
}

/** Everyday words → words used by the data. Vocabulary only, never facts. */
const SYNONYMS: Readonly<Record<string, readonly string[]>> = {
  vitesse: ['transmission'],
  derailleur: ['transmission'],
  cassette: ['transmission'],
  chaine: ['transmission'],
  pignon: ['transmission'],
  plateau: ['pedalier'],
  manivelle: ['pedalier'],
  pedale: ['pedalier'],
  guidon: ['cintre', 'pilotage'],
  potence: ['pilotage'],
  levier: ['pilotage'],
  freiner: ['freins'],
  disque: ['freins'],
  jante: ['roues'],
  gomme: ['pneus'],
  tubeless: ['pneus'],
  assise: ['selle'],
  alu: ['aluminium'],
  irrite: ['irritations'],
  frotte: ['frottement'],
  usure: ['frottement', 'resistance'],
  couleur: ['coloris'],
  teinte: ['coloris'],
  laver: ['entretien'],
  lavage: ['entretien'],
  machine: ['entretien'],
  nettoyer: ['entretien'],
  lourd: ['poids'],
  leger: ['poids'],
  pese: ['poids'],
  kilo: ['poids'],
  garantie: ['durable', 'garantie'],
  reparer: ['reparable'],
  solide: ['durable'],
  note: ['avis'],
  client: ['avis'],
  ecologie: ['environnement'],
  carbone: ['carbone', 'environnement'],
  co2: ['environnement'],
  empreinte: ['environnement'],
  prix: ['prix'],
  tarif: ['prix'],
  coute: ['prix'],
};

function expand(text: string): Set<string> {
  const out = new Set<string>();
  for (const word of normalizeQuestion(text).split(/[\s,.-]+/)) {
    if (word.length < 3 || STOP.has(word)) continue;
    if (!/^\d+$/.test(word)) out.add(stem(word));
    for (const [key, targets] of Object.entries(SYNONYMS)) {
      if (stem(word) === stem(key)) for (const target of targets) out.add(stem(target));
    }
  }
  return out;
}

function overlap(query: Set<string>, text: string): number {
  return tokens(text).filter((t, i, all) => query.has(t) && all.indexOf(t) === i).length;
}

// ─── Numbers: rider height and shoe size ────────────────────────────────────────────────────

/** "1m81", "1,81 m", "181 cm", "181" (when the product sizes by height). */
export function readHeightCm(text: string): number | null {
  const q = normalizeQuestion(text);
  const metres = /\b([12])\s*(?:m|,|\.)\s*(\d{2})\b/.exec(q);
  if (metres) return Number(metres[1]) * 100 + Number(metres[2]);
  const cm = /\b(\d{3})\s*(?:cm)?\b/.exec(q);
  if (cm) {
    const value = Number(cm[1]);
    if (value >= 100 && value <= 240) return value;
  }
  return null;
}

function readShoeSize(text: string, labels: readonly string[]): string | null {
  for (const match of normalizeQuestion(text).matchAll(/\b(\d{2})\b/g)) {
    if (labels.includes(match[1] ?? '')) return match[1] ?? null;
  }
  return null;
}

const SIZE_WORDS = ['taille', 'pointure', 'mesure', 'chausse', 'size'];

// ─── Guided answers and sections ────────────────────────────────────────────────────────────

/** Intent words for the engine's guided answers (by answer id). */
const QUESTION_HINTS: Readonly<Record<string, readonly string[]>> = {
  fit: ['taille', 'pointure', 'choisir', 'mesure'],
  usage: ['usage', 'niveau', 'debutant', 'pratique', 'sport', 'adapte'],
  weight: ['poids'],
  care: ['entretien', 'entretenir', 'sechage', 'repasser'],
  durability: ['durable', 'reparable', 'garantie', 'resistance', 'notice', 'piece'],
  reviews: ['avis', 'satisfaction', 'etoile'],
  environment: ['environnement', 'impact', 'ecologique'],
  accessories: ['accessoire', 'compatible', 'compatibilite', 'bidon', 'equiper'],
  availability: ['coloris', 'disponible', 'stock', 'proposes'],
};

/** Where each guided answer lives on the page (first section present wins). */
const QUESTION_SECTIONS: Readonly<Record<string, readonly SectionId[]>> = {
  weight: ['key-figures', 'spec-explorer'],
  care: ['care', 'spec-explorer'],
  durability: ['durability', 'repair'],
  reviews: ['reviews'],
  environment: ['environment'],
  accessories: ['accessories'],
  availability: ['variant-picker'],
  usage: ['benefits'],
};

const SECTION_HINTS: readonly (readonly [SectionId, readonly string[]])[] = [
  ['materials', ['matiere', 'composition', 'coton', 'elasthanne', 'polyamide', 'tissu']],
  ['geometry', ['geometrie', 'angle', 'empattement', 'cote', 'cotes', 'reach', 'stack']],
  ['spec-explorer', ['specification', 'technique', 'caracteristique', 'fiche', 'fonctionnalite']],
  ['transparency', ['pourquoi', 'experience', 'moteur', 'regle', 'source', 'prix', 'donnee']],
  ['repair', ['reparation', 'manuel', 'seconde']],
];

// ─── Main ──────────────────────────────────────────────────────────────────────────────────

const derived = (text: string, sources: Statement['sources']): Statement => ({ text, origin: 'derived', sources });
const editorial = (text: string): Statement => ({ text, origin: 'editorial', sources: [] });

function hasSection(config: ExperienceConfig, id: SectionId): boolean {
  return config.layout.sections.some((s) => s.id === id);
}

function firstSection(config: ExperienceConfig, ids: readonly SectionId[]): SectionId | undefined {
  return ids.find((id) => hasSection(config, id));
}

export function answerGuideQuestion({ product, content, config }: GuideInput, question: string): GuideAnswer {
  const q = normalizeQuestion(question);
  const words = expand(question);
  const { sizing } = product;

  // 1. Sizes: a number in the question is the strongest signal.
  if (sizing.lookup === 'body-height') {
    const height = readHeightCm(question);
    if (height !== null) {
      const result = lookupByBodyHeight(sizing, height);
      const statements: Statement[] = [];
      if (result.status === 'match') {
        const sizes = result.ranges.map((r) => r.size).join(' / ');
        statements.push(derived(`Pour ${height} cm, le guide officiel (texte) indique la taille ${sizes}.`, result.ranges.map((r) => r.source)));
        if (result.ranges.length > 1) statements.push(editorial('Vous êtes à la limite de deux tailles : les deux sont indiquées.'));
        statements.push(editorial('L’outil de taille compare aussi avec l’infographie officielle.'));
      } else {
        const min = Math.min(...sizing.bodyRanges.map((r) => r.range.min));
        const max = Math.max(...sizing.bodyRanges.map((r) => r.range.max));
        statements.push(derived(`${height} cm est hors du guide officiel (${min} à ${max} cm) : aucune taille n’est proposée.`, sizing.bodyRanges.map((r) => r.source)));
      }
      return { intent: 'size', understood: `Taille du cycliste : ${height} cm`, statements, actions: [{ kind: 'body-height', heightCm: height }], status: result.status === 'match' ? 'answered' : 'partial' };
    }
  }
  if (sizing.lookup === 'covered-label') {
    const labels = [...new Set(sizing.options.flatMap((o) => o.covers))];
    const shoe = readShoeSize(question, labels);
    if (shoe !== null) {
      const result = lookupByCoveredLabel(sizing, shoe);
      const sizes = result.status === 'match' ? result.sizes.join(' / ') : '';
      return {
        intent: 'size',
        understood: `Pointure : ${shoe}`,
        statements: result.status === 'match' ? [derived(`Pointure ${shoe} → taille ${sizes}.`, [])] : [editorial(`La pointure ${shoe} n’est pas dans la grille officielle.`)],
        actions: [{ kind: 'shoe-size', label: shoe }],
        status: result.status === 'match' ? 'answered' : 'unavailable',
      };
    }
  }

  // 2. Score every kind of match against the question's words.
  type Candidate = { readonly score: number; readonly rank: number; readonly build: () => GuideAnswer };
  const candidates: Candidate[] = [];

  const fit = content.questions.find((a) => a.id === 'fit');
  if (fit && SIZE_WORDS.some((w) => q.includes(w))) {
    candidates.push({
      score: 4,
      rank: 0,
      build: () => ({
        intent: 'size',
        understood: 'Choix de la taille',
        statements: fit.statements,
        actions: [sizing.lookup === 'body-height' ? { kind: 'body-height', heightCm: null } : { kind: 'shoe-size', label: null }],
        status: fit.status,
      }),
    });
  }

  for (const answer of content.questions) {
    const hints = QUESTION_HINTS[answer.id] ?? [];
    const score = hints.filter((h) => words.has(stem(h))).length * 3 + overlap(words, answer.question);
    if (score < 3) continue;
    const section = firstSection(config, QUESTION_SECTIONS[answer.id] ?? []);
    candidates.push({
      score,
      rank: 1,
      build: () => ({
        intent: 'question',
        understood: answer.question,
        statements: answer.statements,
        actions: answer.id === 'fit' ? [sizing.lookup === 'body-height' ? { kind: 'body-height', heightCm: null } : { kind: 'shoe-size', label: null }] : section ? [{ kind: 'section', section }] : [],
        status: answer.status,
      }),
    });
  }

  const anatomy = hasSection(config, 'anatomy') ? product.anatomy[0] : undefined;
  for (const hotspot of anatomy?.hotspots ?? []) {
    const score = overlap(words, hotspot.label) * 3 + overlap(words, hotspot.featureTitle) * 2 + overlap(words, hotspot.excerpt.value);
    if (score < 2) continue;
    candidates.push({
      score,
      rank: 2,
      build: () => ({
        intent: 'hotspot',
        understood: `Composant : ${hotspot.label}`,
        statements: [{ text: hotspot.excerpt.value, origin: 'official', sources: [hotspot.excerpt.source, hotspot.placement] }],
        actions: [{ kind: 'hotspot', hotspotId: hotspot.id }],
        status: 'answered',
      }),
    });
  }

  if (hasSection(config, 'benefits')) {
    product.benefits.forEach((benefit, index) => {
      const score = overlap(words, benefit.label) * 3 + overlap(words, benefit.text);
      if (score < 2) return;
      candidates.push({
        score,
        rank: 2,
        build: () => ({
          intent: 'benefit',
          understood: `Atout : ${benefit.label}`,
          statements: [{ text: `${benefit.label} : ${benefit.text}`, origin: 'official', sources: [benefit.source] }],
          actions: [{ kind: 'benefit', index }],
          status: 'answered',
        }),
      });
    });
  }

  if (hasSection(config, 'variant-picker')) {
    for (const variant of product.variants) {
      if (!variant.color) continue;
      const score = overlap(words, variant.color.value.label) * 3;
      if (score < 3) continue;
      const label = variant.color.value.label;
      candidates.push({
        score: score + 1,
        rank: 2,
        build: () => ({
          intent: 'variant',
          understood: `Coloris : ${label}`,
          statements: variant.selectable
            ? [derived(`Coloris « ${label} » : sélectionnable, la galerie montre ses photos officielles.`, [variant.color!.source])]
            : variant.notices.map((n) => derived(n.message, n.sources)),
          actions: variant.selectable ? [{ kind: 'variant', modelId: variant.modelId }] : [{ kind: 'section', section: 'variant-picker' }],
          status: variant.selectable ? 'answered' : 'partial',
        }),
      });
    }
  }

  for (const [section, hints] of SECTION_HINTS) {
    if (!hasSection(config, section)) continue;
    const score = hints.filter((h) => words.has(stem(h))).length * 3;
    if (score < 3) continue;
    const isPrice = words.has(stem('prix'));
    candidates.push({
      score,
      rank: 3,
      build: () => ({
        intent: 'section',
        understood: isPrice && section === 'transparency' ? 'Prix' : 'Détail vérifié',
        statements:
          isPrice && section === 'transparency'
            ? [editorial('Les prix relevés sont masqués par défaut : c’est une donnée historique, non mise à jour. Ils s’affichent à la demande, avec leur date.')]
            : [],
        actions: [{ kind: 'section', section }],
        status: 'answered',
      }),
    });
  }

  candidates.sort((a, b) => b.score - a.score || a.rank - b.rank);
  const best = candidates[0];
  if (best) return best.build();

  return {
    intent: 'unknown',
    understood: '',
    statements: [editorial('Je ne trouve pas cette information dans les données officielles de ce produit. Essayez une des questions proposées, ou ouvrez les détails techniques.')],
    actions: [],
    status: 'unavailable',
  };
}

/** Starting points offered by the guide, built from what this product's data supports. */
export function guideSuggestions({ product, content, config }: GuideInput): GuideSuggestion[] {
  const out: GuideSuggestion[] = [];
  if (product.sizing.lookup === 'body-height') out.push({ label: 'Quelle taille pour 1,75 m ?', question: 'Quelle taille pour 1,75 m ?' });
  if (product.sizing.lookup === 'covered-label') {
    const labels = [...new Set(product.sizing.options.flatMap((o) => o.covers))];
    const mid = labels[Math.floor(labels.length / 2)];
    if (mid) out.push({ label: `Je chausse du ${mid}`, question: `Je chausse du ${mid}, quelle taille ?` });
  }
  const anatomy = hasSection(config, 'anatomy') ? product.anatomy[0] : undefined;
  for (const hotspot of anatomy?.hotspots.slice(0, 2) ?? []) out.push({ label: `Montrer : ${hotspot.label}`, question: `Montre-moi ${hotspot.label.toLowerCase()}` });
  for (const id of ['weight', 'care', 'durability', 'usage']) {
    const answer = content.questions.find((a) => a.id === id && a.status !== 'unavailable');
    if (answer && out.length < 5) out.push({ label: answer.question, question: answer.question });
  }
  return out;
}

// ─── Grounding for an optional server-side language model ───────────────────────────────────

/** One verified statement a server-side model may cite, by id. The text is never rewritten. */
export interface GuideFact {
  readonly id: string;
  readonly statement: Statement;
}

/**
 * The complete, closed list of statements a server-side model is allowed to use for this product:
 * headline, summary, key figures, the engine's guided answers, benefits, anatomy excerpts and the
 * verbatim size advice. Editorial statements are left out: the model may only cite the data.
 */
export function guideFacts({ product, content, config }: GuideInput): GuideFact[] {
  const statements: Statement[] = [content.headline, ...content.summary];
  for (const figure of content.keyFigures) {
    if (figure.status === 'verified') statements.push({ text: `${figure.label} : ${figure.value}`, origin: 'derived', sources: figure.sources });
  }
  for (const answer of content.questions) statements.push(...answer.statements);
  for (const benefit of product.benefits) statements.push({ text: `${benefit.label} : ${benefit.text}`, origin: 'official', sources: [benefit.source] });
  const anatomy = hasSection(config, 'anatomy') ? product.anatomy[0] : undefined;
  for (const hotspot of anatomy?.hotspots ?? []) {
    statements.push({ text: `${hotspot.label} — ${hotspot.excerpt.value}`, origin: 'official', sources: [hotspot.excerpt.source, hotspot.placement] });
  }
  for (const advice of product.sizing.advice) statements.push({ text: advice.value, origin: 'official', sources: [advice.source] });
  const seen = new Set<string>();
  return statements
    .filter((s) => s.origin !== 'editorial' && s.text.trim() !== '' && !seen.has(s.text) && Boolean(seen.add(s.text)))
    .map((statement, index) => ({ id: `F${index + 1}`, statement }));
}

/** What the interface can do for this product: the only actions a model's answer may request. */
export interface GuideActionSpace {
  readonly hotspots: readonly string[];
  readonly sections: readonly SectionId[];
  readonly variants: readonly string[];
  readonly benefits: number;
  readonly bodyHeight: boolean;
  readonly shoeSizes: readonly string[];
}

export function guideActionSpace({ product, config }: Omit<GuideInput, 'content'>): GuideActionSpace {
  const anatomy = hasSection(config, 'anatomy') ? product.anatomy[0] : undefined;
  return {
    hotspots: anatomy?.hotspots.map((h) => h.id) ?? [],
    sections: config.layout.sections.map((s) => s.id).filter((id) => id !== 'hero'),
    variants: hasSection(config, 'variant-picker') ? product.variants.filter((v) => v.selectable).map((v) => v.modelId) : [],
    benefits: hasSection(config, 'benefits') ? product.benefits.length : 0,
    bodyHeight: product.sizing.lookup === 'body-height',
    shoeSizes: product.sizing.lookup === 'covered-label' ? [...new Set(product.sizing.options.flatMap((o) => o.covers))] : [],
  };
}

/** Checks a requested action against the allowlist; anything else is dropped (never executed). */
export function validateGuideAction(space: GuideActionSpace, kind: string, target: string): GuideAction | null {
  switch (kind) {
    case 'hotspot':
      return space.hotspots.includes(target) ? { kind, hotspotId: target } : null;
    case 'section':
      return (space.sections as readonly string[]).includes(target) ? { kind, section: target as SectionId } : null;
    case 'variant':
      return space.variants.includes(target) ? { kind, modelId: target } : null;
    case 'benefit': {
      const index = Number(target);
      return Number.isInteger(index) && index >= 0 && index < space.benefits ? { kind, index } : null;
    }
    case 'body-height': {
      if (!space.bodyHeight) return null;
      if (target === '') return { kind, heightCm: null };
      const cm = Number(target);
      return Number.isInteger(cm) && cm >= 100 && cm <= 240 ? { kind, heightCm: cm } : null;
    }
    case 'shoe-size':
      if (space.shoeSizes.length === 0) return null;
      if (target === '') return { kind, label: null };
      return space.shoeSizes.includes(target) ? { kind, label: target } : null;
    default:
      return null;
  }
}

/** The reply of the optional server endpoint, as the interface receives it. */
export interface GuideRemoteReply {
  /** "not-found": the model found nothing in the facts; the interface keeps the local answer. */
  readonly status: 'answered' | 'not-found';
  /** Written by the model: always shown labelled as AI, next to the facts it cites. */
  readonly answer: string;
  /** The cited statements, verbatim from the data (unknown ids are dropped on the server). */
  readonly facts: readonly Statement[];
  readonly action: GuideAction | null;
  readonly model: string;
}
