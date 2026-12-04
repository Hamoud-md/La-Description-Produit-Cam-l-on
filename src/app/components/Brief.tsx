/**
 * The product in a few sentences (engine summary). Beginner reads the first sentence and opens the
 * rest on demand; Expert and Simplified read everything (Simplified's summary is already short).
 */
import type { ContentMode, Statement } from '../../client';
import { useMorph } from '../core/MorphContext';
import { StatementView } from './StatementView';

export function Brief({ statements, mode, className }: { readonly statements: readonly Statement[]; readonly mode: ContentMode; readonly className?: string }) {
  const { t } = useMorph();
  const [first, ...rest] = statements;
  if (!first) return null;
  const showSource = mode === 'expert';
  if (mode !== 'beginner' || rest.length === 0) {
    return (
      <div className={`brief ${className ?? ''}`} data-testid="brief">
        {statements.map((statement, index) => (
          <StatementView key={index} statement={statement} showSource={showSource} />
        ))}
      </div>
    );
  }
  return (
    <div className={`brief ${className ?? ''}`} data-testid="brief">
      <StatementView statement={first} showSource={false} />
      <details className="brief-more">
        <summary>{t.briefMore(rest.length)}</summary>
        <div className="brief-more-body">
          {rest.map((statement, index) => (
            <StatementView key={index} statement={statement} showSource={false} />
          ))}
        </div>
      </details>
    </div>
  );
}
