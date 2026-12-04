/**
 * Layout and interaction composition. The two templates order the same section catalogue
 * differently and give it different weight; data availability then removes what cannot be backed
 * by verified data, and the content mode trims further. Nothing here depends on a product name.
 */
import type { ProductCapabilities } from '../data/capabilities';
import type { ProductModel } from '../data/model/product';
import type {
  ContentMode,
  ExperienceKind,
  InteractionPlan,
  OmittedSection,
  SectionDisclosure,
  SectionEmphasis,
  SectionId,
  SectionPlan,
  ThemePlan,
} from './types';

interface Availability {
  readonly available: boolean;
  readonly reason: string;
}

function sectionAvailability(id: SectionId, product: ProductModel, caps: ProductCapabilities): Availability {
  const yes = (reason: string): Availability => ({ available: true, reason });
  const no = (reason: string): Availability => ({ available: false, reason });
  switch (id) {
    case 'hero':
      return caps.media.uniqueImageCount > 0 ? yes('Images officielles disponibles') : yes('Titre officiel (aucune image)');
    case 'variant-picker':
      return caps.variants.total >= 2 ? yes(`${caps.variants.total} coloris dans les données`) : no('Un seul coloris dans les données');
    case 'fit-finder':
      return caps.sizing.lookup === 'covered-label'
        ? yes('Chaque taille liste les pointures qu’elle couvre')
        : no('Aucune correspondance pointure → taille dans les données');
    case 'size-finder':
      return caps.sizing.lookup === 'body-height' ? yes('Guide officiel taille du cycliste → taille') : no('Aucun guide de taille corporelle dans les données');
    case 'benefits':
      return caps.content.benefitCount > 0 ? yes(`${caps.content.benefitCount} bénéfices officiels`) : no('Aucun bénéfice dans les données');
    case 'key-figures':
      return caps.content.attributeGroupCount > 0 ? yes(`${caps.content.attributeGroupCount} attributs structurés`) : no('Aucun attribut structuré');
    case 'anatomy':
      return product.anatomy.length > 0
        ? yes(`${product.anatomy.reduce((n, view) => n + view.hotspots.length, 0)} points annotés et vérifiés`)
        : no('Aucune annotation de composants vérifiée');
    case 'spec-explorer':
      return caps.content.featureCount >= 3 || caps.content.sizeKeyedTableCount > 0
        ? yes(`${caps.content.featureCount} fonctionnalités, ${caps.content.sizeKeyedTableCount} tableau(x) par taille`)
        : no('Moins de 3 fonctionnalités : présentées dans le récit');
    case 'materials':
      return product.variants.some((variant) => variant.composition !== null) ? yes('Composition officielle') : no('Aucune composition dans les données');
    case 'durability':
      return product.trust.labTests || product.trust.guarantee ? yes('Tests et/ou garantie officiels') : no('Aucun test ni garantie dans les données');
    case 'care':
      return product.care.symbols.length + product.care.instructions.length > 0 ? yes('Consignes d’entretien officielles') : no('Aucune consigne d’entretien');
    case 'geometry':
      return caps.media.verifiedInfographics.includes('geometry')
        ? yes('Géométrie transcrite et vérifiée depuis l’infographie officielle')
        : no('Aucune géométrie vérifiée');
    case 'accessories':
      return product.accessories.length > 0 ? yes(`${product.accessories.length} mention(s) dans le texte officiel`) : no('Aucun accessoire mentionné par le texte officiel');
    case 'repair':
      // maintenanceAdv only counts when it is not a copy of the care instructions.
      return product.trust.guarantee?.details.length ||
        (product.care.maintenance && !product.issues.some((i) => i.id === 'redundant-field:care')) ||
        product.care.storage ||
        product.trust.manual
        ? yes('Garantie détaillée, entretien, stockage ou notice')
        : no('Aucune information de réparation ou de seconde vie');
    case 'guided-questions':
      return yes('Réponses construites à partir des données, sans IA externe');
    case 'reviews':
      return product.reviews ? yes('Note agrégée officielle') : no('Aucun avis dans les données');
    case 'environment':
      return product.environment ? yes('Impact carbone officiel') : no('Aucun impact environnemental dans les données');
    case 'transparency':
      return yes('Sources, conflits et données manquantes');
  }
}

/** Section order and emphasis per template. Both templates list every section. */
const TEMPLATES: Readonly<Record<ExperienceKind, readonly (readonly [SectionId, SectionEmphasis])[]>> = {
  essential: [
    ['hero', 'primary'],
    ['variant-picker', 'primary'],
    ['fit-finder', 'primary'],
    ['size-finder', 'primary'],
    ['benefits', 'primary'],
    ['durability', 'secondary'],
    ['materials', 'secondary'],
    ['care', 'secondary'],
    ['anatomy', 'secondary'],
    ['key-figures', 'secondary'],
    ['spec-explorer', 'reference'],
    ['accessories', 'secondary'],
    ['repair', 'secondary'],
    ['geometry', 'reference'],
    ['guided-questions', 'secondary'],
    ['reviews', 'reference'],
    ['environment', 'reference'],
    ['transparency', 'reference'],
  ],
  performance: [
    ['hero', 'primary'],
    ['key-figures', 'primary'],
    ['anatomy', 'primary'],
    ['variant-picker', 'secondary'],
    ['size-finder', 'primary'],
    ['fit-finder', 'primary'],
    ['spec-explorer', 'primary'],
    ['geometry', 'reference'],
    ['benefits', 'secondary'],
    ['accessories', 'secondary'],
    ['repair', 'secondary'],
    ['durability', 'secondary'],
    ['materials', 'reference'],
    ['care', 'reference'],
    ['guided-questions', 'secondary'],
    ['reviews', 'reference'],
    ['environment', 'reference'],
    ['transparency', 'reference'],
  ],
};

