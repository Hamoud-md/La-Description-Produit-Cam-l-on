import { useId, useMemo, useRef, useState } from 'react';
import { lookupByCoveredLabel, type ProductModel, type Variant } from '../../client';
import { flash, useGuideCommand } from '../core/guideBus';
import { useMorph } from '../core/MorphContext';
import { SourceNote } from '../components/SourceNote';

/**
 * Size choice for products whose sizes list the labels they cover (shoe sizes for socks).
 * The "smart" part is a verified lookup: input label → the size that covers it, nothing guessed.
 */
export function FitFinder({ product, variant, size, onSize }: { readonly product: ProductModel; readonly variant: Variant; readonly size: string | null; readonly onSize: (size: string | null) => void }) {
  const { t } = useMorph();
  const name = useId();
  const [input, setInput] = useState<string | null>(null);
  const labels = useMemo(() => [...new Set(product.sizing.options.flatMap((o) => o.covers))], [product]);
  const result = input ? lookupByCoveredLabel(product.sizing, input) : null;
  const guide = useRef<HTMLDetailsElement>(null);

  // The guide opens the shoe-size grid and, when the reader gave a size, runs it.
  useGuideCommand((action) => {
    if (action.kind !== 'shoe-size' || !guide.current) return;
    guide.current.open = true;
    if (action.label) choose(action.label);
    flash(guide.current);
    if (!action.label) guide.current.querySelector<HTMLButtonElement>('.shoe-size')?.focus({ preventScroll: true });
  });

  function choose(label: string) {
    setInput(label);
    const found = lookupByCoveredLabel(product.sizing, label);
    if (found.status === 'match' && found.sizes.length === 1) {
      const option = variant.sizes.find((s) => s.label === found.sizes[0]);
      onSize(option?.selectable ? option.label : null);
    }
  }

  return (
    <div className="fit-finder" data-testid="fit-finder">
      <fieldset className="sizes">
        <legend>{t.size}</legend>
        {variant.sizes.map((option) => (
          <label key={option.skuCode} className={`size-option ${option.selectable ? '' : 'size-option--disabled'}`}>
            <input
              type="radio"
              name={`${name}-size`}
              value={option.label}
              checked={size === option.label}
              disabled={!option.selectable}
              onChange={() => {
                setInput(null);
                onSize(option.label);
              }}
              aria-describedby={option.notices.length ? `${name}-${option.skuCode}` : undefined}
            />
            <span>{option.label}</span>
            {option.notices.length ? (
              <span id={`${name}-${option.skuCode}`} className="visually-hidden" lang="fr">
                {option.notices.map((n) => n.message).join(' ')}
              </span>
            ) : null}
          </label>
        ))}
      </fieldset>
      <details className="fit-guide" ref={guide}>
        <summary>{t.shoeSizeGuide}</summary>
        <fieldset className="shoe-sizes">
          <legend>{t.shoeSizeQuestion}</legend>
          <div className="shoe-size-grid">
            {labels.map((label) => (
              <button key={label} type="button" className="shoe-size" aria-pressed={input === label} onClick={() => choose(label)}>
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="fit-result" role="status">
          {result?.status === 'match' ? (
            <>
              {t.shoeSizeResult(input ?? '', result.sizes.join(' / '))}
              <span className="fit-covers">
                {' '}
                ({result.sizes.map((s) => product.sizing.options.find((o) => o.label === s)?.covers.join(', ')).join(' ; ')})
              </span>
            </>
          ) : null}
        </p>
      </details>
      <SourceNote sources={variant.sizes.map((s) => s.recordState.source)} />
    </div>
  );
}
