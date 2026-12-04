import type { Infographic } from '../../client';
import { SourceNote } from '../components/SourceNote';
import { useMorph } from '../core/MorphContext';

/** Geometry table transcribed from the official infographic (expert mode only). */
export function Geometry({ infographic, highlight }: { readonly infographic: Infographic; readonly highlight: readonly string[] }) {
  const { t } = useMorph();
  return (
    <div className="geometry" data-testid="geometry">
      <p className="section-note">
        {t.geometryNote}{' '}
        <a href={infographic.imageUrl} target="_blank" rel="noopener noreferrer">
          Infographie officielle<span className="visually-hidden"> (nouvel onglet)</span>
        </a>
      </p>
      <div className="matrix-scroll" tabIndex={0} role="region" aria-label={t.geometryTitle}>
        <table className="matrix matrix--geometry">
          <thead>
            <tr>
              <th scope="col">Cote</th>
              {infographic.columns.map((column) => (
                <th key={column} scope="col" className={highlight.includes(column) ? 'is-highlight' : undefined}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {infographic.rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">
                  <span className="geometry-key num">{row.key}</span> {row.labelFr} <span className="geometry-unit">({row.unit})</span>
                </th>
                {row.cells.map((cell) => (
                  <td key={cell.column} className={`num ${highlight.includes(cell.column) ? 'is-highlight' : ''}`}>
                    {cell.verbatim}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="fine-print plain-list">
        {infographic.observations.map((o) => (
          <li key={o}>{o}</li>
        ))}
      </ul>
      <SourceNote sources={[infographic.source]} />
    </div>
  );
}
