/**
 * Museum integration harness (simulation of HUMANITÉ 2046). Plain TypeScript, no React: it proves
 * the adapter is framework-agnostic. The museum owns the URL (?objet=…&mode=…&lang=…), its header,
 * footer, exhibition introduction and identity tokens; MORPH presents the object.
 */
import { CONTENT_MODES, type ContentMode } from '../client';
import { mountMorph, type Locale, type MorphNavigation } from '../integration/index';

const slot = document.getElementById('morph-slot');
const langSelect = document.getElementById('museum-lang') as HTMLSelectElement | null;
const introMore = document.getElementById('atelier-more');
const introToggle = document.getElementById('atelier-toggle');
const enter = document.getElementById('atelier-enter');
if (!slot || !langSelect || !introMore || !introToggle || !enter) throw new Error('museum harness markup missing');

/** The museum's identity, passed to MORPH as tokens (the official HUMANITÉ 2046 colours). */
const TOKENS = {
  fontText: "system-ui, 'Segoe UI', sans-serif",
  colorLight: '#f5f1e8',
  colorDark: '#101d30',
  colorAccent: '#c5a36c',
  focus: '#101d30',
  focusOnDark: '#c5a36c',
  radius: '6px',
} as const;

const EXIT: Readonly<Record<Locale, string>> = { fr: 'Retour au musée', en: 'Back to the museum' };
const INTRO_KEY = 'atelier:intro';

function readState(): { objet: string; mode: ContentMode; lang: Locale } {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  return {
    objet: params.get('objet') ?? 'chaussettes',
    mode: CONTENT_MODES.includes(mode as ContentMode) ? (mode as ContentMode) : 'beginner',
    lang: params.get('lang') === 'en' ? 'en' : 'fr',
  };
}

function href(state: { objet: string; mode: ContentMode; lang: Locale }): string {
  return `?objet=${encodeURIComponent(state.objet)}&mode=${state.mode}&lang=${state.lang}`;
}

function navigation(lang: Locale): MorphNavigation {
  return {
    exitHref: '/museum.html',
    exitLabel: EXIT[lang],
    contextLabel: 'L’Atelier des Objets Vivants',
    productHref: (slug, mode) => href({ ...state, objet: slug, mode }),
  };
}

let state = readState();
langSelect.value = state.lang;

function syncVitrines(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-objet]')) {
    button.setAttribute('aria-pressed', String(button.dataset.objet === state.objet));
  }
}

function go(next: Partial<typeof state>, push = true): void {
  const langChanged = next.lang !== undefined && next.lang !== state.lang;
  state = { ...state, ...next };
  if (push) window.history.pushState(null, '', href(state));
  handle.update({ productId: state.objet, mode: state.mode, locale: state.lang, ...(langChanged ? { navigation: navigation(state.lang) } : {}) });
  syncVitrines();
}

const handle = mountMorph(slot, {
  productId: state.objet,
  mode: state.mode,
  locale: state.lang,
  tokens: TOKENS,
  navigation: navigation(state.lang),
  onProductChange: (slug) => go({ objet: slug }),
  onModeChange: (mode) => go({ mode }),
});
syncVitrines();

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-objet]')) {
  button.addEventListener('click', () => go({ objet: button.dataset.objet ?? 'chaussettes' }));
}
langSelect.addEventListener('change', () => go({ lang: langSelect.value === 'en' ? 'en' : 'fr' }));
window.addEventListener('popstate', () => go(readState(), false));

// Optional introduction: the visitor can fold it; the choice is remembered for the session.
function setIntro(open: boolean): void {
  introMore!.hidden = !open;
  introToggle!.setAttribute('aria-expanded', String(open));
  introToggle!.textContent = open ? 'Masquer l’introduction' : 'Lire l’introduction';
  try {
    sessionStorage.setItem(INTRO_KEY, open ? 'open' : 'folded');
  } catch {
    // Storage unavailable: the choice simply is not remembered.
  }
}
let introOpen = true;
try {
  introOpen = sessionStorage.getItem(INTRO_KEY) !== 'folded';
} catch {
  // Keep the default.
}
setIntro(introOpen);
introToggle.addEventListener('click', () => setIntro(introMore.hidden !== false));

// Entering the workshop: move to MORPH and give the object's title the focus.
enter.addEventListener('click', (event) => {
  event.preventDefault();
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  slot.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  document.getElementById('morph-title')?.focus({ preventScroll: true });
});
