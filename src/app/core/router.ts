/** Minimal History API router (no dependency): enough for two routes and deep links. */
import { useSyncExternalStore } from 'react';
import { CONTENT_MODES, type ContentMode } from '../../client';
import { withViewTransition } from './motion';

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

const snapshot = (): string => window.location.pathname + window.location.search;

export function useLocationKey(): string {
  return useSyncExternalStore(subscribe, snapshot, () => '/');
}

export function navigate(href: string, options: { replace?: boolean; transition?: boolean; types?: readonly string[] } = {}): void {
  const apply = () => {
    if (options.replace) window.history.replaceState(null, '', href);
    else window.history.pushState(null, '', href);
    for (const listener of listeners) listener();
  };
  if (options.transition === false) apply();
  else withViewTransition(apply, options.types);
}

export type Route =
  | { readonly name: 'home' }
  | { readonly name: 'product'; readonly slug: string; readonly mode: ContentMode }
  | { readonly name: 'not-found' };

export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

export function parseMode(value: string | null): ContentMode {
  return CONTENT_MODES.includes(value as ContentMode) ? (value as ContentMode) : 'beginner';
}

export function parseRoute(key: string): Route {
  const url = new URL(key, 'http://morph.local');
  const path = url.pathname.startsWith(BASE) ? url.pathname.slice(BASE.length) || '/' : url.pathname;
  if (path === '/' || path === '/index.html') return { name: 'home' };
  const match = /^\/produit\/([a-z0-9-]+)\/?$/.exec(path);
  if (match?.[1]) return { name: 'product', slug: match[1], mode: parseMode(url.searchParams.get('mode')) };
  return { name: 'not-found' };
}

export function productPath(slug: string, mode: ContentMode): string {
  return `${BASE}/produit/${slug}${mode === 'beginner' ? '' : `?mode=${mode}`}`;
}
