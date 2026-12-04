/** Public API of the MORPH data layer (Gate 01). */
export type * from './data/model/product';
export type * from './data/model/provenance';
export { jsonPath, official, sourced } from './data/model/provenance';

export { rawSupermodelSchema, type RawSupermodel } from './data/raw/schema';
export { validateRawSupermodel, type DataError, type Result } from './data/raw/validate';
export { normalizeProduct, type DatasetDescriptor } from './data/normalize/normalizeProduct';
export { loadOfficialProducts, loadEnrichment, datasetDescriptors, type LoadResult } from './data/loadOfficialProducts';
export { EMPTY_ENRICHMENT, ANNOTATION_FILES, type Enrichment } from './data/annotations/schema';

export { lookupByBodyHeight, lookupByCoveredLabel, type BodyHeightLookup, type CoveredLabelLookup } from './data/normalize/sizing';
export { isOfferExpired } from './data/normalize/commercial';
export { NOMINAL_SKU_STATES } from './data/normalize/variants';
export { imageSources, isOptimizable, optimizedUrl, type ImageSources } from './data/media/imageSources';
export { detectCapabilities, type ProductCapabilities, type ProductFamily } from './data/capabilities';
export { SUPERMODEL_FIELDS, MODEL_FIELDS, SKU_FIELDS, type FieldClassification } from './data/fieldRegistry';
export { resolveJsonPath, quoteExists } from './data/parse/jsonPath';
export * from './engine/index';
