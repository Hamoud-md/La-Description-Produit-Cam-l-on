/**
 * Claims, infographics and data issues (decision 6).
 *
 * A claim is one stated value with its stated context and its source. Claims are never merged,
 * corrected or ranked here: conflicts are reported as issues and every value stays available.
 */
import type { Enrichment } from '../annotations/schema';
import { ANNOTATION_FILES } from '../annotations/schema';
import { parseDecimal, parseQuantity } from '../parse/text';
import type {
  AttributeGroup,
  Benefit,
  BodyRange,
  Claim,
  ClimateImpact,
  DataIssue,
  Infographic,
  QuantityRange,
  SizeKeyedTable,
  Variant,
} from '../model/product';
import { official, type AnnotationSource } from '../model/provenance';

const formatNumber = (value: number): string => String(Math.round(value * 1000) / 1000).replace('.', ',');
const formatRange = (range: QuantityRange): string => `${formatNumber(range.min)}–${formatNumber(range.max)} ${range.unit}`;

/** Converts a mass to kilograms, or null for any other unit. */
function toKg(value: number, unit: string): number | null {
  if (unit === 'kg') return value;
  if (unit === 'g') return value / 1000;
  return null;
}

const WEIGHT_IN_SIZE = /poids[^.]*?(\d+(?:[.,]\d+)?)\s*kg\s+en taille\s+([A-Z0-9]+)/i;

export interface WeightClaimInput {
  readonly dataset: string;
  readonly communicationWeight: string | undefined;
  readonly attributes: readonly AttributeGroup[];
  readonly benefits: readonly Benefit[];
  readonly tables: readonly SizeKeyedTable[];
  readonly variants: readonly Variant[];
}

export function collectWeightClaims(input: WeightClaimInput): Claim[] {
  const claims: Claim[] = [];
  if (input.communicationWeight) {
    const quantity = parseQuantity(input.communicationWeight);
    claims.push({
      value: input.communicationWeight,
      normalized: quantity ? toKg(quantity.value, quantity.unit) : null,
      scope: null,
      context: 'Poids de communication (champ communicationWeight)',
      source: { kind: 'official', dataset: input.dataset, path: '$.communicationWeight' },
    });
  }
  for (const group of input.attributes) {
    if (!/^poids/i.test(group.type)) continue;
    for (const value of group.values) {
      const quantity = parseQuantity(value.value);
      claims.push({
        value: value.value,
        normalized: quantity ? toKg(quantity.value, quantity.unit) : null,
        scope: null,
        context: `Attribut « ${group.type} »`,
        source: value.source,
      });
    }
  }
  for (const benefit of input.benefits) {
    const match = WEIGHT_IN_SIZE.exec(benefit.text);
    if (!match?.[1] || !match[2]) continue;
    claims.push({
      value: benefit.text,
      normalized: parseDecimal(match[1]),
      scope: match[2],
      context: `Avantage « ${benefit.label} »`,
      source: benefit.source,
    });
  }
  for (const table of input.tables) {
    for (const row of table.rows) {
      const kg = row.quantity ? toKg(row.quantity.value, row.quantity.unit) : null;
      if (kg === null) continue;
      for (const size of row.sizes) {
        claims.push({
          value: row.raw,
          normalized: kg,
          scope: size,
          context: `Fonctionnalité « ${table.featureTitle} »${table.caption ? ` — ${table.caption}` : ''}`,
          source: row.source,
        });
      }
    }
  }
  for (const variant of input.variants) {
    for (const size of variant.sizes) {
      if (!size.weight) continue;
      claims.push({
        value: `${size.weight.value.value} ${size.weight.value.unit}`,
        normalized: toKg(size.weight.value.value, size.weight.value.unit),
        scope: size.label,
        context: `Poids du SKU ${size.skuCode} (coloris ${variant.color?.value.label ?? variant.modelId})`,
        source: size.weight.source,
      });
    }
  }
  return claims;
}

const distinct = (values: readonly (number | null)[]): number[] =>
  [...new Set(values.filter((value): value is number => value !== null).map((value) => Math.round(value * 1000) / 1000))];

/** Conflict when one size scope holds several values, or unscoped values disagree. */
export function weightConflict(claims: readonly Claim[]): DataIssue | null {
  const numeric = (claim: Claim): number | null => (typeof claim.normalized === 'number' ? claim.normalized : null);
  const scopes = new Map<string, Claim[]>();
  for (const claim of claims) {
    if (claim.scope === null) continue;
    scopes.set(claim.scope, [...(scopes.get(claim.scope) ?? []), claim]);
  }
  const divergentScopes = [...scopes].filter(([, scoped]) => distinct(scoped.map(numeric)).length > 1).map(([scope]) => scope);
  const unscoped = distinct(claims.filter((claim) => claim.scope === null).map(numeric));
  if (divergentScopes.length === 0 && unscoped.length <= 1) return null;
  const parts: string[] = [];
  if (divergentScopes.length > 0) parts.push(`valeurs différentes pour la taille ${divergentScopes.join(', ')}`);
  if (unscoped.length > 1) parts.push(`valeurs sans taille précisée : ${unscoped.map((v) => `${formatNumber(v)} kg`).join(', ')}`);
  return {
    id: 'conflict:weight',
    kind: 'conflict',
    severity: 'warning',
    topic: 'Poids',
    message: `Les sources officielles indiquent des poids divergents (${parts.join(' ; ')}). Toutes les valeurs sont conservées avec leur contexte et leur source ; aucune n'est retenue par défaut.`,
    claims,
  };
}

