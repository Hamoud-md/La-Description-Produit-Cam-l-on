/**
 * Product selection: an immersive two-panel gallery. Each panel is one official photo and one
 * word; the engine decides which experience opens (the panel shows the result, not the rules —
 * those stay in "Pourquoi cette expérience ?" on the product page).
 */
import { resolveExperience, type ProductImage, type ProductModel } from '../client';
import { Link } from './components/Link';
import { Picture } from './components/Picture';
import { capitalize } from './core/format';
import { useMorph } from './core/MorphContext';

/** Performance opens on the official riding photo when there is one; Essential on its packshot. */
function panelImage(product: ProductModel, immersive: boolean): ProductImage | undefined {
  const images = (product.variants.find((v) => v.selectable) ?? product.variants[0])?.images ?? [];
  const all = product.variants.flatMap((v) => v.images);
  return (immersive ? all.find((i) => i.role === 'lifestyle') : undefined) ?? images.find((i) => i.role === 'packshot-profile') ?? images[0];
}

export function Home({ products }: { readonly products: readonly ProductModel[] }) {
  const { t, productHref, onNavigateProduct } = useMorph();
  return (
    <div className="home">
      <header className="home-intro on-dark">
        <h1 className="home-title" id="morph-title" tabIndex={-1}>
          <span className="visually-hidden">MORPH — </span>
          <span className="home-tagline">{t.appTagline}</span>
        </h1>
        <p className="home-lead">{t.homeChoose}</p>
      </header>
      <ul className="worlds">
        {products.map((product) => {
          const config = resolveExperience(product);
          const performance = config.kind === 'performance';
          const image = panelImage(product, performance);
          const slug = product.dataset.id;
          return (
            <li key={product.id} className={`world world--${config.kind} ${performance ? 'on-dark' : ''}`} data-testid={`world-${slug}`}>
              <Link href={productHref(slug, 'beginner')} onNavigate={() => onNavigateProduct(slug)} className="world-link">
                {image ? (
                  <span className="world-media">
                    <Picture image={image} box={performance ? 1920 : 1280} sizes="(min-width: 900px) 55vw, 100vw" decorative priority />
                  </span>
                ) : null}
                <span className="world-copy">
                  <span className="world-kind">{performance ? t.experiencePerformance : t.experienceEssential}</span>
                  <span className="world-title" lang="fr">
                    {capitalize(product.identity.nature?.value ?? product.identity.title.value)}
                  </span>
                  <span className="world-name" lang="fr">
                    {product.identity.title.value}
                  </span>
                  <span className="world-cta">
                    {t.open} <span aria-hidden="true">→</span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
