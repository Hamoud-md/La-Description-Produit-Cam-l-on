/** Motion helpers: every animation in MORPH goes through here so reduced motion is honoured. */
import { flushSync } from 'react-dom';
import type { ExperienceKind } from '../../client';

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

type TransitionArgument = (() => void) | { readonly update: () => void; readonly types: string[] };
type ViewTransitionDocument = Document & { startViewTransition?: (argument: TransitionArgument) => unknown };

/**
 * Runs a DOM-changing update inside a View Transition when the browser supports it and the user
 * has not asked for reduced motion; otherwise applies it immediately. Transition types let the
 * stylesheet give a product switch its own choreography; engines that predate
 * types get the plain cross-fade.
 */
export function withViewTransition(update: () => void, types: readonly string[] = []): void {
  const doc = typeof document === 'undefined' ? undefined : (document as ViewTransitionDocument);
  if (!doc?.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }
  const run = () => flushSync(update);
  if (types.length > 0) {
    try {
      doc.startViewTransition({ update: run, types: [...types] });
      return;
    } catch {
      // Older engines accept only a callback: fall through to the plain transition.
    }
  }
  doc.startViewTransition(run);
}

/** Transition types of a product switch, read by the stylesheet (see base.css). */
export function productTransitionTypes(to: ExperienceKind): string[] {
  return ['morph-product', `morph-to-${to}`];
}
