/**
 * One settings panel for every reading preference: reading mode (Débutant / Expert / Simplifiée),
 * text size, line spacing and the audio summary. Standalone, it sits in the site header; embedded in
 * a host page, at the top of the product. Escape or a click outside closes it.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { ContentMode } from '../../client';
import { useMorph } from '../core/MorphContext';
import type { ReadingPreferences, TextScale } from '../core/preferences';

interface SettingsProps {
  readonly mode: ContentMode;
  readonly prefs: ReadingPreferences;
  readonly onPrefs: (next: Partial<ReadingPreferences>) => void;
  readonly audioScript: readonly string[];
  readonly productKey: string;
}

export function SettingsMenu({ mode, prefs, onPrefs, audioScript, productKey }: SettingsProps) {
  const { t, onModeChange } = useMorph();
  const name = useId();
  const menu = useRef<HTMLDetailsElement>(null);
  const modes: [ContentMode, string][] = [
    ['beginner', t.modeBeginner],
    ['expert', t.modeExpert],
    ['simplified', t.modeSimplified],
  ];
  const hint = mode === 'expert' ? t.modeHintExpert : mode === 'simplified' ? t.modeHintSimplified : t.modeHintBeginner;
  const scales: [TextScale, string, string][] = [
    ['normal', 'A', t.textSizeNormal],
    ['large', 'A+', t.textSizeLarge],
    ['xlarge', 'A++', t.textSizeXLarge],
  ];

  // The menu closes on Escape (focus back on its button) and on a click outside it.
  useEffect(() => {
    function onPointer(event: PointerEvent) {
      const details = menu.current;
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) details.open = false;
    }
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, []);
  function onMenuKey(event: KeyboardEvent<HTMLDetailsElement>) {
    if (event.key !== 'Escape' || !menu.current?.open) return;
    menu.current.open = false;
    menu.current.querySelector('summary')?.focus();
  }

  return (
    <details className="reading-menu" ref={menu} onKeyDown={onMenuKey}>
      <summary data-testid="reading-menu">
        <span aria-hidden="true" className="reading-menu-glyph">
          Aa
        </span>
        <span className="reading-menu-label">{t.settings}</span>
      </summary>
      <div className="reading-panel" role="group" aria-label={t.readingSettings}>
        <fieldset className="segmented segmented--stack" data-testid="mode-switch" aria-describedby={`${name}-hint`}>
          <legend>{t.readingMode}</legend>
          {modes.map(([value, label]) => (
            <label key={value} className="segmented-option">
              <input type="radio" name={`${name}-mode`} value={value} checked={mode === value} onChange={() => onModeChange(value)} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <p className="reading-hint" id={`${name}-hint`} data-testid="mode-hint">
          {hint}
        </p>
        <fieldset className="segmented segmented--compact">
          <legend>{t.textSize}</legend>
          {scales.map(([value, glyph, label]) => (
            <label key={value} className="segmented-option">
              <input type="radio" name={`${name}-scale`} value={value} checked={prefs.textScale === value} onChange={() => onPrefs({ textScale: value })} />
              <span aria-hidden="true">{glyph}</span>
              <span className="visually-hidden">{label}</span>
            </label>
          ))}
        </fieldset>
        <label className="toggle">
          <input type="checkbox" checked={prefs.airy} onChange={(event) => onPrefs({ airy: event.target.checked })} />
          <span>{t.airySpacing}</span>
        </label>
        <AudioSummary script={audioScript} productKey={productKey} />
      </div>
    </details>
  );
}

function AudioSummary({ script, productKey }: { readonly script: readonly string[]; readonly productKey: string }) {
  const { t } = useMorph();
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [status, setStatus] = useState('');
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    setSupported(typeof window !== 'undefined' && typeof window.speechSynthesis?.speak === 'function' && typeof window.SpeechSynthesisUtterance === 'function');
  }, []);

  // Stop when the product changes or the page goes away.
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && typeof window.speechSynthesis?.cancel === 'function') window.speechSynthesis.cancel();
      setSpeaking(false);
    };
  }, [productKey]);

  function toggle() {
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      setStatus(t.speechStopped);
      return;
    }
    const next = new SpeechSynthesisUtterance(script.join('. ').replace(/\.\./g, '.'));
    next.lang = 'fr-FR';
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith('fr'));
    if (voice) next.voice = voice;
    next.onend = () => {
      setSpeaking(false);
      setStatus('');
    };
    next.onerror = () => {
      setSpeaking(false);
      setStatus(t.speechStopped);
    };
    utterance.current = next;
    synth.cancel();
    synth.speak(next);
    setSpeaking(true);
    setStatus(t.speechPlaying);
  }

  return (
    <div className="audio">
      <button type="button" className="button button--ghost" onClick={toggle} disabled={!supported} aria-pressed={speaking} data-testid="audio-summary">
        <span aria-hidden="true" className="audio-icon">
          {speaking ? '■' : '▶'}
        </span>
        {speaking ? t.stopListening : t.listen}
      </button>
      {!supported ? <span className="audio-note">{t.speechUnsupported}</span> : null}
      <span className="visually-hidden" role="status">
        {status}
      </span>
    </div>
  );
}
