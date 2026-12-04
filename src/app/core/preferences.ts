/** Reading preferences (text size, line spacing), remembered on this device only. */
import { useCallback, useEffect, useState } from 'react';

export type TextScale = 'normal' | 'large' | 'xlarge';
export interface ReadingPreferences {
  readonly textScale: TextScale;
  readonly airy: boolean;
}

const KEY = 'morph:reading';
const DEFAULTS: ReadingPreferences = { textScale: 'normal', airy: false };
export const TEXT_SCALE_FACTOR: Readonly<Record<TextScale, number>> = { normal: 1, large: 1.15, xlarge: 1.3 };

function read(): ReadingPreferences {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<ReadingPreferences> | null;
    const textScale = parsed?.textScale && parsed.textScale in TEXT_SCALE_FACTOR ? parsed.textScale : DEFAULTS.textScale;
    return { textScale, airy: parsed?.airy === true };
  } catch {
    return DEFAULTS;
  }
}

export function useReadingPreferences(): [ReadingPreferences, (next: Partial<ReadingPreferences>) => void] {
  const [prefs, setPrefs] = useState<ReadingPreferences>(DEFAULTS);
  useEffect(() => setPrefs(read()), []);
  const update = useCallback((next: Partial<ReadingPreferences>) => {
    setPrefs((current) => {
      const merged = { ...current, ...next };
      try {
        window.localStorage.setItem(KEY, JSON.stringify(merged));
      } catch {
        /* storage unavailable (private mode): keep the in-memory value */
      }
      return merged;
    });
  }, []);
  return [prefs, update];
}
