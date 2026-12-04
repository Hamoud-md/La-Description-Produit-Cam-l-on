/**
 * Browser-safe API: the engine and the pure helpers the UI needs, without the Zod validator or
 * the raw-JSON loader (those run at build time only, see vite.config.ts).
 */
export type * from './data/model/product';
export type * from './data/model/provenance';
export type { DataError } from './data/raw/validate';
export { lookupByBodyHeight, lookupByCoveredLabel, type BodyHeightLookup, type CoveredLabelLookup } from './data/normalize/sizing';
export { isOfferExpired } from './data/normalize/commercial';
export { imageSources, isOptimizable, optimizedUrl, type ImageSources } from './data/media/imageSources';
export { detectCapabilities, type ProductCapabilities } from './data/capabilities';
export * from './engine/index';
