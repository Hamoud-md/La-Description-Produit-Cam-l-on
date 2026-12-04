/**
 * Deterministic content engine: the same product and mode always give the same text.
 * It selects, orders and quotes official text; it never paraphrases a product fact. Derived
 * sentences (counts, lookups, comparisons) are computed from official values and carry their
 * sources; editorial sentences are limited to definitions and "information not available" notices.
 */
import type { Claim, DataIssue, ProductModel } from '../../data/model/product';
import type { SourceRef } from '../../data/model/provenance';
import type { ContentMode, GuidedAnswer, KeyFigure, ProductContent, Statement } from '../types';
import { buildGlossary } from './glossary';

const official = (text: string, source: SourceRef): Statement => ({ text, origin: 'official', sources: [source] });
const derived = (text: string, sources: readonly SourceRef[]): Statement => ({ text, origin: 'derived', sources });
const editorial = (text: string): Statement => ({ text, origin: 'editorial', sources: [] });

/** French decimal formatting without locale data, so output is identical in every runtime. */
export function formatNumber(value: number, maxDecimals = 2): string {
  const rounded = Number(value.toFixed(maxDecimals));
  return String(rounded).replace('.', ',');
}

/** First sentence of a text, verbatim (a prefix of the official string). */
export function firstSentence(text: string): string {
  const line = text.split('\n').map((l) => l.trim()).find((l) => l.length > 0) ?? '';
  const match = /^.+?[.!?](?=\s|$)/.exec(line);
  return (match ? match[0] : line).trim();
}

/** Collapses runs of spaces for display; the official text keeps its own spacing. */
const tidy = (text: string): string => text.replace(/[ \t]+/g, ' ').replace(/ ([,.])/g, '$1').trim();

function issue(product: ProductModel, id: string): DataIssue | undefined {
  return product.issues.find((candidate) => candidate.id === id);
}

