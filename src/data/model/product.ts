/**
 * Normalized product model (Gate 01 contract).
 *
 * Rules encoded by this model (see docs/DATA_MODEL.md):
 * - Raw official data is never corrected: conflicting values are kept as `Claim`s with provenance.
 * - Commercial data is isolated in `commercial` and hidden by default.
 * - Records with undocumented states are never presented as selectable.
 * - Missing optional data yields `null` or `[]`, never an invented value.
 */
import type { SourceRef, Sourced } from './provenance';

export interface DatasetInfo {
  readonly id: string;
  readonly file: string;
  readonly sha256: string;
  readonly upstreamRepository: string;
  readonly upstreamCommit: string;
  /** `freshness.loaderUpdateDate`: when Decathlon's loader captured the data. */
  readonly capturedAt: string | null;
}

export interface TextBlock {
  /** Verbatim text from the official field. */
  readonly text: string;
  /** Non-empty, trimmed lines of `text`, in order. */
  readonly lines: readonly string[];
  readonly source: SourceRef;
}

export interface AttributeGroup {
  /** `structurationTypeLabel`, verbatim (e.g. "niveau de pratique"). */
  readonly type: string;
  readonly values: readonly Sourced<string>[];
}

export interface Benefit {
  readonly label: string;
  readonly text: string;
  /** Pictogram id only: the dataset provides no pictogram URL. */
  readonly pictogramId: string | null;
  readonly source: SourceRef;
}

export interface Feature {
  readonly title: string;
  readonly body: TextBlock;
  readonly source: SourceRef;
}

export interface Quantity {
  readonly value: number;
  readonly unit: string;
}

export interface QuantityRange {
  readonly min: number;
  readonly max: number;
  readonly unit: string;
}

/** One line of a size-keyed list found in a feature text, e.g. "M/L - 440 mm". */
export interface SizeKeyedRow {
  readonly sizes: readonly string[];
  readonly raw: string;
  readonly quantity: Quantity | null;
  readonly range: QuantityRange | null;
  readonly source: SourceRef;
}

export interface SizeKeyedTable {
  /** Feature title the table was found in. */
  readonly featureTitle: string;
  /** Nearest preceding non size-keyed line, verbatim (may be null). */
  readonly caption: string | null;
  readonly rows: readonly SizeKeyedRow[];
}

export interface MaterialShare {
  readonly material: string;
  readonly percent: number;
}

export interface CompositionPart {
  readonly part: string;
  readonly materials: readonly MaterialShare[];
}

export interface Composition {
  readonly raw: string;
  /** Null when the raw string does not follow the "Part: x% Material, …" pattern. */
  readonly parts: readonly CompositionPart[] | null;
  readonly source: SourceRef;
}

export type ImageRole =
  | 'unclassified'
  | 'packshot-profile'
  | 'packshot-angle'
  | 'lifestyle'
  | 'detail'
  | 'infographic-size-chart'
  | 'infographic-geometry';

export interface ProductImage {
  /** CDN resource id, e.g. "p2833332". Stable key for annotations. */
  readonly resourceId: string;
  /** Original URL from the dataset: the guaranteed fallback. */
  readonly url: string;
  /** `media.resource` (URL without file name). */
  readonly resourceBase: string;
  readonly fileName: string;
  readonly position: number;
  readonly role: ImageRole;
  readonly alt: string;
  readonly altOrigin: 'annotation' | 'generated';
  readonly relatedFeatureTitles: readonly string[];
  /** Pixel size of the original, when measured (media manifest). */
  readonly intrinsicSize: { readonly width: number; readonly height: number } | null;
  readonly source: SourceRef;
}

export type RecordIntegrity = 'nominal' | 'undocumented-state';
export type AvailabilityAtCapture = 'available' | 'partial' | 'unavailable';

export type NoticeCode =
  | 'UNAVAILABLE_AT_CAPTURE'
  | 'PARTIALLY_AVAILABLE_AT_CAPTURE'
  | 'UNDOCUMENTED_RECORD_STATE'
  | 'SIZE_NOT_COVERED_BY_GUIDE';

/** User-facing, accessible explanation (French) attached to a variant or size. */
export interface Notice {
  readonly code: NoticeCode;
  readonly message: string;
  readonly sources: readonly SourceRef[];
}

