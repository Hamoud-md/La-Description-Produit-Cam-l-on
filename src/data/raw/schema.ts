/**
 * Runtime validation of the official Decathlon supermodel JSON.
 *
 * Only the fields consumed by the normalizer are declared. Required fields are those without
 * which no product page can be built; everything else is optional because the two official
 * files already differ (see docs/AUDIT_DONNEES_PHASE_06.md §2). Every raw key, consumed or
 * not, is classified in src/data/fieldRegistry.ts.
 */
import { z } from 'zod';

const nonEmpty = z.string().min(1);

const rawImage = z.object({
  url: z.url(),
  media: z.object({
    extension: nonEmpty,
    name: nonEmpty,
    resource: z.url(),
  }),
});

const rawWeight = z.object({
  value: z.number().nonnegative(),
  unitText: nonEmpty,
});

const rawSizeGroup = z.object({
  id: z.number(),
  label: z.string(),
  sizeGroupItems: z.array(z.object({ id: z.number(), label: z.string(), order: z.number() })),
});

const rawSku = z.object({
  skuCode: nonEmpty,
  size: nonEmpty,
  sizeGridId: nonEmpty,
  sizeValueSortOrder: z.string().regex(/^\d+$/, 'expected a numeric string'),
  sizeGroups: z.array(rawSizeGroup).optional(),
  state: nonEmpty,
  availability: z.boolean().optional(),
  isSkuAvailable: z.boolean().optional(),
  outOfStock: z.boolean().optional(),
  weight: rawWeight.optional(),
  itemQuantity: z.number().int().positive().optional(),
  price: z.number().nonnegative().optional(),
  previousPrice: z.number().nonnegative().optional(),
  currency: z.string().optional(),
  discountType: z.string().optional(),
  discountRate: z.number().optional(),
  priceStart: z.string().optional(),
  priceEnd: z.string().optional(),
});

const rawColor = z.object({ colorId: z.string(), colorLabel: z.string(), colorHexa: z.string() });

const rawModel = z.object({
  modelId: nonEmpty,
  varianceCode: nonEmpty,
  webLabel: nonEmpty,
  colors: z.array(rawColor),
  genericColors: z.array(rawColor).optional(),
  composition: z.string().optional(),
  isModelAvailable: z.boolean().optional(),
  availableOnline: z.boolean().optional(),
  medias: z.object({
    images: z.object({
      product: z.array(rawImage),
      context: z.array(rawImage).optional(),
    }),
  }),
  skus: z.array(rawSku).min(1, 'a model needs at least one SKU'),
});

export const rawSupermodelSchema = z.object({
  supermodelId: nonEmpty,
  webLabel: nonEmpty,
  freshness: z.object({ loaderUpdateDate: z.string().optional(), expiryDate: z.string().nullable().optional() }).optional(),
  brandLabel: z.string().optional(),
  brandLogoUrl: z.url().optional(),
  natureLabel: z.string().optional(),
  parentProductNatureLabel: z.string().optional(),
  productNatureGroupLevel1: z.object({ id: z.string(), label: z.string() }).optional(),
  productNatureGroupLevel2: z.object({ id: z.string(), label: z.string() }).optional(),
  catchline: z.string().optional(),
  designedFor: z.string().optional(),
  description: z.string().optional(),
  labTests: z.string().optional(),
  guarantee: z.string().optional(),
  maintenanceAdv: z.string().optional(),
  storageAdv: z.string().optional(),
  usageRestriction: z.string().optional(),
  notice: z.url().optional(),
  communicationWeight: z.string().optional(),
  productBenefits: z
    .array(
      z.object({
        productBenefitId: z.string(),
        productBenefitLabel: z.string(),
        productBenefitValue: z.string(),
        productBenefitPicto: z.string().optional(),
      }),
    )
    .optional(),
  functionalities: z.array(z.object({ functionalityTitle: z.string(), functionalityValue: z.string() })).optional(),
  structurationValues: z
    .array(
      z.object({
        structurationValueStructurationTypeId: z.string(),
        structurationTypeLabel: z.string(),
        structurationValueId: z.string(),
        structurationValueLabel: z.string(),
      }),
    )
    .optional(),
  careSymbols: z.array(z.object({ careSymbolId: z.string(), careSymbolLabel: z.string(), careSymbolPicto: z.string().optional() })).optional(),
  careInstructions: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
  genderSuitabilities: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
  sports: z.array(z.object({ sportId: z.number(), sportLabel: z.string() })).optional(),
  reviews: z.object({ notation: z.number().min(0), count: z.number().int().nonnegative() }).optional(),
  climateImpactKgCO2e: z
    .object({
      total: z.string(),
      production: z.string().optional(),
      transport: z.string().optional(),
      use: z.string().optional(),
      endOfLife: z.string().optional(),
    })
    .optional(),
  models: z.array(rawModel).min(1, 'a supermodel needs at least one model'),
});

export type RawSupermodel = z.infer<typeof rawSupermodelSchema>;
export type RawModel = z.infer<typeof rawModel>;
export type RawSku = z.infer<typeof rawSku>;
export type RawImage = z.infer<typeof rawImage>;
