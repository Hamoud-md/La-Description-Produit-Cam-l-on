/** Progressive specifications: features to unfold, and a matrix of what changes with the size. */
import { useId, useState } from 'react';
import type { ContentMode, ProductModel } from '../../client';
import { SourceNote } from '../components/SourceNote';
import { capitalize, tidy } from '../core/format';
import { useMorph } from '../core/MorphContext';

export function SpecExplorer({ product, mode, highlight }: { readonly product: ProductModel; readonly mode: ContentMode; readonly highlight: readonly string[] }) {
  const { t } = useMorph();
  return (
    <div className="spec">
      <SizeMatrix product={product} highlight={highlight} expanded={mode === 'expert'} key={mode} />
      <h3 className="spec-subtitle">{t.specFeatures}</h3>
      <FeatureList product={product} expandAll={mode === 'expert'} />
    </div>
  );
}

function FeatureList({ product, expandAll }: { readonly product: ProductModel; readonly expandAll: boolean }) {
  const base = useId();
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  return (
    <ul className="features">
      {product.features.map((feature, index) => {
        const expanded = expandAll || open.has(index);
        const panel = `${base}-${index}`;
        return (
          <li key={feature.title} className="feature">
            <h4 className="feature-heading">
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={panel}
                onClick={() => setOpen((current) => {
                  const next = new Set(current);
                  if (next.has(index)) next.delete(index);
                  else next.add(index);
                  return next;
                })}
              >
                <span className="feature-index num" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <span lang="fr">{capitalize(feature.title.toLowerCase())}</span>
                <span className="question-chevron" aria-hidden="true" />
              </button>
            </h4>
            <div id={panel} className="feature-body" hidden={!expanded} lang="fr">
              {feature.body.lines.map((line, i) => (
                <p key={i} className={/^-/.test(line) ? 'feature-line feature-line--item' : 'feature-line'}>
                  {tidy(line.replace(/^-\s*/, ''))}
                </p>
              ))}
              <SourceNote sources={[feature.source]} label={feature.title} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** The size matrix is reference material: open in Expert mode, one click away otherwise. */
function SizeMatrix({ product, highlight, expanded }: { readonly product: ProductModel; readonly highlight: readonly string[]; readonly expanded: boolean }) {
  const { t } = useMorph();
  const tables = product.sizeKeyedTables;
  if (tables.length === 0) return null;
  const columns = product.sizing.options.map((o) => o.label);
  const uncovered = new Set(product.sizing.uncoveredSizes);
  const weightConflict = product.issues.some((i) => i.id === 'conflict:weight');
  return (
    <details className="matrix-wrap" data-testid="size-matrix" open={expanded}>
      <summary className="spec-subtitle matrix-summary">{t.matrixToggle(tables.length)}</summary>
      <div className="matrix-scroll" tabIndex={0} role="region" aria-label={t.specMatrix}>
        <table className="matrix">
          <thead>
            <tr>
              <th scope="col" className="matrix-corner">
                <span className="visually-hidden">Caractéristique</span>
              </th>
              {columns.map((size) => (
                <th key={size} scope="col" className={highlight.includes(size) ? 'is-highlight' : undefined}>
                  {size}
                  {uncovered.has(size) ? <span className="matrix-note">{t.outsideGuide}</span> : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tables.map((table) => {
              const isWeight = table.rows.some((r) => r.quantity?.unit === 'kg');
              // A table of body ranges is labelled for what it is; its nearest caption is advice text.
              const isBodyRange = table.rows.every((r) => r.range?.unit === 'cm');
              const label = isBodyRange ? t.riderHeight : tidy(table.caption ?? table.featureTitle).replace(/\s*:$/, '');
              return (
                <tr key={`${table.featureTitle}-${table.caption}`}>
                  <th scope="row" lang="fr">
                    <span className="matrix-feature">{capitalize(table.featureTitle.toLowerCase())}</span>
                    {label}
                    {isWeight && weightConflict ? <span className="badge badge--partial">{t.conflictBadge}</span> : null}
                    <SourceNote sources={table.rows.map((r) => r.source)} />
                  </th>
                  {columns.map((size) => {
                    const row = table.rows.find((r) => r.sizes.includes(size));
                    const text = row ? tidy(row.raw.replace(/^[A-Z/]+\s*[:\-–]\s*/, '')) : '—';
                    return (
                      <td key={size} className={`num ${highlight.includes(size) ? 'is-highlight' : ''}`}>
                        {text}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}
