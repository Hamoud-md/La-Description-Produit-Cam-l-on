/** Normalization of narrative, technical and trust content (everything except variants). */
import { parseComposition, parseGuarantee } from '../parse/fields';
import { parseQuantity, parseRange, parseSizeKeyedLine, toLines } from '../parse/text';
import type {
  AttributeGroup,
  Benefit,
  ClimateImpact,
  Composition,
  Feature,
  Guarantee,
  SizeKeyedRow,
  SizeKeyedTable,
  TextBlock,
} from '../model/product';
import { jsonPath, official, sourced, type SourceRef, type Sourced } from '../model/provenance';
import type { RawSupermodel } from '../raw/schema';

export function textBlock(text: string | undefined, source: SourceRef): TextBlock | null {
  if (text === undefined || text.trim() === '') return null;
  return { text, lines: toLines(text), source };
}

const NOT_APPLICABLE = /^non concern/i;

export function normalizeAttributes(
  dataset: string,
  raw: RawSupermodel,
): { groups: AttributeGroup[]; notApplicable: Sourced<string>[] } {
  const groups = new Map<string, Sourced<string>[]>();
  const notApplicable: Sourced<string>[] = [];
  (raw.structurationValues ?? []).forEach((entry, index) => {
    const source = official(dataset, jsonPath('structurationValues', index));
    const type = entry.structurationTypeLabel.trim();
    const value = entry.structurationValueLabel.trim();
    if (NOT_APPLICABLE.test(value)) {
      notApplicable.push(sourced(type, source));
      return;
    }
    const values = groups.get(type) ?? [];
    values.push(sourced(value, source));
    groups.set(type, values);
  });
  return { groups: [...groups].map(([type, values]) => ({ type, values })), notApplicable };
}

export function normalizeBenefits(dataset: string, raw: RawSupermodel): Benefit[] {
  return (raw.productBenefits ?? []).map((benefit, index) => ({
    label: benefit.productBenefitLabel,
    text: benefit.productBenefitValue,
    pictogramId: benefit.productBenefitPicto ?? null,
    source: official(dataset, jsonPath('productBenefits', index)),
  }));
}

export function normalizeFeatures(dataset: string, raw: RawSupermodel): Feature[] {
  return (raw.functionalities ?? []).map((feature, index) => {
    const source = official(dataset, jsonPath('functionalities', index));
    const bodySource = official(dataset, jsonPath('functionalities', index, 'functionalityValue'));
    return {
      title: feature.functionalityTitle,
      body: textBlock(feature.functionalityValue, bodySource) ?? { text: '', lines: [], source: bodySource },
      source,
    };
  });
}

/**
 * Extracts runs of size-keyed lines ("XS - 400 mm", "M/L : 172,5 mm") from feature texts.
 * The caption is the nearest preceding line that is not size-keyed, kept verbatim.
 */
export function extractSizeKeyedTables(features: readonly Feature[]): SizeKeyedTable[] {
  const tables: SizeKeyedTable[] = [];
  for (const feature of features) {
    let caption: string | null = null;
    let rows: SizeKeyedRow[] = [];
    const flush = (): void => {
      if (rows.length > 0) tables.push({ featureTitle: feature.title, caption, rows });
      rows = [];
    };
    for (const line of feature.body.lines) {
      const parsed = parseSizeKeyedLine(line);
      if (!parsed) {
        flush();
        caption = line;
        continue;
      }
      const range = parseRange(parsed.value);
      const base = feature.body.source.kind === 'official' ? feature.body.source : null;
      rows.push({
        sizes: parsed.sizes,
        raw: line,
        range,
        quantity: range ? null : parseQuantity(parsed.value),
        source: base ? official(base.dataset, base.path, line) : feature.body.source,
      });
    }
    flush();
  }
  return tables;
}

export function normalizeComposition(dataset: string, raw: string | undefined, modelIndex: number): Composition | null {
  if (raw === undefined || raw.trim() === '') return null;
  return { raw, parts: parseComposition(raw), source: official(dataset, jsonPath('models', modelIndex, 'composition')) };
}

export function normalizeGuarantee(dataset: string, raw: RawSupermodel): Guarantee | null {
  if (raw.guarantee === undefined || raw.guarantee.trim() === '') return null;
  const parsed = parseGuarantee(raw.guarantee);
  return {
    raw: raw.guarantee,
    leadingNumber: parsed.leadingNumber,
    unitStated: false,
    details: parsed.details,
    source: official(dataset, '$.guarantee'),
  };
}

const CLIMATE_COMPONENTS = ['production', 'transport', 'use', 'endOfLife'] as const;

export function normalizeClimate(dataset: string, raw: RawSupermodel): ClimateImpact | null {
  const climate = raw.climateImpactKgCO2e;
  if (!climate) return null;
  const total = Number(climate.total);
  if (!Number.isFinite(total)) return null;
  const components = CLIMATE_COMPONENTS.flatMap((key) => {
    const value = climate[key];
    const parsed = value === undefined ? Number.NaN : Number(value);
    return Number.isFinite(parsed) ? [{ key, value: parsed }] : [];
  });
  const componentsSum = components.reduce((sum, component) => sum + component.value, 0);
  return {
    unit: 'kg CO2e',
    total,
    components,
    componentsSum,
    isBreakdownComplete: Math.abs(componentsSum - total) <= 1e-6 * Math.max(1, Math.abs(total)),
    source: official(dataset, '$.climateImpactKgCO2e'),
  };
}
