/**
 * Sizing data and pure lookups.
 *
 * Decision 3: the display reference for body ranges is the official TEXT. Transcribed images
 * only produce competing claims (see claims.ts). Lookups never recommend a single size: they
 * return every range that contains the input, and say explicitly when nothing matches.
 */
import type { BodyRange, Feature, SizeKeyedTable, Sizing, Variant } from '../model/product';
import { sourced, type Sourced } from '../model/provenance';
import { parseSizeKeyedLine } from '../parse/text';

/** A table is a body-height guide when every row is a range expressed in centimetres. */
export function isBodyHeightTable(table: SizeKeyedTable): boolean {
  return table.rows.length > 0 && table.rows.every((row) => row.range?.unit === 'cm');
}

export function extractBodyRanges(tables: readonly SizeKeyedTable[]): BodyRange[] {
  return tables.filter(isBodyHeightTable).flatMap((table) =>
    table.rows.flatMap((row) => (row.range ? row.sizes.map((size) => ({ size, range: row.range!, source: row.source })) : [])),
  );
}

/** Verbatim, non size-keyed lines of the features that hold a body-height guide. */
export function extractSizeAdvice(features: readonly Feature[], tables: readonly SizeKeyedTable[]): Sourced<string>[] {
  const guideFeatures = new Set(tables.filter(isBodyHeightTable).map((table) => table.featureTitle));
  return features
    .filter((feature) => guideFeatures.has(feature.title))
    .flatMap((feature) =>
      feature.body.lines
        .filter((line) => parseSizeKeyedLine(line) === null)
        .map((line) => {
          const base = feature.body.source;
          return sourced(line, base.kind === 'official' ? { ...base, line } : base);
        }),
    );
}

/** Size labels known to a guide, including aliases such as "2XL" listed in `covers`. */
function isCovered(option: { label: string; covers: readonly string[] }, covered: ReadonlySet<string>): boolean {
  return covered.has(option.label) || option.covers.some((alias) => covered.has(alias));
}

export function buildSizing(variants: readonly Variant[], bodyRanges: readonly BodyRange[], advice: readonly Sourced<string>[]): Sizing {
  const options = new Map<string, { label: string; covers: readonly string[]; sortOrder: number }>();
  const gridIds = new Set<string>();
  const groupLabels = new Set<string>();
  for (const variant of variants) {
    for (const size of variant.sizes) {
      gridIds.add(size.gridId);
      if (size.groupLabel) groupLabels.add(size.groupLabel);
      if (!options.has(size.label)) options.set(size.label, { label: size.label, covers: size.covers, sortOrder: size.sortOrder });
    }
  }
  const ordered = [...options.values()].sort((a, b) => a.sortOrder - b.sortOrder);
  const uncovered = sizesUncoveredByGuide(ordered, bodyRanges);
  const hasMultiValueCoverage = ordered.some((option) => option.covers.length > 1);
  return {
    gridIds: [...gridIds],
    groupLabels: [...groupLabels],
    options: ordered,
    lookup: bodyRanges.length > 0 ? 'body-height' : hasMultiValueCoverage ? 'covered-label' : 'none',
    bodyRanges,
    advice,
    uncoveredSizes: ordered.filter((option) => uncovered.has(option.label)).map((option) => option.label),
  };
}

export function sizesUncoveredByGuide(sizeLabels: readonly { label: string; covers: readonly string[] }[], bodyRanges: readonly BodyRange[]): Set<string> {
  if (bodyRanges.length === 0) return new Set();
  const covered = new Set(bodyRanges.map((range) => range.size));
  return new Set(sizeLabels.filter((option) => !isCovered(option, covered)).map((option) => option.label));
}

export type CoveredLabelLookup =
  | { readonly status: 'match'; readonly sizes: readonly string[] }
  | { readonly status: 'no-match'; readonly reason: 'not-in-grid' }
  | { readonly status: 'unsupported'; readonly reason: 'no-covered-labels' };

/** "40" → sizes whose covered labels contain "40" (e.g. ["39/42"]). Exact label match only. */
export function lookupByCoveredLabel(sizing: Sizing, input: string | number): CoveredLabelLookup {
  if (sizing.lookup !== 'covered-label') return { status: 'unsupported', reason: 'no-covered-labels' };
  const label = String(input).trim();
  const sizes = sizing.options.filter((option) => option.covers.includes(label)).map((option) => option.label);
  return sizes.length > 0 ? { status: 'match', sizes } : { status: 'no-match', reason: 'not-in-grid' };
}

export type BodyHeightLookup =
  | { readonly status: 'match'; readonly ranges: readonly BodyRange[]; readonly uncoveredSizes: readonly string[] }
  | { readonly status: 'no-match'; readonly reason: 'outside-guide'; readonly uncoveredSizes: readonly string[] }
  | { readonly status: 'invalid-input' }
  | { readonly status: 'unsupported'; readonly reason: 'no-body-guide' };

/**
 * Every official text range containing `heightCm` (bounds inclusive). Several matches are
 * returned as-is (the official ranges share their bounds); no size is chosen for the user.
 */
export function lookupByBodyHeight(sizing: Sizing, heightCm: number): BodyHeightLookup {
  if (sizing.lookup !== 'body-height') return { status: 'unsupported', reason: 'no-body-guide' };
  if (!Number.isFinite(heightCm) || heightCm <= 0) return { status: 'invalid-input' };
  const ranges = sizing.bodyRanges.filter((entry) => entry.range.unit === 'cm' && heightCm >= entry.range.min && heightCm <= entry.range.max);
  return ranges.length > 0
    ? { status: 'match', ranges, uncoveredSizes: sizing.uncoveredSizes }
    : { status: 'no-match', reason: 'outside-guide', uncoveredSizes: sizing.uncoveredSizes };
}
