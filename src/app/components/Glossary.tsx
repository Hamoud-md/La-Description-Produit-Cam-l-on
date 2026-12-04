import type { GlossaryEntry } from '../../client';
import { useMorph } from '../core/MorphContext';

/** MORPH's editorial definitions of the technical words used on the page (labelled as such). */
export function Glossary({ entries }: { readonly entries: readonly GlossaryEntry[] }) {
  const { t } = useMorph();
  if (entries.length === 0) return null;
  return (
    <div className="glossary" data-testid="glossary">
      <p className="glossary-note">{t.glossaryNote}</p>
      <dl>
        {entries.map((entry) => (
          <div key={entry.term} className="glossary-entry">
            <dt>{entry.term}</dt>
            <dd>{entry.definition}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
