/** Data transparency: why this layout, what is hidden and why, data warnings, provenance, prices. */
import { useState } from 'react';
import { isOfferExpired, type ExperienceConfig, type ProductModel } from '../../client';
import { formatDecimal } from '../core/format';
import { useMorph } from '../core/MorphContext';
import { sectionTitle } from './sectionTitles';

export function Transparency({ product, config, now }: { readonly product: ProductModel; readonly config: ExperienceConfig; readonly now: Date }) {
  const { t } = useMorph();
  const [showPrices, setShowPrices] = useState(false);
  const issues = [...product.issues].sort((a, b) => Number(b.severity === 'warning') - Number(a.severity === 'warning'));
  const { dataset, commercial } = product;
  const capture = dataset.capturedAt ? dataset.capturedAt.slice(0, 10).split('-').reverse().join('/') : '';
  return (
    <div className="transparency" data-testid="transparency">
      <details className="panel" open={config.mode === 'expert'}>
        <summary>{t.whyThisExperience}</summary>
        <p className="decision-score">
          <strong>{config.kind === 'essential' ? t.experienceEssential : t.experiencePerformance}</strong> · {t.decisionScore(config.decision.score)}
        </p>
        <table className="rules">
          <caption className="visually-hidden">{t.engineDecision}</caption>
          <tbody>
            {config.decision.rules.map((rule) => (
              <tr key={rule.id} className={rule.fired ? 'rule rule--fired' : 'rule'}>
                <th scope="row">{rule.label}</th>
                <td>{rule.evidence}</td>
                <td className="rule-weight">
                  {rule.fired ? `${rule.weight > 0 ? '+' : ''}${rule.weight}` : '·'}
                  <span className="visually-hidden"> {rule.fired ? t.ruleFired : t.ruleNotFired}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>

      <details className="panel">
        <summary>{t.omittedTitle}</summary>
        <ul className="plain-list">
          {config.layout.omitted.map((omitted) => (
            <li key={omitted.id}>
              <strong>{sectionTitle(omitted.id, t) || omitted.id}</strong> — <span lang="fr">{omitted.reason}</span>
            </li>
          ))}
        </ul>
      </details>

      <details className="panel" open>
        <summary>
          {t.issuesTitle} ({issues.length})
        </summary>
        <ul className="issues">
          {issues.map((issue) => (
            <li key={issue.id} className={`issue issue--${issue.severity}`} data-issue={issue.id}>
              <span className="issue-topic">{issue.topic}</span>
              <span lang="fr">{issue.message}</span>
            </li>
          ))}
        </ul>
      </details>

      <details className="panel">
        <summary>{t.provenanceTitle}</summary>
        <p className="provenance-lead">{t.provenanceLead(capture)}</p>
      </details>

      <div className="prices">
        <p className="prices-note">{t.pricesHiddenNote}</p>
        <button type="button" className="button button--ghost" aria-expanded={showPrices} aria-controls="morph-prices" onClick={() => setShowPrices((v) => !v)}>
          {showPrices ? t.hidePrices : t.showPrices}
        </button>
        <div id="morph-prices" hidden={!showPrices}>
          {showPrices ? (
            <>
              <p className="prices-capture">{commercial.captureLabel}</p>
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">{t.colour}</th>
                    <th scope="col">{t.size}</th>
                    <th scope="col">Prix</th>
                  </tr>
                </thead>
                <tbody>
                  {commercial.offers.map((offer) => {
                    const variant = product.variants.find((v) => v.modelId === offer.modelId);
                    const expired = isOfferExpired(offer, now);
                    const currency = offer.currency === 'EUR' ? '€' : (offer.currency ?? '');
                    return (
                      <tr key={offer.skuCode}>
                        <td>{variant?.color?.value.label ?? offer.modelId}</td>
                        <td>{offer.size}</td>
                        <td>
                          {formatDecimal(offer.price, 2)} {currency}
                          {offer.previousPrice ? <s className="price-previous"> {formatDecimal(offer.previousPrice, 2)} {currency}</s> : null}
                          {expired ? <span className="badge badge--partial"> {t.offerExpired}</span> : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
