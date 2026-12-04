/**
 * Data-layer capability detection: factual signals derived from a ProductModel.
 *
 * Scope (Gate 01): this module only reports what the data contains. Turning these signals into
 * a presentation profile (Essential / Performance) is the Experience Resolver's job (Gate 02).
 * No signal depends on a product name, id or dataset id.
 */
import type { ProductModel } from './model/product';

export type ProductFamily = 'apparel' | 'equipment' | 'unknown';

export interface ProductCapabilities {
  readonly family: ProductFamily;
  readonly variants: {
    readonly total: number;
    readonly selectable: number;
    readonly withNotices: number;
  };
  readonly sizing: {
    readonly optionCount: number;
    readonly lookup: ProductModel['sizing']['lookup'];
    readonly hasBodyRangeGuide: boolean;
    readonly uncoveredSizeCount: number;
  };
  readonly content: {
    readonly featureCount: number;
    readonly featureLineCount: number;
    readonly benefitCount: number;
    readonly attributeGroupCount: number;
    readonly sizeKeyedTableCount: number;
  };
  readonly media: {
    readonly uniqueImageCount: number;
    readonly annotatedImageCount: number;
    readonly detailImageCount: number;
    readonly hasProfileImage: boolean;
    readonly verifiedInfographics: readonly ('size-chart' | 'geometry')[];
  };
  readonly materials: {
    readonly hasStructuredComposition: boolean;
    readonly distinctMaterials: readonly string[];
  };
  readonly documentation: {
    readonly hasManual: boolean;
    readonly hasUsageRestriction: boolean;
    readonly hasLabTests: boolean;
    readonly hasCareSymbols: boolean;
    readonly hasStorageAdvice: boolean;
  };
  readonly audience: {
    readonly practiceLevels: readonly string[];
  };
  readonly hasReviews: boolean;
  readonly hasClimateImpact: boolean;
  readonly dataQuality: {
    readonly conflicts: number;
    readonly warnings: number;
  };
}

const FAMILY_BY_PARENT_NATURE: Readonly<Record<string, ProductFamily>> = {
  HABILLEMENT: 'apparel',
  MATERIEL: 'equipment',
};

export function detectCapabilities(product: ProductModel): ProductCapabilities {
  const images = new Map(product.variants.flatMap((variant) => variant.images.map((image) => [image.resourceId, image] as const)));
  const uniqueImages = [...images.values()];
  const materials = new Set(
    product.variants.flatMap((variant) => variant.composition?.parts?.flatMap((part) => part.materials.map((m) => m.material)) ?? []),
  );
  const family = product.identity.family?.value.toUpperCase() ?? '';
  return {
    family: FAMILY_BY_PARENT_NATURE[family] ?? 'unknown',
    variants: {
      total: product.variants.length,
      selectable: product.variants.filter((variant) => variant.selectable).length,
      withNotices: product.variants.filter((variant) => variant.notices.length > 0).length,
    },
    sizing: {
      optionCount: product.sizing.options.length,
      lookup: product.sizing.lookup,
      hasBodyRangeGuide: product.sizing.bodyRanges.length > 0,
      uncoveredSizeCount: product.sizing.uncoveredSizes.length,
    },
    content: {
      featureCount: product.features.length,
      featureLineCount: product.features.reduce((sum, feature) => sum + feature.body.lines.length, 0),
      benefitCount: product.benefits.length,
      attributeGroupCount: product.attributes.length,
      sizeKeyedTableCount: product.sizeKeyedTables.length,
    },
    media: {
      uniqueImageCount: uniqueImages.length,
      annotatedImageCount: uniqueImages.filter((image) => image.altOrigin === 'annotation').length,
      detailImageCount: uniqueImages.filter((image) => image.role === 'detail').length,
      hasProfileImage: uniqueImages.some((image) => image.role === 'packshot-profile'),
      verifiedInfographics: [...new Set(product.infographics.map((infographic) => infographic.kind))],
    },
    materials: {
      hasStructuredComposition: product.variants.some((variant) => variant.composition?.parts != null),
      distinctMaterials: [...materials],
    },
    documentation: {
      hasManual: product.trust.manual !== null,
      hasUsageRestriction: product.trust.usageRestriction !== null,
      hasLabTests: product.trust.labTests !== null,
      hasCareSymbols: product.care.symbols.length > 0,
      hasStorageAdvice: product.care.storage !== null,
    },
    audience: { practiceLevels: product.audience.practiceLevels.map((level) => level.value) },
    hasReviews: product.reviews !== null,
    hasClimateImpact: product.environment !== null,
    dataQuality: {
      conflicts: product.issues.filter((issue) => issue.kind === 'conflict').length,
      warnings: product.issues.filter((issue) => issue.severity === 'warning').length,
    },
  };
}
