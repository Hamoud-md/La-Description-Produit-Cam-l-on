/**
 * Framework-agnostic adapter: mount MORPH into any element of a host page.
 *
 *   const morph = mountMorph(element, { productId: 'velo', locale: 'en', onProductChange });
 *   morph.update({ mode: 'expert' });
 *   morph.unmount();
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { resolveExperience } from '../client';
import { products as bundledProducts } from '../app/core/catalog';
import { productTransitionTypes, withViewTransition } from '../app/core/motion';
import '../app/styles/fonts';
import '../app/styles/index.css';
import './embedded.css';
import { MorphProductPage, type MorphProductPageProps } from './MorphProductPage';

export type MountOptions = Omit<MorphProductPageProps, 'products'> & { readonly products?: MorphProductPageProps['products'] };

export interface MorphHandle {
  readonly update: (next: Partial<MountOptions>) => void;
  readonly unmount: () => void;
}

export function mountMorph(element: HTMLElement, options: MountOptions): MorphHandle {
  const root = createRoot(element);
  let current: MountOptions = options;
  const render = () =>
    root.render(
      <StrictMode>
        <MorphProductPage products={current.products ?? bundledProducts} {...current} />
      </StrictMode>,
    );
  render();
  return {
    update(next) {
      const switching = next.productId !== undefined && next.productId !== current.productId;
      current = { ...current, ...next };
      const target = (current.products ?? bundledProducts).find((p) => p.dataset.id === current.productId);
      // A product switch plays the Morph Moment transition (skipped under reduced motion).
      if (switching && target) withViewTransition(render, productTransitionTypes(resolveExperience(target, { mode: current.mode, kind: current.kind }).kind));
      else render();
    },
    unmount() {
      root.unmount();
    },
  };
}

export { bundledProducts as products };
