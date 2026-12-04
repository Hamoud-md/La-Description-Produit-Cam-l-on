/**
 * Body-height size finder. The official text ranges are the reference (decision 3); the ranges
 * transcribed from the official infographic are drawn on a second track so the conflict is visible.
 * Several matches are shown as-is, uncovered sizes (XXL) are never suggested.
 */
import { useId, useMemo, useRef, useState } from 'react';
import { lookupByBodyHeight, type ProductModel, type QuantityRange } from '../../client';
import { SourceNote } from '../components/SourceNote';
import { tidy } from '../core/format';
import { flash, useGuideCommand } from '../core/guideBus';
import { useMorph } from '../core/MorphContext';

interface TrackRange {
  readonly size: string;
  readonly range: QuantityRange;
}

export function SizeFinder({ product, onSizes }: { readonly product: ProductModel; readonly onSizes: (sizes: readonly string[]) => void }) {
  const { t } = useMorph();
  const id = useId();
  const [height, setHeight] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const { sizing, facts } = product;

  const textTrack: TrackRange[] = sizing.bodyRanges.map((r) => ({ size: r.size, range: r.range }));
  const imageTrack: TrackRange[] = useMemo(
    () =>
      facts.bodyRangeClaims
        .filter((c) => c.source.kind === 'annotation' && c.scope && typeof c.normalized === 'object' && c.normalized !== null)
        .map((c) => ({ size: c.scope ?? '', range: c.normalized as QuantityRange })),
    [facts],
  );
  const min = Math.min(...textTrack.map((r) => r.range.min), ...imageTrack.map((r) => r.range.min));
  const max = Math.max(...textTrack.map((r) => r.range.max), ...imageTrack.map((r) => r.range.max));
  const lo = min - 6;
  const hi = max + 6;
  const pos = (value: number) => `${((value - lo) / (hi - lo)) * 100}%`;

  const result = height === null ? null : lookupByBodyHeight(sizing, height);
  const imageMatches = height === null ? [] : imageTrack.filter((r) => height >= r.range.min && height <= r.range.max).map((r) => r.size);
  const textMatches = result?.status === 'match' ? result.ranges.map((r) => r.size) : [];
  const disagree = height !== null && (textMatches.join() !== imageMatches.join());

  function commit(value: number | null) {
    setHeight(value);
    const r = value === null ? null : lookupByBodyHeight(sizing, value);
    onSizes(r?.status === 'match' ? r.ranges.map((x) => x.size) : []);
  }

  // The guide can run a height ("1m81") or simply bring the reader to the tool, ready to type.
  useGuideCommand((action) => {
    if (action.kind !== 'body-height') return;
    const input = root.current?.querySelector<HTMLInputElement>('input[type="number"]');
    if (action.heightCm === null) {
      flash(root.current);
      input?.focus({ preventScroll: true });
      return;
    }
    setDraft(String(action.heightCm));
    commit(action.heightCm);
    flash(root.current);
  });

  return (
    <div className="size-finder" data-testid="size-finder" ref={root}>
      <div className="size-input">
        <label htmlFor={`${id}-height`}>{t.heightQuestion}</label>
        <div className="size-input-row">
          <input
            id={`${id}-height`}
            type="number"
            inputMode="numeric"
            min={100}
            max={230}
            step={1}
            value={draft}
            aria-describedby={`${id}-result`}
            onChange={(event) => {
              setDraft(event.target.value);
              const value = Number(event.target.value);
              commit(event.target.value === '' ? null : value);
            }}
          />
          <span className="size-unit">{t.heightUnit}</span>
        </div>
        <input
          type="range"
          className="size-range"
          min={lo}
          max={hi}
          step={1}
          value={height ?? Math.round((min + max) / 2)}
          aria-label={`${t.heightQuestion} (${t.heightUnit})`}
          aria-valuetext={height === null ? '—' : `${height} ${t.heightUnit}`}
          onChange={(event) => {
            setDraft(event.target.value);
            commit(Number(event.target.value));
          }}
        />
      </div>

      <div className="ruler" aria-hidden="true">
        {[
          [t.trackText, textTrack, 'text'],
          [t.trackImage, imageTrack, 'image'],
        ].map(([label, track, kind]) => (
          <div key={kind as string} className={`ruler-track ruler-track--${kind as string}`}>
            <span className="ruler-label">{label as string}</span>
            <div className="ruler-bar">
              {(track as TrackRange[]).map((r) => (
                <span
                  key={`${r.size}-${r.range.min}`}
                  className={`ruler-seg ${(kind === 'text' ? textMatches : imageMatches).includes(r.size) ? 'ruler-seg--hit' : ''}`}
                  style={{ left: pos(r.range.min), width: `calc(${pos(r.range.max)} - ${pos(r.range.min)})` }}
                >
                  {r.size}
                </span>
              ))}
              {height !== null && height >= lo && height <= hi ? <span className="ruler-marker" style={{ left: pos(height) }} /> : null}
            </div>
          </div>
        ))}
        <div className="ruler-scale">
          {Array.from({ length: Math.floor((hi - lo) / 10) + 1 }, (_, i) => Math.ceil(lo / 10) * 10 + i * 10)
            .filter((v) => v <= hi)
            .map((v) => (
              <span key={v} style={{ left: pos(v) }}>
                {v}
              </span>
            ))}
        </div>
      </div>

      <div id={`${id}-result`} className="size-result" role="status" data-testid="size-result">
        {height === null ? <p>{t.heightPrompt}</p> : null}
        {result?.status === 'invalid-input' ? <p>{t.heightInvalid}</p> : null}
        {result?.status === 'no-match' ? <p>{t.heightOutside(Math.min(...textTrack.map((r) => r.range.min)), Math.max(...textTrack.map((r) => r.range.max)))}</p> : null}
        {result?.status === 'match' ? (
          <>
            <p className="size-answer">
              <span className="size-answer-label">{t.heightMatchText}</span>
              <span className="size-answer-value">{textMatches.join(' / ')}</span>
            </p>
            {textMatches.length > 1 ? <p>{t.heightBetween}</p> : null}
            <p className="size-image">
              {t.heightMatchImage} : <strong>{imageMatches.length ? imageMatches.join(' / ') : '—'}</strong>
            </p>
            {disagree ? <p className="badge badge--partial">{t.heightConflict}</p> : null}
          </>
        ) : null}
      </div>

      <div className="size-notes" lang="fr">
        {sizing.advice.map((advice) => (
          <p key={advice.value} className="size-advice">
            « {tidy(advice.value)} »
          </p>
        ))}
        {sizing.uncoveredSizes.length > 0 ? <p className="size-uncovered">{t.uncoveredSize(sizing.uncoveredSizes.join(', '))}</p> : null}
        <SourceNote sources={[...sizing.bodyRanges.map((r) => r.source), ...facts.bodyRangeClaims.map((c) => c.source)]} />
      </div>
    </div>
  );
}
