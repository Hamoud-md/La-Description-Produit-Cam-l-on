/**
 * Embeddable MORPH product page. The host keeps global navigation, branding and the URL:
 * MORPH renders no global header, receives product and mode as props, and reports the user's
 * requests through callbacks. It adds only the way in and out of the object: a return link at the
 * top, and at the end a "next object" link and the same return link.
 */
import { useEffect, useMemo, useRef, type CSSProperties, type MouseEvent } from 'react';
import type { ContentMode, ExperienceKind, ProductModel } from '../client';
import { capitalize } from '../app/core/format';
import { STRINGS, type Locale } from '../app/core/i18n';
import { createContextValue, MorphProvider } from '../app/core/MorphContext';
import { MorphExperience } from '../app/core/MorphExperience';
import { tokensToStyle, type MorphTokens } from './tokens';

export interface MorphNavigation {
  /** Link back to the host page (shown above the object and after it). */
  readonly exitHref?: string;
  readonly exitLabel?: string;
  /** Where the visitor is, in the host's words (e.g. the exhibition name). */
  readonly contextLabel?: string;
  /** Builds hrefs for product links, so they work as real links in the host's URL scheme. */
  readonly productHref?: (productSlug: string, mode: ContentMode) => string;
  /** Offer the next object at the end of the page (default: true when there are several). */
  readonly showNextObject?: boolean;
}

export interface MorphProductPageProps {
  readonly products: readonly ProductModel[];
  /** Dataset id of the product to show (e.g. "velo"). */
  readonly productId: string;
  readonly mode?: ContentMode;
  readonly kind?: ExperienceKind;
  readonly locale?: Locale;
  readonly tokens?: MorphTokens;
  readonly navigation?: MorphNavigation;
  readonly onProductChange?: (productSlug: string) => void;
  readonly onModeChange?: (mode: ContentMode) => void;
}

export function MorphProductPage({ products, productId, mode = 'beginner', kind, locale = 'fr', tokens, navigation, onProductChange, onModeChange }: MorphProductPageProps) {
  const t = STRINGS[locale];
  const product = products.find((p) => p.dataset.id === productId);
  const productHref = navigation?.productHref ?? ((slug: string, m: ContentMode) => `?produit=${encodeURIComponent(slug)}&mode=${m}`);
  const context = useMemo(
    () =>
      createContextValue({
        locale,
        embedded: true,
        productHref,
        onNavigateProduct: (slug) => onProductChange?.(slug),
        onModeChange: (m) => onModeChange?.(m),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale, navigation, onProductChange, onModeChange],
  );

  // After the host switches product (not on first mount), focus the new product heading.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    document.getElementById('morph-title')?.focus({ preventScroll: true });
  }, [productId]);

  const index = products.findIndex((p) => p.dataset.id === productId);
  const next = products.length > 1 && navigation?.showNextObject !== false ? products[(index + 1) % products.length] : undefined;
  const exitLabel = navigation?.exitLabel ?? t.backToProducts;

  function openNext(event: MouseEvent<HTMLAnchorElement>) {
    if (!next || !onProductChange || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onProductChange(next.dataset.id);
  }

  return (
    <MorphProvider value={context}>
      <div className="morph-root morph-embedded" lang={locale} style={tokensToStyle(tokens) as CSSProperties} data-morph-embedded="">
        {navigation?.exitHref || navigation?.contextLabel ? (
          <nav className="morph-exit" aria-label={t.visitNavLabel}>
            {navigation.exitHref ? <a href={navigation.exitHref}>← {exitLabel}</a> : null}
            {navigation.contextLabel ? <span className="morph-exit-context">{navigation.contextLabel}</span> : null}
          </nav>
        ) : null}
        {product ? (
          <MorphExperience product={product} mode={mode} kind={kind} />
        ) : (
          <div className="not-found" role="alert">
            <h2 id="morph-title" tabIndex={-1}>
              {t.notFoundTitle}
            </h2>
            <p>{t.notFoundBody}</p>
          </div>
        )}
        {product && (next || navigation?.exitHref) ? (
          <nav className="morph-visit-end" aria-label={t.visitEndLabel}>
            {next && next.id !== product.id ? (
              <a className="morph-next" href={productHref(next.dataset.id, mode)} onClick={openNext}>
                <span className="morph-next-label">{t.nextObject(capitalize(next.identity.nature?.value ?? next.identity.title.value))}</span>
                <span aria-hidden="true">→</span>
              </a>
            ) : null}
            {navigation?.exitHref ? (
              <a className="morph-exit-link" href={navigation.exitHref}>
                ← {exitLabel}
              </a>
            ) : null}
          </nav>
        ) : null}
      </div>
    </MorphProvider>
  );
}