/** Sections kept by the simplified reading mode: the decision path only. */
const SIMPLIFIED_SECTIONS: ReadonlySet<SectionId> = new Set(['hero', 'variant-picker', 'fit-finder', 'size-finder', 'benefits', 'guided-questions', 'transparency']);
/** Sections reserved to the expert mode (raw reference material). */
const EXPERT_ONLY_SECTIONS: ReadonlySet<SectionId> = new Set(['geometry']);

/**
 * Smart information reveal: primary sections are always visible. Expert opens everything;
 * Simplified keeps its short path open but folds reference material; Beginner folds what is not
 * primary, so the page reads in seconds and the details stay one click away.
 */
export function sectionDisclosure(emphasis: SectionEmphasis, mode: ContentMode): SectionDisclosure {
  if (emphasis === 'primary') return 'always';
  if (mode === 'expert') return 'open';
  if (mode === 'simplified') return emphasis === 'reference' ? 'collapsed' : 'open';
  return 'collapsed';
}

export function composeSections(
  kind: ExperienceKind,
  mode: ContentMode,
  product: ProductModel,
  caps: ProductCapabilities,
): { sections: SectionPlan[]; omitted: OmittedSection[] } {
  const sections: SectionPlan[] = [];
  const omitted: OmittedSection[] = [];
  for (const [id, emphasis] of TEMPLATES[kind]) {
    const availability = sectionAvailability(id, product, caps);
    if (!availability.available) {
      omitted.push({ id, reason: availability.reason });
    } else if (mode === 'simplified' && !SIMPLIFIED_SECTIONS.has(id)) {
      omitted.push({ id, reason: 'Masqué en lecture simplifiée' });
    } else if (mode !== 'expert' && EXPERT_ONLY_SECTIONS.has(id)) {
      omitted.push({ id, reason: 'Réservé au mode expert' });
    } else {
      const effective: SectionEmphasis = mode === 'expert' && emphasis === 'reference' ? 'secondary' : emphasis;
      sections.push({ id, emphasis: effective, disclosure: sectionDisclosure(effective, mode), reason: availability.reason });
    }
  }
  return { sections, omitted };
}

export function composeInteractions(product: ProductModel, caps: ProductCapabilities, mode: ContentMode): InteractionPlan[] {
  const plan = (id: InteractionPlan['id'], available: boolean, reason: string): InteractionPlan => ({ id, available, reason });
  return [
    plan('variant-picker', caps.variants.total >= 2, `${caps.variants.selectable} coloris sélectionnable(s) sur ${caps.variants.total}`),
    plan('covered-label-lookup', caps.sizing.lookup === 'covered-label', 'Pointure → taille, d’après les pointures couvertes par chaque taille'),
    plan('body-height-lookup', caps.sizing.lookup === 'body-height', 'Taille du cycliste → taille(s), d’après le texte officiel'),
    plan('anatomy-explorer', product.anatomy.length > 0 && mode !== 'simplified', 'Points annotés sur une image officielle'),
    plan('spec-explorer', caps.content.featureCount >= 3 && mode !== 'simplified', 'Fonctionnalités dépliables'),
    plan('geometry-table', caps.media.verifiedInfographics.includes('geometry') && mode === 'expert', 'Géométrie vérifiée (mode expert)'),
    plan('guided-questions', true, 'Questions guidées répondues à partir des données'),
    plan('audio-summary', true, 'Synthèse vocale du navigateur, si elle est disponible'),
    plan('reading-controls', true, 'Taille du texte et interlignage réglables'),
  ];
}

/** WCAG relative luminance of a #rrggbb colour. */
export function relativeLuminance(hex: string): number {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match?.[1]) return 0;
  const value = Number.parseInt(match[1], 16);
  const channel = (shift: number): number => {
    const c = ((value >> shift) & 0xff) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

export function composeTheme(kind: ExperienceKind, product: ProductModel): ThemePlan {
  const variant = product.variants.find((v) => v.selectable && v.color) ?? product.variants.find((v) => v.color);
  const accent = variant?.color && /^#[0-9a-f]{6}$/i.test(variant.color.value.hex) ? { hex: variant.color.value.hex, source: variant.color.source } : null;
  return {
    surface: kind === 'essential' ? 'light' : 'dark',
    accent,
    onAccent: accent && relativeLuminance(accent.hex) < 0.179 ? 'light' : 'dark',
    typography: kind === 'essential' ? 'editorial-serif' : 'technical-grotesk',
  };
}
