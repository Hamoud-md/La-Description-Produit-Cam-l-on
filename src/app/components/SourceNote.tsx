/**
 * Provenance in plain words: the reader sees where a fact comes from ("Fiche Decathlon", "Repère
 * MORPH"…), never a file name or a data path. The exact references stay in the data model and are
 * verified by the test suite (tests/provenance.test.ts), not shown in the interface.
 */
import type { SourceRef } from '../../client';
import type { UiStrings } from '../core/i18n';
import { useMorph } from '../core/MorphContext';

const ORDER: readonly SourceRef['kind'][] = ['official', 'annotation', 'measurement'];

function human(kind: SourceRef['kind'], t: UiStrings): { short: string; long: string } {
  switch (kind) {
    case 'official':
      return { short: t.sourceShortOfficial, long: t.sourceOfficial };
    case 'annotation':
      return { short: t.sourceShortAnnotation, long: t.sourceAnnotation };
    case 'measurement':
      return { short: t.sourceShortMeasurement, long: t.sourceMeasurement };
  }
}

export function SourceNote({ sources, label }: { readonly sources: readonly SourceRef[]; readonly label?: string }) {
  const { t } = useMorph();
  if (sources.length === 0) return null;
  const kinds = ORDER.filter((kind) => sources.some((s) => s.kind === kind)).map((kind) => human(kind, t));
  const short = kinds.map((k) => k.short).join(' + ');
  return (
    <details className="source-note">
      <summary>
        <span className="visually-hidden">{`${t.sources} : ${short}${label ? ` (${label})` : ''}`}</span>
        <span aria-hidden="true">
          <span className="source-note-icon">i</span>
          {short}
        </span>
      </summary>
      <div className="source-note-panel">
        {kinds.map((k) => (
          <p key={k.short}>{k.long}</p>
        ))}
      </div>
    </details>
  );
}