export interface SizeOption {
  readonly skuCode: string;
  /** Canonical label: the SKU `size` field (e.g. "XXL", "35/38"). */
  readonly label: string;
  readonly gridId: string;
  readonly sortOrder: number;
  readonly groupLabel: string | null;
  /** `sizeGroupItems[].label`, e.g. ["35","36","37","38"] or ["2XL"]. */
  readonly covers: readonly string[];
  readonly weight: Sourced<Quantity> | null;
  readonly recordState: Sourced<string>;
  readonly recordIntegrity: RecordIntegrity;
  readonly listedAvailableAtCapture: boolean;
  readonly selectable: boolean;
  readonly notices: readonly Notice[];
}

export interface ColorInfo {
  readonly label: string;
  readonly hex: string;
  readonly genericLabel: string | null;
  readonly genericHex: string | null;
}

export interface Variant {
  readonly modelId: string;
  readonly varianceCode: string;
  readonly label: Sourced<string>;
  readonly color: Sourced<ColorInfo> | null;
  readonly composition: Composition | null;
  readonly images: readonly ProductImage[];
  readonly sizes: readonly SizeOption[];
  readonly recordIntegrity: RecordIntegrity;
  readonly availabilityAtCapture: AvailabilityAtCapture;
  /** True only when the record is nominal and at least one size was listed available. */
  readonly selectable: boolean;
  readonly notices: readonly Notice[];
}

/** A rider-height (or other body measurement) range attached to a product size. */
export interface BodyRange {
  readonly size: string;
  readonly range: QuantityRange;
  readonly source: SourceRef;
}

export interface Sizing {
  readonly gridIds: readonly string[];
  readonly groupLabels: readonly string[];
  /** Union of size options over all variants, ordered by `sortOrder`. */
  readonly options: readonly { readonly label: string; readonly covers: readonly string[]; readonly sortOrder: number }[];
  /** How a user can look a size up with verified data only. */
  readonly lookup: 'covered-label' | 'body-height' | 'none';
  /** Display reference for body ranges: official text only (decision 3). */
  readonly bodyRanges: readonly BodyRange[];
  /** Verbatim advice lines found next to the size guide (never computed). */
  readonly advice: readonly Sourced<string>[];
  /** Sizes sold but absent from the body-range guide. */
  readonly uncoveredSizes: readonly string[];
}

export interface Guarantee {
  readonly raw: string;
  /** Leading number of the field; its unit is not stated by the dataset. */
  readonly leadingNumber: number | null;
  readonly unitStated: false;
  readonly details: readonly string[];
  readonly source: SourceRef;
}

export interface ExternalDocument {
  readonly url: string;
  readonly mediaType: string | null;
  readonly sizeBytes: Sourced<number> | null;
  readonly source: SourceRef;
}

export interface Reviews {
  readonly rating: number;
  readonly count: number;
  /** The dataset does not state the rating scale. */
  readonly scaleMax: null;
  readonly source: SourceRef;
}

export interface ClimateImpact {
  readonly unit: 'kg CO2e';
  readonly total: number;
  readonly components: readonly { readonly key: string; readonly value: number }[];
  /** Sum of the listed components: differs from `total` in the official data. */
  readonly componentsSum: number;
  readonly isBreakdownComplete: boolean;
  readonly source: SourceRef;
}

export interface Offer {
  readonly modelId: string;
  readonly skuCode: string;
  readonly size: string;
  readonly price: number;
  readonly previousPrice: number | null;
  readonly currency: string | null;
  readonly discountType: string | null;
  readonly discountRate: number | null;
  readonly validFrom: string | null;
  readonly validUntil: string | null;
  readonly itemQuantity: number | null;
  readonly source: SourceRef;
}

export interface CommercialSnapshot {
  /** Decision 1: prices are hidden unless the UI explicitly opts in. */
  readonly displayByDefault: false;
  readonly capturedAt: string | null;
  /** Mandatory label whenever a price is displayed. */
  readonly captureLabel: string;
  readonly offers: readonly Offer[];
}

/** One stated value for a quantity, with its stated context and its source. */
export interface Claim {
  readonly value: string;
  readonly normalized: number | QuantityRange | null;
  /** Size the value applies to, if the source says so; null when unscoped. */
  readonly scope: string | null;
  readonly context: string;
  readonly source: SourceRef;
}

export type IssueKind =
  | 'conflict'
  | 'coverage-gap'
  | 'inconsistent-total'
  | 'undocumented-state'
  | 'unavailable-at-capture'
  | 'redundant-field'
  | 'ambiguous-unit'
  | 'unparsed-value'
  | 'curated-note';

