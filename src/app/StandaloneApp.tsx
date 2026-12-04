/** Standalone MORPH: own header and URL routing. Inside the museum, see src/integration. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { resolveExperience, type ContentMode, type ProductModel } from '../client';
import { Link } from './components/Link';
import { Home } from './Home';
import { createContextValue, MorphProvider } from './core/MorphContext';
import { DETAILS_STATE_EVENT, MorphExperience, OPEN_DETAILS_EVENT } from './core/MorphExperience';
import { productTransitionTypes } from './core/motion';
import { BASE, navigate, parseRoute, productPath, useLocationKey } from './core/router';

/** Navigates to a product; a switch between products plays the Morph Moment transition. */
function goToProduct(products: readonly ProductModel[], slug: string, mode: ContentMode, fromProduct: boolean): void {
  const target = products.find((p) => p.dataset.id === slug);
  const types = target ? (fromProduct ? productTransitionTypes(resolveExperience(target).kind) : ['morph-enter']) : [];
  navigate(productPath(slug, mode), { types });
}

export function StandaloneApp({ products }: { readonly products: readonly ProductModel[] }) {
  const key = useLocationKey();
  const route = parseRoute(key);
  const product = route.name === 'product' ? products.find((p) => p.dataset.id === route.slug) : undefined;
  const currentMode: ContentMode = route.name === 'product' ? route.mode : 'beginner';
  const path = route.name === 'product' ? route.slug : route.name;
  const [understanding, setUnderstanding] = useState(false);
  useEffect(() => {
    const onState = (event: Event) => setUnderstanding(Boolean((event as CustomEvent<{ open?: boolean }>).detail?.open));
    window.addEventListener(DETAILS_STATE_EVENT, onState);
    return () => window.removeEventListener(DETAILS_STATE_EVENT, onState);
  }, []);
  const step = !product ? 1 : understanding ? 3 : 2;

  const context = useMemo(
    () =>
      createContextValue({
        locale: 'fr',
        embedded: false,
        productHref: productPath,
        onNavigateProduct: (slug) => goToProduct(products, slug, 'beginner', route.name === 'product'),
        onModeChange: (mode) => {
          if (route.name === 'product') navigate(productPath(route.slug, mode), { replace: true, transition: false });
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [path],
  );

  // New page: title, scroll to top and, after an in-app navigation (not on first load), focus the
  // main heading so assistive technologies announce the new page.
  const firstRender = useRef(true);
  useEffect(() => {
    document.title = product
      ? `${product.identity.title.value} — MORPH`
      : route.name === 'home'
        ? 'MORPH — Un moteur. Deux mondes.'
        : 'Page introuvable — MORPH';
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo(0, 0);
    document.getElementById('morph-title')?.focus({ preventScroll: true });
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <MorphProvider value={context}>
      <div className={`morph-root morph-app ${product ? '' : 'is-home'}`}>
        <a className="skip-link" href="#morph-main">
          {context.t.skipToContent}
        </a>
        <header className="app-header on-dark">
          <Link href={`${BASE}/`} onNavigate={() => navigate(`${BASE}/`)} className="app-brand" aria-label={context.t.home}>
            MORPH
          </Link>
          <ol className="journey" aria-label={context.t.journeyLabel}>
            <li className={`journey-step ${step === 1 ? 'is-current' : 'is-done'}`} aria-current={step === 1 ? 'step' : undefined}>
              <span className="journey-num" aria-hidden="true">
                1
              </span>
              <span className="journey-label">{context.t.stepChoose}</span>
              <nav aria-label="Produits" className="app-nav">
                <ul>
                  {products.map((p) => (
                    <li key={p.id}>
                      <Link
                        href={productPath(p.dataset.id, currentMode)}
                        onNavigate={() => goToProduct(products, p.dataset.id, currentMode, Boolean(product) && product?.id !== p.id)}
                        aria-current={product?.id === p.id ? 'page' : undefined}
                      >
                        {p.identity.nature?.value ?? p.identity.title.value}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </li>
            <li className={`journey-step ${step === 2 ? 'is-current' : step > 2 ? 'is-done' : ''}`} aria-current={step === 2 ? 'step' : undefined}>
              <button
                type="button"
                className="journey-action"
                disabled={!product}
                onClick={() => {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  document.getElementById('morph-title')?.focus({ preventScroll: true });
                }}
              >
                <span className="journey-num" aria-hidden="true">
                  2
                </span>
                <span className="journey-label">{context.t.stepExplore}</span>
              </button>
            </li>
            <li className={`journey-step ${step === 3 ? 'is-current' : ''}`} aria-current={step === 3 ? 'step' : undefined}>
              <button
                type="button"
                className="journey-action"
                disabled={!product}
                onClick={() => window.dispatchEvent(new CustomEvent(OPEN_DETAILS_EVENT))}
                data-testid="journey-understand"
              >
                <span className="journey-num" aria-hidden="true">
                  3
                </span>
                <span className="journey-label">{context.t.stepUnderstand}</span>
              </button>
            </li>
          </ol>
          <div className="app-tools" id="morph-header-tools" />
        </header>
        <main id="morph-main" tabIndex={-1}>
          {route.name === 'home' ? <Home products={products} /> : null}
          {product ? <MorphExperience product={product} mode={currentMode} /> : null}
          {route.name === 'not-found' || (route.name === 'product' && !product) ? (
            <div className="not-found">
              <h1 id="morph-title" tabIndex={-1}>
                {context.t.notFoundTitle}
              </h1>
              <p>{context.t.notFoundBody}</p>
              <Link href={`${BASE}/`} onNavigate={() => navigate(`${BASE}/`)}>
                {context.t.backToProducts}
              </Link>
            </div>
          ) : null}
        </main>
        <footer className="app-footer on-dark">
          <p>
            MORPH · NeuralOps · Nuit de l’Info 2026 — défi Decathlon « Description Produit Caméléon ». Textes et images : données officielles Decathlon du défi,
            affichées sans modification.
          </p>
        </footer>
      </div>
    </MorphProvider>
  );
}
