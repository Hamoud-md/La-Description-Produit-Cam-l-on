/**
 * Fact sections shared by both experiences. Their markup is neutral; each experience gives them
 * a different visual treatment through its own stylesheet.
 */
import { useRef } from 'react';
import type { Claim, ContentMode, KeyFigure, ProductModel, Variant } from '../../client';
import { firstSentence } from '../../client';
import { capitalize, formatBytes, formatDecimal, groupThousands, tidy } from '../core/format';
import { useMorph } from '../core/MorphContext';
import { SourceNote } from './SourceNote';

export function Benefits({ product, mode, limit }: { readonly product: ProductModel; readonly mode: ContentMode; readonly limit?: number }) {
  const { t } = useMorph();
  const visible = limit ? product.benefits.slice(0, limit) : product.benefits;
  const more = limit ? product.benefits.slice(limit) : [];
  const item = (benefit: ProductModel['benefits'][number], index: number) => (
    <li key={benefit.label} className="benefit" data-benefit={index}>
      <span className="benefit-index" aria-hidden="true">
        {String(index + 1).padStart(2, '0')}
      </span>
      <div className="benefit-body" lang="fr">
        <h3 className="benefit-label">{capitalize(benefit.label)}</h3>
        <p>{tidy(mode === 'simplified' ? firstSentence(benefit.text) : benefit.text)}</p>
      </div>
      <SourceNote sources={[benefit.source]} label={benefit.label} />
    </li>
  );
  return (
    <>
      <ol className="benefits">{visible.map(item)}</ol>
      {more.length > 0 ? (
        <details className="benefits-more">
          <summary>{t.benefitsMore(more.length)}</summary>
          <ol className="benefits" start={visible.length + 1}>
            {more.map((benefit, i) => item(benefit, visible.length + i))}
          </ol>
        </details>
      ) : null}
    </>
  );
}

interface ClaimGroup {
  readonly value: string;
  readonly context: string;
  readonly scopes: string[];
  readonly sources: Claim['source'][];
}