function distinctClaimValues(claims: readonly Claim[]): Claim[] {
  const seen = new Set<string>();
  return claims.filter((claim) => {
    const key = `${claim.scope ?? '*'}|${claim.value}|${claim.context.replace(/SKU \d+ \(coloris [^)]+\)/, 'SKU')}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ─── Key figures ────────────────────────────────────────────────────────────────────────────

const PRACTICE_LEVEL = 'niveau de pratique';

export function buildKeyFigures(product: ProductModel, mode: ContentMode): KeyFigure[] {
  const weightConflict = issue(product, 'conflict:weight');
  const figures = product.attributes
    .filter((group) => group.type !== PRACTICE_LEVEL)
    .map((group): KeyFigure => {
      const isWeight = /^poids/i.test(group.type);
      if (isWeight && weightConflict) {
        return {
          label: group.type.replace(/\s*\(en [^)]+\)/, ''),
          value: 'Plusieurs valeurs officielles',
          status: 'conflict',
          sources: [...group.values.map((v) => v.source), ...weightConflict.claims.map((c) => c.source)],
        };
      }
      return {
        label: group.type.replace(/\s*\(en [^)]+\)/, ''),
        value: group.values.map((v) => v.value.trim()).join(' · '),
        status: 'verified',
        sources: group.values.map((v) => v.source),
      };
    });
  // Conflicts first (a contested value must never be hidden by the limit), then quantities.
  const rank = (f: KeyFigure): number => (f.status === 'conflict' ? 2 : /\d/.test(f.value) ? 1 : 0);
  const ranked = [...figures].sort((a, b) => rank(b) - rank(a));
  const limit = mode === 'expert' ? ranked.length : mode === 'beginner' ? 6 : 3;
  return ranked.slice(0, limit);
}

// ─── Summary ────────────────────────────────────────────────────────────────────────────────

function sizingStatement(product: ProductModel): Statement | null {
  const { sizing } = product;
  if (sizing.lookup === 'covered-label') {
    const covered = sizing.options.flatMap((option) => option.covers).map(Number).filter(Number.isFinite);
    if (covered.length === 0) return null;
    const label = sizing.groupLabels[0] ?? 'taille';
    return derived(
      `${sizing.options.length} tailles couvrent la ${label} de ${Math.min(...covered)} à ${Math.max(...covered)}.`,
      [],
    );
  }
  if (sizing.lookup === 'body-height' && sizing.bodyRanges.length > 0) {
    const min = Math.min(...sizing.bodyRanges.map((r) => r.range.min));
    const max = Math.max(...sizing.bodyRanges.map((r) => r.range.max));
    return derived(
      `Le guide officiel couvre les cyclistes de ${min} à ${max} ${sizing.bodyRanges[0]?.range.unit ?? 'cm'}.`,
      sizing.bodyRanges.map((r) => r.source),
    );
  }
  return null;
}

function variantStatement(product: ProductModel): Statement | null {
  if (product.variants.length < 2) return null;
  const selectable = product.variants.filter((v) => v.selectable);
  const names = selectable.map((v) => v.color?.value.label ?? v.label.value).join(', ');
  const text =
    selectable.length === product.variants.length
      ? `${product.variants.length} coloris : ${names}.`
      : `${selectable.length} coloris sélectionnable(s) sur ${product.variants.length} (${names}) ; les autres sont présentés à titre informatif.`;
  return derived(text, product.variants.map((v) => v.label.source));
}

function weightStatement(product: ProductModel): Statement | null {
  const claims = product.facts.weightClaims;
  if (claims.length === 0) return null;
  const values = claims.map((c) => c.normalized).filter((n): n is number => typeof n === 'number');
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const unique = new Set(values).size;
  if (unique === 1) return derived(`Poids indiqué : ${formatNumber(min * (min < 1 ? 1000 : 1), 3)} ${min < 1 ? 'g' : 'kg'}.`, claims.map((c) => c.source));
  const unit = max < 1 ? 'g' : 'kg';
  const scale = unit === 'g' ? 1000 : 1;
  const conflict = issue(product, 'conflict:weight');
  return derived(
    conflict
      ? `Les sources officielles donnent ${unique} poids différents, de ${formatNumber(min * scale)} à ${formatNumber(max * scale)} ${unit} : aucune valeur n’est retenue par défaut.`
      : `Poids selon la taille : de ${formatNumber(min * scale)} à ${formatNumber(max * scale)} ${unit}.`,
    claims.map((c) => c.source),
  );
}

function buildSummary(product: ProductModel, mode: ContentMode): Statement[] {
  const out: Statement[] = [];
  const { designedFor, catchline } = product.narrative;
  const levels = product.audience.practiceLevels;
  const levelStatement = levels.length
    ? derived(`Niveau de pratique indiqué : ${levels.map((l) => l.value).join(', ')}.`, levels.map((l) => l.source))
    : null;

  if (mode === 'simplified') {
    if (designedFor) out.push(official(tidy(firstSentence(designedFor.text)), designedFor.source));
    if (levelStatement) out.push(levelStatement);
    const sizing = sizingStatement(product);
    if (sizing) out.push(sizing);
    const variants = variantStatement(product);
    if (variants) out.push(variants);
    return out;
  }

  if (designedFor) out.push(official(tidy(designedFor.text), designedFor.source));
  if (mode === 'expert' && catchline) {
    for (const line of catchline.lines.slice(1)) out.push(official(tidy(line), catchline.source));
  }
  if (levelStatement) out.push(levelStatement);
  for (const benefit of product.benefits) {
    const text = mode === 'beginner' ? firstSentence(benefit.text) : benefit.text;
    out.push(official(`${benefit.label.charAt(0).toUpperCase()}${benefit.label.slice(1)} — ${tidy(text)}`, benefit.source));
  }
  const sizing = sizingStatement(product);
  if (sizing) out.push(sizing);
  const variants = variantStatement(product);
  if (variants) out.push(variants);
  if (mode === 'expert') {
    const weight = weightStatement(product);
    if (weight) out.push(weight);
    const warnings = product.issues.filter((i) => i.severity === 'warning').length;
    if (warnings > 0) out.push(derived(`${warnings} point(s) de vigilance sur les données sont détaillés dans la section Transparence.`, []));
  }
  return out;
}

// ─── Guided questions ───────────────────────────────────────────────────────────────────────

function answer(id: string, question: string, statements: Statement[], partial = false): GuidedAnswer {
  const hasFacts = statements.some((s) => s.origin !== 'editorial');
  return { id, question, status: !hasFacts ? 'unavailable' : partial ? 'partial' : 'answered', statements };
}

function fitAnswer(product: ProductModel): GuidedAnswer {
  const { sizing } = product;
  const s: Statement[] = [];
  if (sizing.lookup === 'covered-label') {
    for (const option of sizing.options) {
      s.push(derived(`Taille ${option.label} : ${sizing.groupLabels[0] ?? 'tailles'} ${option.covers.join(', ')}.`, []));
    }
    return answer('fit', 'Quelle taille choisir ?', s);
  }
  if (sizing.lookup === 'body-height') {
    for (const range of sizing.bodyRanges) {
      s.push(derived(`Taille ${range.size} : ${range.range.min} à ${range.range.max} ${range.range.unit}.`, [range.source]));
    }
    for (const advice of sizing.advice) s.push(official(tidy(advice.value), advice.source));
    const conflict = issue(product, 'conflict:body-height-ranges');
    if (conflict) s.push(derived(conflict.message, conflict.claims.map((c) => c.source)));
    if (sizing.uncoveredSizes.length > 0) {
      s.push(derived(`La taille ${sizing.uncoveredSizes.join(', ')} est vendue mais absente du guide : aucune correspondance n’est proposée.`, []));
    }
    return answer('fit', 'Quelle taille choisir ?', s, Boolean(conflict) || sizing.uncoveredSizes.length > 0);
  }
  return answer('fit', 'Quelle taille choisir ?', [editorial('Les données ne contiennent pas de guide des tailles.')]);
}

function usageAnswer(product: ProductModel): GuidedAnswer {
  const s: Statement[] = [];
  const { designedFor } = product.narrative;
  if (designedFor) s.push(official(tidy(designedFor.text), designedFor.source));
  const levels = product.audience.practiceLevels;
  if (levels.length) s.push(derived(`Niveau de pratique indiqué : ${levels.map((l) => l.value).join(', ')}.`, levels.map((l) => l.source)));
  if (product.trust.usageRestriction) s.push(official(tidy(product.trust.usageRestriction.text), product.trust.usageRestriction.source));
  const sports = product.audience.sports;
  if (sports.length > 3) {
    s.push(derived(`Les métadonnées de classement citent ${sports.length} sports ; ce ne sont pas des usages validés par le texte.`, sports.map((x) => x.source)));
  }
  return answer('usage', 'Pour qui et pour quel usage ?', s);
}

function weightAnswer(product: ProductModel): GuidedAnswer {
  const claims = distinctClaimValues(product.facts.weightClaims);
  if (claims.length === 0) return answer('weight', 'Combien pèse-t-il ?', [editorial('Aucun poids n’est indiqué dans les données.')]);
  const conflict = issue(product, 'conflict:weight');
  const s: Statement[] = [];
  if (conflict) s.push(derived(conflict.message, []));
  for (const claim of claims) {
    const value = typeof claim.normalized === 'number' ? `${formatNumber(claim.normalized, 3)} kg` : claim.value;
    s.push(derived(`${value}${claim.scope ? ` (taille ${claim.scope})` : ''} — ${claim.context}`, [claim.source]));
  }
  return answer('weight', 'Combien pèse-t-il ?', s, Boolean(conflict));
}

function careAnswer(product: ProductModel): GuidedAnswer {
  const s: Statement[] = [];
  for (const instruction of product.care.instructions) s.push(official(tidy(instruction.value), instruction.source));
  // maintenanceAdv duplicates careInstructions in both datasets: show it only when it adds text.
  if (product.care.maintenance && !issue(product, 'redundant-field:care')) {
    for (const line of product.care.maintenance.lines) s.push(official(tidy(line), product.care.maintenance.source));
  }
  if (product.care.storage) for (const line of product.care.storage.lines) s.push(official(tidy(line), product.care.storage.source));
  for (const symbol of product.care.symbols) s.push(official(tidy(symbol.value), symbol.source));
  const maintenanceFeature = product.features.find((f) => /entretien/i.test(f.title));
  if (maintenanceFeature) s.push(official(tidy(firstSentence(maintenanceFeature.body.text)), maintenanceFeature.body.source));
  return answer('care', 'Comment l’entretenir ?', s.length ? s : [editorial('Aucune consigne d’entretien dans les données.')]);
}

function durabilityAnswer(product: ProductModel): GuidedAnswer {
  const s: Statement[] = [];
  const { guarantee, labTests, manual } = product.trust;
  if (guarantee) {
    if (guarantee.details.length > 0) for (const d of guarantee.details) s.push(official(tidy(d), guarantee.source));
    else s.push(derived(`Le champ garantie indique « ${guarantee.raw.trim()} » sans préciser l’unité : elle n’est pas interprétée.`, [guarantee.source]));
  }
  if (labTests) s.push(official(tidy(labTests.lines[0] ?? labTests.text), labTests.source));
  if (manual) s.push(derived('Une notice officielle (PDF) est fournie.', [manual.source]));
  for (const mention of product.accessories.filter((a) => a.kind === 'reference')) {
    s.push(official(`${mention.label} : « ${mention.excerpt.value} »`, mention.excerpt.source));
  }
  s.push(editorial('Les données ne contiennent ni catalogue de pièces détachées exploitable, ni disponibilité d’atelier : ces informations ne sont pas affichées.'));
  return answer('durability', 'Est-il durable et réparable ?', s, true);
}

function reviewsAnswer(product: ProductModel): GuidedAnswer {
  const s: Statement[] = [];
  if (product.reviews) {
    s.push(derived(`Note moyenne ${formatNumber(product.reviews.rating)} sur ${product.reviews.count} avis (échelle non précisée dans les données).`, [product.reviews.source]));
  }
  s.push(editorial('Aucun avis rédigé n’est fourni : MORPH ne peut ni trier, ni résumer des commentaires clients.'));
  return answer('reviews', 'Qu’en pensent les clients ?', s, true);
}

function environmentAnswer(product: ProductModel): GuidedAnswer {
  const env = product.environment;
  if (!env) return answer('environment', 'Quel est son impact environnemental ?', [editorial('Aucun impact environnemental dans les données.')]);
  const s: Statement[] = [derived(`Impact carbone déclaré : ${formatNumber(env.total, 3)} ${env.unit}.`, [env.source])];
  const inconsistent = product.issues.find((i) => i.kind === 'inconsistent-total' && i.claims.length > 0);
  if (!env.isBreakdownComplete) s.push(derived(inconsistent?.message ?? 'La décomposition fournie est incomplète.', [env.source]));
  return answer('environment', 'Quel est son impact environnemental ?', s, !env.isBreakdownComplete);
}

function accessoriesAnswer(product: ProductModel): GuidedAnswer {
  if (product.accessories.length === 0) {
    return answer('accessories', 'Avec quels accessoires ?', [editorial('Le texte officiel ne mentionne aucun accessoire : aucune suggestion n’est faite.')]);
  }
  return answer(
    'accessories',
    'Avec quels accessoires ?',
    product.accessories.map((a) => official(`${a.label}${a.reference ? ` (réf. ${a.reference})` : ''} : « ${a.excerpt.value} »`, a.excerpt.source)),
  );
}

function availabilityAnswer(product: ProductModel): GuidedAnswer {
  const s: Statement[] = product.variants.map((variant) => {
    const name = variant.color?.value.label ?? variant.label.value;
    const status = variant.selectable ? 'sélectionnable' : 'non sélectionnable';
    const note = variant.notices[0]?.message;
    return derived(`${name.charAt(0).toUpperCase()}${name.slice(1)} : ${status}${note && !variant.selectable ? ` — ${note}` : ''}`, [variant.label.source]);
  });
  s.push(derived(`Prix masqués par défaut. ${product.commercial.captureLabel}`, []));
  return answer('availability', 'Quels coloris et tailles sont proposés ?', s);
}

export function buildQuestions(product: ProductModel): GuidedAnswer[] {
  return [
    fitAnswer(product),
    usageAnswer(product),
    availabilityAnswer(product),
    weightAnswer(product),
    careAnswer(product),
    durabilityAnswer(product),
    accessoriesAnswer(product),
    reviewsAnswer(product),
    environmentAnswer(product),
  ];
}

// ─── Assembly ───────────────────────────────────────────────────────────────────────────────

export function buildContent(product: ProductModel, mode: ContentMode): ProductContent {
  const catchline = product.narrative.catchline;
  const headline: Statement = catchline
    ? official(tidy(catchline.lines[0] ?? catchline.text), catchline.source)
    : official(product.identity.title.value, product.identity.title.source);
  const summary = buildSummary(product, mode);
  const keyFigures = buildKeyFigures(product, mode);
  const audioScript = [
    product.identity.title.value,
    headline.text,
    ...summary.map((s) => s.text),
    ...keyFigures.map((f) => (f.status === 'conflict' ? `${f.label} : plusieurs valeurs officielles différentes, détaillées à l’écran.` : `${f.label} : ${f.value}.`)),
  ];
  return {
    mode,
    headline,
    summary,
    keyFigures,
    glossary: mode === 'simplified' ? [] : buildGlossary(product),
    questions: buildQuestions(product),
    audioScript,
  };
}
