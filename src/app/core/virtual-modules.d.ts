declare module 'virtual:morph-catalog' {
  import type { DataError, ProductModel } from '../../client';
  const catalog: { readonly products: readonly ProductModel[]; readonly errors: readonly DataError[] };
  export default catalog;
}