function cellNumbers(verbatim: string): number[] {
  return verbatim.split('/').map((part) => parseDecimal(part) ?? Number.NaN);
}

/** Attaches the transcribed infographics whose image belongs to this product. */
export function attachInfographics(enrichment: Enrichment, imageResourceIds: ReadonlySet<string>): Infographic[] {
  return enrichment.infographics.entries
    .filter((entry) => imageResourceIds.has(entry.imageResourceId))
    .map((entry) => ({
      id: entry.id,
      kind: entry.kind,
      imageResourceId: entry.imageResourceId,
      imageUrl: entry.imageUrl,
      columns: entry.columns,
      rows: entry.rows.map((row) => ({
        key: row.key,
        labelVerbatim: row.labelVerbatim,
        labelFr: row.labelFr,
        unit: row.unit,
        cells: row.cells.map((verbatim, index) => ({ column: entry.columns[index] ?? `#${index}`, verbatim, numbers: cellNumbers(verbatim) })),
      })),
      verification: entry.verification,
      observations: entry.observations,
      source: { kind: 'annotation', file: ANNOTATION_FILES.infographics, entry: entry.id, method: 'manual-transcription' },
    }));
}

export function collectBodyRangeClaims(bodyRanges: readonly BodyRange[], infographics: readonly Infographic[]): Claim[] {
  const claims: Claim[] = bodyRanges.map((entry) => ({
    value: entry.source.kind === 'official' && entry.source.line ? entry.source.line : formatRange(entry.range),
    normalized: entry.range,
    scope: entry.size,
    context: 'Texte officiel (référence d’affichage)',
    source: entry.source,
  }));
  for (const chart of infographics.filter((item) => item.kind === 'size-chart')) {
    const row = chart.rows.find((candidate) => candidate.key === 'SIZE');
    if (!row) continue;
    for (const cell of row.cells) {
      const [min, max] = cell.numbers;
      const valid = cell.numbers.length === 2 && min !== undefined && max !== undefined && Number.isFinite(min) && Number.isFinite(max);
      const source: AnnotationSource = { ...(chart.source as AnnotationSource), path: `rows[SIZE].cells[${cell.column}]` };
      claims.push({
        value: cell.verbatim,
        normalized: valid ? { min, max, unit: row.unit } : null,
        scope: cell.column,
        context: `Infographie officielle ${chart.imageResourceId} (transcription manuelle vérifiée)`,
        source,
      });
    }
  }
  return claims;
}

const sameRange = (a: QuantityRange, b: QuantityRange): boolean => a.min === b.min && a.max === b.max && a.unit === b.unit;

export function bodyRangeConflict(claims: readonly Claim[]): DataIssue | null {
  const reference = claims.filter((claim) => claim.source.kind === 'official');
  const others = claims.filter((claim) => claim.source.kind !== 'official');
  const divergent = new Set<string>();
  for (const other of others) {
    const ref = reference.find((claim) => claim.scope === other.scope);
    if (!ref || typeof ref.normalized !== 'object' || ref.normalized === null) continue;
    if (typeof other.normalized !== 'object' || other.normalized === null || !sameRange(ref.normalized, other.normalized)) {
      divergent.add(other.scope ?? '?');
    }
  }
  if (divergent.size === 0) return null;
  return {
    id: 'conflict:body-height-ranges',
    kind: 'conflict',
    severity: 'warning',
    topic: 'Guide des tailles',
    message: `Les plages de taille du cycliste diffèrent entre le texte officiel et l'infographie officielle pour : ${[...divergent].join(', ')}. Le texte officiel sert de référence d'affichage ; l'écart doit être signalé.`,
    claims,
  };
}

export function coverageGapIssue(uncoveredSizes: readonly string[]): DataIssue | null {
  if (uncoveredSizes.length === 0) return null;
  return {
    id: 'coverage-gap:size-guide',
    kind: 'coverage-gap',
    severity: 'warning',
    topic: 'Guide des tailles',
    message: `Taille(s) référencée(s) sans plage dans le guide officiel : ${uncoveredSizes.join(', ')}. Aucune correspondance ne doit être proposée pour ces tailles.`,
    claims: [],
  };
}

export function climateIssue(dataset: string, climate: ClimateImpact | null): DataIssue | null {
  if (!climate || climate.isBreakdownComplete) return null;
  const claims: Claim[] = [
    { value: String(climate.total), normalized: climate.total, scope: null, context: 'Total déclaré', source: official(dataset, '$.climateImpactKgCO2e.total') },
    ...climate.components.map((component) => ({
      value: String(component.value),
      normalized: component.value,
      scope: null,
      context: `Composante « ${component.key} »`,
      source: official(dataset, `$.climateImpactKgCO2e.${component.key}`),
    })),
  ];
  return {
    id: 'inconsistent-total:climate-impact',
    kind: 'inconsistent-total',
    severity: 'warning',
    topic: 'Impact climat',
    message: `La somme des composantes (${formatNumber(climate.componentsSum)} kg CO2e) ne correspond pas au total déclaré (${formatNumber(climate.total)} kg CO2e). La décomposition ne doit pas être présentée comme complète.`,
    claims,
  };
}
