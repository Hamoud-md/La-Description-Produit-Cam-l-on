/** Normalized products, produced at build time by the Vite plugin (raw JSON never ships). */
import catalog from 'virtual:morph-catalog';
import type { ProductModel } from '../../client';

export const products: readonly ProductModel[] = catalog.products;
export const dataErrors = catalog.errors;
