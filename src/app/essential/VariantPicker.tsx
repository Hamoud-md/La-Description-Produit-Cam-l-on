import { useId } from 'react';
import type { Variant } from '../../client';
import { capitalize } from '../core/format';
import { useMorph } from '../core/MorphContext';

/**
 * Colour choice. Variants that are not selectable (undocumented record state, unavailable at
 * capture) stay visible but disabled, each with its explanation linked by aria-describedby.
 */
export function VariantPicker({ variants, selected, onSelect }: { readonly variants: readonly Variant[]; readonly selected: string; readonly onSelect: (modelId: string) => void }) {
  const { t } = useMorph();
  const name = useId();
  const current = variants.find((v) => v.modelId === selected);
  const blocked = variants.filter((v) => !v.selectable);
  return (
    <div className="variant-picker" data-testid="variant-picker">
      <fieldset className="swatches">
        <legend>
          {t.colour} : <strong lang="fr">{current?.color ? capitalize(current.color.value.label) : '—'}</strong>
        </legend>
        {variants.map((variant) => {
          const label = variant.color ? capitalize(variant.color.value.label) : variant.label.value;
          const noteId = `${name}-${variant.modelId}-note`;
          return (
            <label key={variant.modelId} className={`swatch ${variant.selectable ? '' : 'swatch--disabled'}`} title={variant.selectable ? label : `${label} — ${t.notSelectable}`}>
              <input
                type="radio"
                name={`${name}-variant`}
                value={variant.modelId}
                checked={variant.modelId === selected}
                disabled={!variant.selectable}
                aria-describedby={variant.selectable ? undefined : noteId}
                onChange={() => onSelect(variant.modelId)}
              />
              <span className="swatch-chip" style={{ backgroundColor: variant.color?.value.hex ?? 'transparent' }} aria-hidden="true" />
              <span className="visually-hidden" lang="fr">
                {label}
                {variant.selectable ? '' : ` (${t.notSelectable})`}
              </span>
            </label>
          );
        })}
      </fieldset>
      {blocked.length > 0 ? (
        <details className="variant-notes">
          <summary>{t.unavailableColoursSummary(blocked.length)}</summary>
          <p className="variant-notes-title">{t.unavailableColoursTitle}</p>
          <ul>
            {blocked.map((variant) => (
              <li key={variant.modelId} id={`${name}-${variant.modelId}-note`} lang="fr">
                <span className="swatch-dot" style={{ backgroundColor: variant.color?.value.hex ?? 'transparent' }} aria-hidden="true" />
                {variant.notices.map((notice) => notice.message).join(' ')}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
