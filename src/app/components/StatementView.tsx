import type { Statement } from '../../client';
import { useMorph } from '../core/MorphContext';
import { SourceNote } from './SourceNote';

/** One sentence with its origin made explicit: official quote, computed, or MORPH's own words. */
export function StatementView({ statement, showSource = true }: { readonly statement: Statement; readonly showSource?: boolean }) {
  const { t } = useMorph();
  const originLabel = statement.origin === 'official' ? t.originOfficial : statement.origin === 'derived' ? t.originDerived : t.originEditorial;
  return (
    <p className={`statement statement--${statement.origin}`}>
      <span className="statement-origin" title={originLabel}>
        <span className="visually-hidden">{originLabel} : </span>
      </span>
      <span className="statement-text" lang="fr">
        {statement.text}
      </span>
      {showSource ? <SourceNote sources={statement.sources} /> : null}
    </p>
  );
}
