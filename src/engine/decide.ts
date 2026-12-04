/**
 * Essential / Performance decision: a fixed list of weighted rules over data capabilities.
 * No rule reads a product name, id or dataset id, so a new product is classified by what its data
 * contains. Ties go to Essential (the calmer, lighter experience).
 */
import type { ProductCapabilities } from '../data/capabilities';
import type { ExperienceDecision, ExperienceKind, RuleEvaluation } from './types';

interface Rule {
  readonly id: string;
  readonly label: string;
  readonly weight: number;
  readonly test: (caps: ProductCapabilities) => { fired: boolean; evidence: string };
}

const ADVANCED_LEVEL = /confirm|expert|perfectionn|compétition|avancé/i;
const ENTRY_LEVEL = /débutant|tous niveaux|initiation|découverte/i;

export const DECISION_RULES: readonly Rule[] = [
  {
    id: 'family-equipment',
    label: 'Famille « matériel » : produit technique à explorer',
    weight: 2,
    test: (c) => ({ fired: c.family === 'equipment', evidence: `famille : ${c.family}` }),
  },
  {
    id: 'family-apparel',
    label: 'Famille « habillement » : choix rapide de coloris et de taille',
    weight: -2,
    test: (c) => ({ fired: c.family === 'apparel', evidence: `famille : ${c.family}` }),
  },
  {
    id: 'deep-technical-text',
    label: 'Texte technique dense (au moins 30 lignes de fonctionnalités)',
    weight: 2,
    test: (c) => ({ fired: c.content.featureLineCount >= 30, evidence: `${c.content.featureLineCount} lignes` }),
  },
  {
    id: 'short-text',
    label: 'Texte court (10 lignes de fonctionnalités ou moins)',
    weight: -1,
    test: (c) => ({ fired: c.content.featureLineCount <= 10, evidence: `${c.content.featureLineCount} lignes` }),
  },
  {
    id: 'size-dependent-specs',
    label: 'Caractéristiques qui varient selon la taille (au moins 2 tableaux)',
    weight: 1,
    test: (c) => ({ fired: c.content.sizeKeyedTableCount >= 2, evidence: `${c.content.sizeKeyedTableCount} tableau(x)` }),
  },
  {
    id: 'body-measurement-sizing',
    label: 'Taille choisie selon une mesure du corps',
    weight: 1,
    test: (c) => ({ fired: c.sizing.lookup === 'body-height', evidence: `recherche : ${c.sizing.lookup}` }),
  },
  {
    id: 'label-sizing',
    label: 'Taille choisie par simple correspondance d’étiquette',
    weight: -1,
    test: (c) => ({ fired: c.sizing.lookup === 'covered-label', evidence: `recherche : ${c.sizing.lookup}` }),
  },
  {
    id: 'technical-documentation',
    label: 'Notice ou limite d’usage fournie',
    weight: 1,
    test: (c) => ({
      fired: c.documentation.hasManual || c.documentation.hasUsageRestriction,
      evidence: `notice : ${c.documentation.hasManual ? 'oui' : 'non'}, limite : ${c.documentation.hasUsageRestriction ? 'oui' : 'non'}`,
    }),
  },
  {
    id: 'component-imagery',
    label: 'Gros plans de composants annotés (au moins 3)',
    weight: 1,
    test: (c) => ({ fired: c.media.detailImageCount >= 3, evidence: `${c.media.detailImageCount} gros plan(s)` }),
  },
  {
    id: 'advanced-audience',
    label: 'Public déclaré confirmé ou expert',
    weight: 1,
    test: (c) => {
      const levels = c.audience.practiceLevels;
      return { fired: levels.some((l) => ADVANCED_LEVEL.test(l)), evidence: levels.join(', ') || 'non renseigné' };
    },
  },
  {
    id: 'entry-audience',
    label: 'Public déclaré débutant ou tous niveaux',
    weight: -1,
    test: (c) => {
      const levels = c.audience.practiceLevels;
      return { fired: levels.some((l) => ENTRY_LEVEL.test(l)), evidence: levels.join(', ') || 'non renseigné' };
    },
  },
  {
    id: 'variant-choice',
    label: 'Plusieurs coloris proposés : le choix visuel est central',
    weight: -1,
    test: (c) => ({ fired: c.variants.total >= 3, evidence: `${c.variants.total} coloris` }),
  },
];

export const DECISION_THRESHOLD = 0;

export function decideExperience(caps: ProductCapabilities, forced?: ExperienceKind): ExperienceDecision {
  const rules: RuleEvaluation[] = DECISION_RULES.map((rule) => {
    const { fired, evidence } = rule.test(caps);
    return { id: rule.id, label: rule.label, fired, weight: rule.weight, evidence };
  });
  const score = rules.reduce((sum, rule) => sum + (rule.fired ? rule.weight : 0), 0);
  const computed: ExperienceKind = score > DECISION_THRESHOLD ? 'performance' : 'essential';
  return { kind: forced ?? computed, score, threshold: DECISION_THRESHOLD, rules, overridden: forced !== undefined && forced !== computed };
}