export interface DataIssue {
  readonly id: string;
  readonly kind: IssueKind;
  readonly severity: 'info' | 'warning';
  readonly topic: string;
  readonly message: string;
  readonly claims: readonly Claim[];
}

export interface InfographicCell {
  readonly column: string;
  readonly verbatim: string;
  readonly numbers: readonly number[];
}

export interface InfographicRow {
  readonly key: string;
  readonly labelVerbatim: string;
  readonly labelFr: string;
  readonly unit: string;
  readonly cells: readonly InfographicCell[];
}

/** Table transcribed by hand from an official image, with its verification record. */
export interface Infographic {
  readonly id: string;
  readonly kind: 'size-chart' | 'geometry';
  readonly imageResourceId: string;
  readonly imageUrl: string;
  readonly columns: readonly string[];
  readonly rows: readonly InfographicRow[];
  readonly verification: {
    readonly status: 'double-checked';
    readonly checkedBy: string;
    readonly passes: readonly { readonly date: string; readonly rendition: string }[];
  };
  readonly observations: readonly string[];
  readonly source: SourceRef;
}

/** A point of interest placed on an official image, explained by a verbatim official excerpt. */
export interface AnatomyHotspot {
  readonly id: string;
  /** Short editorial label (annotation). */
  readonly label: string;
  /** Position in percent of the image box (annotation, visual placement). */
  readonly x: number;
  readonly y: number;
  readonly featureTitle: string;
  /** Verbatim excerpt of the official functionality text. */
  readonly excerpt: Sourced<string>;
  readonly detailImage: ProductImage | null;
  readonly placement: SourceRef;
}

export interface AnatomyView {
  readonly image: ProductImage;
  readonly hotspots: readonly AnatomyHotspot[];
}

/** An accessory, reference or compatibility that the official text itself mentions. */
export interface AccessoryMention {
  readonly id: string;
  readonly kind: 'reference' | 'advice' | 'compatibility';
  readonly label: string;
  /** Decathlon article reference quoted in the text, when there is one. */
  readonly reference: string | null;
  readonly excerpt: Sourced<string>;
}

export interface ProductModel {
  readonly id: string;
  readonly dataset: DatasetInfo;
  readonly identity: {
    readonly title: Sourced<string>;
    readonly brand: Sourced<string> | null;
    readonly brandLogoUrl: Sourced<string> | null;
    readonly nature: Sourced<string> | null;
    /** `parentProductNatureLabel`, e.g. "HABILLEMENT" or "MATERIEL". */
    readonly family: Sourced<string> | null;
    readonly natureGroups: readonly Sourced<string>[];
  };
  readonly narrative: {
    readonly catchline: TextBlock | null;
    readonly designedFor: TextBlock | null;
  };
  readonly audience: {
    readonly practiceLevels: readonly Sourced<string>[];
    readonly genders: readonly Sourced<string>[];
    readonly sports: readonly Sourced<string>[];
  };
  readonly attributes: readonly AttributeGroup[];
  /** Attribute types whose value is "non concerné": kept for traceability, not for display. */
  readonly notApplicableAttributes: readonly Sourced<string>[];
  readonly benefits: readonly Benefit[];
  readonly features: readonly Feature[];
  readonly sizeKeyedTables: readonly SizeKeyedTable[];
  readonly variants: readonly Variant[];
  readonly sizing: Sizing;
  readonly facts: {
    /** Every stated weight, never reduced to a single value (decision 6). */
    readonly weightClaims: readonly Claim[];
    /** Rider-height ranges from the official text and from transcribed images. */
    readonly bodyRangeClaims: readonly Claim[];
  };
  readonly care: {
    readonly symbols: readonly Sourced<string>[];
    readonly instructions: readonly Sourced<string>[];
    readonly maintenance: TextBlock | null;
    readonly storage: TextBlock | null;
  };
  readonly trust: {
    readonly labTests: TextBlock | null;
    readonly guarantee: Guarantee | null;
    readonly usageRestriction: TextBlock | null;
    readonly manual: ExternalDocument | null;
  };
  readonly reviews: Reviews | null;
  readonly environment: ClimateImpact | null;
  readonly infographics: readonly Infographic[];
  /** Curated hotspots whose excerpts were verified verbatim against the official text. */
  readonly anatomy: readonly AnatomyView[];
  /** Curated accessory mentions whose excerpts were verified verbatim. */
  readonly accessories: readonly AccessoryMention[];
  readonly commercial: CommercialSnapshot;
  readonly issues: readonly DataIssue[];
}
