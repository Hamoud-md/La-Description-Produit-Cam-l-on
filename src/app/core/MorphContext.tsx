/**
 * What the host gives MORPH: interface locale, how to move between products and modes, and
 * whether MORPH runs standalone or inside a host (the museum) that owns global navigation.
 */
import { createContext, useContext } from 'react';
import type { ContentMode } from '../../client';
import { STRINGS, type Locale, type UiStrings } from './i18n';

export interface MorphHost {
  readonly locale: Locale;
  readonly embedded: boolean;
  /** Builds the href of a product page (used for real links, so middle-click and SEO work). */
  readonly productHref: (productSlug: string, mode: ContentMode) => string;
  readonly onNavigateProduct: (productSlug: string) => void;
  readonly onModeChange: (mode: ContentMode) => void;
}

export interface MorphContextValue extends MorphHost {
  readonly t: UiStrings;
}

const MorphContext = createContext<MorphContextValue | null>(null);

export const MorphProvider = MorphContext.Provider;

export function createContextValue(host: MorphHost): MorphContextValue {
  return { ...host, t: STRINGS[host.locale] };
}

export function useMorph(): MorphContextValue {
  const value = useContext(MorphContext);
  if (!value) throw new Error('useMorph must be used inside <MorphProvider>');
  return value;
}