/** Groups identical SKU weights so 14 claims read as a few lines, without dropping any. */
function groupClaims(claims: readonly Claim[]): ClaimGroup[] {
  const groups = new Map<string, ClaimGroup>();
  for (const claim of claims) {
    const value = typeof claim.normalized === 'number' ? `${formatDecimal(claim.normalized, claim.normalized < 1 ? 3 : 2).replace(/0+$/, '').replace(/,$/, '')} kg` : claim.value;
    const context = claim.context.replace(/Poids du SKU \d+ \(coloris [^)]+\)/, 'Poids des articles (SKU)');
    const key = `${value}|${context}`;
    const group = groups.get(key) ?? { value, context, scopes: [], sources: [] };
    if (claim.scope && !group.scopes.includes(claim.scope)) group.scopes.push(claim.scope);
    group.sources.push(claim.source);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function WeightDisclosure({ product, id }: { readonly product: ProductModel; readonly id: string }) {
  const { t } = useMorph();
  const conflict = product.issues.find((issue) => issue.id === 'conflict:weight');
  if (!conflict) return null;
  return (
    <details className="panel weight-disclosure" id={id} data-testid="weight-disclosure">
      <summary>
        {t.weightTitle} <span className="badge badge--partial">{t.conflictBadge}</span>
      </summary>
      <p lang="fr">{conflict.message}</p>
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Valeur</th>
            <th scope="col">{t.size}</th>
            <th scope="col">Contexte officiel</th>
          </tr>
        </thead>
        <tbody>
          {groupClaims(product.facts.weightClaims).map((group) => (
            <tr key={`${group.value}|${group.context}`}>
              <td className="num">{group.value}</td>
              <td>{group.scopes.length ? group.scopes.join(', ') : '—'}</td>
              <td lang="fr">
                {group.context}
                <SourceNote sources={group.sources} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export function KeyFigures({ product, figures }: { readonly product: ProductModel; readonly figures: readonly KeyFigure[] }) {
  const { t } = useMorph();
  const disclosure = useRef<HTMLDivElement>(null);
  function openWeight() {
    const details = disclosure.current?.querySelector('details');
    if (!details) return;
    details.open = true;
    details.scrollIntoView({ block: 'nearest' });
    details.querySelector('summary')?.focus();
  }
  return (
    <>
      <dl className="figures" lang="fr">
        {figures.map((figure) => (
          <div key={figure.label} className={`figure figure--${figure.status}`}>
            <dt>{capitalize(figure.label)}</dt>
            <dd>
              {figure.status === 'conflict' ? (
                <>
                  <span className="figure-value">≠</span>
                  <button type="button" className="link-button" onClick={openWeight}>
                    {figure.value} · {t.seeValues}
                  </button>
                </>
              ) : (
                <span className="figure-value">{figure.value}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <div ref={disclosure}>
        <WeightDisclosure product={product} id="weight-disclosure" />
      </div>
    </>
  );
}

export function Durability({ product }: { readonly product: ProductModel }) {
  const { labTests, guarantee } = product.trust;
  return (
    <div className="durability" lang="fr">
      {labTests ? (
        <div className="durability-tests">
          <p className="durability-lead">{tidy(labTests.lines[0] ?? '')}</p>
          <ul className="plain-list">
            {labTests.lines.slice(1).map((line) => (
              <li key={line}>{tidy(line)}</li>
            ))}
          </ul>
          <SourceNote sources={[labTests.source]} />
        </div>
      ) : null}
      {guarantee ? (
        <div className="durability-guarantee">
          <h3>Garantie</h3>
          {guarantee.details.length > 0 ? (
            guarantee.details.map((line) => <p key={line}>{tidy(line)}</p>)
          ) : (
            <p>
              Le champ garantie indique « {guarantee.raw.trim()} », sans unité : MORPH ne l’interprète pas.
            </p>
          )}
          <SourceNote sources={[guarantee.source]} />
        </div>
      ) : null}
    </div>
  );
}

export function Materials({ variant }: { readonly variant: Variant | undefined }) {
  const { t } = useMorph();
  const composition = variant?.composition;
  if (!composition) return null;
  return (
    <div className="materials">
      {composition.parts ? (
        composition.parts.map((part) => (
          <figure key={part.part} className="composition">
            <figcaption lang="fr">{part.part}</figcaption>
            <div className="composition-bar" aria-hidden="true">
              {part.materials.map((m, i) => (
                <span key={m.material} className={`composition-segment composition-segment--${i % 4}`} style={{ flexGrow: m.percent }} />
              ))}
            </div>
            <ul className="composition-legend" lang="fr">
              {part.materials.map((m, i) => (
                <li key={m.material}>
                  <span className={`swatch-dot composition-segment--${i % 4}`} aria-hidden="true" />
                  <span className="num">{formatDecimal(m.percent, 0)} %</span> {m.material}
                </li>
              ))}
            </ul>
          </figure>
        ))
      ) : (
        <p lang="fr">{composition.raw}</p>
      )}
      <p className="fine-print">{t.materialsNote}</p>
      <SourceNote sources={[composition.source]} />
    </div>
  );
}

export function Care({ product }: { readonly product: ProductModel }) {
  const { t } = useMorph();
  const { instructions, symbols } = product.care;
  return (
    <div className="care" lang="fr">
      <ul className="plain-list care-instructions">
        {instructions.map((item) => (
          <li key={item.value}>{tidy(item.value)}</li>
        ))}
      </ul>
      {symbols.length > 0 ? (
        <>
          <h3 className="care-symbols-title">{t.careSymbols}</h3>
          <ul className="care-symbols">
            {symbols.map((symbol) => (
              <li key={symbol.value}>{tidy(symbol.value)}</li>
            ))}
          </ul>
        </>
      ) : null}
      <SourceNote sources={[...instructions, ...symbols].map((s) => s.source)} />
    </div>
  );
}

export function Accessories({ product }: { readonly product: ProductModel }) {
  const { t } = useMorph();
  return (
    <div className="accessories">
      <p className="section-note">{t.accessoriesLead}</p>
      <ul className="accessory-list">
        {product.accessories.map((mention) => (
          <li key={mention.id} className={`accessory accessory--${mention.kind}`}>
            <div className="accessory-head">
              <h3>{mention.label}</h3>
              {mention.reference ? <span className="accessory-ref num">réf. {mention.reference}</span> : null}
            </div>
            <blockquote lang="fr">« {mention.excerpt.value} »</blockquote>
            <SourceNote sources={[mention.excerpt.source]} label={mention.label} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Repair({ product }: { readonly product: ProductModel }) {
  const { t } = useMorph();
  const { guarantee, manual } = product.trust;
  const maintenance = product.features.find((f) => /entretien/i.test(f.title));
  return (
    <div className="repair" lang="fr">
      {guarantee?.details.length ? (
        <div className="repair-block">
          <h3>Garantie</h3>
          {guarantee.details.map((line) => (
            <p key={line}>{tidy(line)}</p>
          ))}
          <SourceNote sources={[guarantee.source]} />
        </div>
      ) : null}
      {maintenance ? (
        <div className="repair-block">
          <h3>{capitalize(maintenance.title.toLowerCase())}</h3>
          {maintenance.body.lines.map((line) => (
            <p key={line}>{tidy(line)}</p>
          ))}
          <SourceNote sources={[maintenance.source]} />
        </div>
      ) : null}
      {product.care.storage ? (
        <div className="repair-block">
          <h3>Stockage</h3>
          {product.care.storage.lines.map((line) => (
            <p key={line}>{tidy(line)}</p>
          ))}
          <SourceNote sources={[product.care.storage.source]} />
        </div>
      ) : null}
      {manual ? (
        <p className="repair-manual">
          <a href={manual.url} target="_blank" rel="noopener noreferrer">
            {t.manual} ({manual.mediaType === 'application/pdf' ? 'PDF' : 'document'}
            {manual.sizeBytes ? `, ${formatBytes(manual.sizeBytes.value)}` : ''})<span className="visually-hidden"> (nouvel onglet)</span>
          </a>
        </p>
      ) : null}
    </div>
  );
}

export function Reviews({ product }: { readonly product: ProductModel }) {
  const { t } = useMorph();
  const reviews = product.reviews;
  if (!reviews) return null;
  return (
    <div className="reviews">
      <p className="reviews-score">
        <span className="reviews-rating num">{formatDecimal(reviews.rating, 2)}</span>
        <span className="reviews-count">{t.reviewsCount(groupThousands(reviews.count))}</span>
      </p>
      <p className="fine-print">{t.reviewsScale}</p>
      <p className="fine-print">{t.reviewsNoText}</p>
      <SourceNote sources={[reviews.source]} />
    </div>
  );
}

const CLIMATE_LABELS: Readonly<Record<string, string>> = { production: 'Production', transport: 'Transport', use: 'Utilisation', endOfLife: 'Fin de vie' };

export function Environment({ product }: { readonly product: ProductModel }) {
  const { t } = useMorph();
  const env = product.environment;
  if (!env) return null;
  const gap = Math.max(0, env.total - env.componentsSum);
  const issue = product.issues.find((i) => i.id === 'inconsistent-total:climate-impact');
  const share = (value: number) => `${(value / env.total) * 100}%`;
  return (
    <div className="environment">
      <p className="environment-total">
        <span className="num">{formatDecimal(env.total, 3)}</span> {env.unit}
      </p>
      <div className="environment-bar" aria-hidden="true">
        {env.components
          .filter((c) => c.value > 0)
          .map((c, i) => (
            <span key={c.key} className={`composition-segment composition-segment--${i % 4}`} style={{ width: share(c.value) }} />
          ))}
        {!env.isBreakdownComplete ? <span className="environment-gap" style={{ width: share(gap) }} /> : null}
      </div>
      <ul className="composition-legend">
        {env.components.map((c) => (
          <li key={c.key}>
            {CLIMATE_LABELS[c.key] ?? c.key} : <span className="num">{formatDecimal(c.value, 3)}</span>
          </li>
        ))}
        {!env.isBreakdownComplete ? (
          <li>
            {t.environmentGap} : <span className="num">{formatDecimal(gap, 3)}</span>
          </li>
        ) : null}
      </ul>
      {issue ? (
        <p className="fine-print" lang="fr">
          {issue.message}
        </p>
      ) : null}
      <SourceNote sources={[env.source]} />
    </div>
  );
}
