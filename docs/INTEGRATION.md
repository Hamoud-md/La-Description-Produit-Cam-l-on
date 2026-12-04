# Intégration de MORPH dans le musée (Gate 06)

## État

- **Adaptateur d'intégration : livré et testé** ([`src/integration/`](../src/integration/)).
- **Harnais de démonstration : livré et testé** ([`museum.html`](../museum.html) et [`src/museum/main.ts`](../src/museum/main.ts)). Il **simule** l'application du musée.
- **Intégration au dépôt réel du musée : non réalisée.** Le dépôt de l'application principale n'était pas disponible dans cet environnement. Aucune intégration réelle n'est revendiquée.

## Principe

Le musée garde la main sur la navigation globale, l'URL, l'identité visuelle, l'en-tête et le pied de page. MORPH rend uniquement la présentation de l'objet :

- pas d'en-tête global en mode intégré ;
- produit, mode et langue reçus en paramètres ;
- les demandes de l'utilisateur (changer de mode ou de produit) remontent par des rappels ;
- styles confinés sous `.morph-root`, sans aucune règle sur `body` ni sur les éléments de l'hôte (seules exceptions : les pseudo-éléments `::view-transition-*`, qui ne règlent que la durée des transitions) ;
- jetons de l'hôte limités aux propriétés `--morph-host-*`, validés pour bloquer toute injection CSS.

## API

```ts
import { mountMorph } from './src/integration';

const morph = mountMorph(document.getElementById('slot')!, {
  productId: 'velo',              // identifiant du jeu de données
  mode: 'beginner',               // 'beginner' | 'expert' | 'simplified'
  locale: 'fr',                   // interface 'fr' | 'en' ; le contenu produit reste en français (lang="fr")
  tokens: {
    fontText: 'system-ui, sans-serif', fontDisplay: 'Georgia, serif', radius: '6px',
    colorLight: '#F5F1E8', colorDark: '#101D30', colorAccent: '#C5A36C', // identité HUMANITÉ 2046 (valeurs par défaut)
    focus: '#101D30', focusOnDark: '#C5A36C',                            // anneau de focus sur fond clair / sombre
  },
  navigation: {
    exitHref: '/atelier',                         // route du musée : à fournir par l'hôte
    exitLabel: 'Retour au musée',
    contextLabel: 'L’Atelier des Objets Vivants', // où se trouve le visiteur
    productHref: (slug, mode) => `/atelier?objet=${slug}&mode=${mode}`,
    showNextObject: true,                         // lien « Objet suivant » en fin de page
  },
  onProductChange: (slug) => { /* le musée met à jour son URL */ },
  onModeChange: (mode) => { /* idem */ },
});

morph.update({ mode: 'expert', locale: 'en' });
morph.unmount();
```

Pour un hôte en React, le composant [`MorphProductPage`](../src/integration/MorphProductPage.tsx) accepte les mêmes options, plus la liste `products`.

### Jetons

| Jeton | Propriété | Défaut | Validation |
|---|---|---|---|
| `colorLight` | `--morph-host-light` | `#F5F1E8` | couleur simple (hex, rgb, hsl) |
| `colorDark` | `--morph-host-dark` | `#101D30` | couleur simple |
| `colorAccent` | `--morph-host-accent` | `#C5A36C` | couleur simple |
| `focus` / `focusOnDark` | `--morph-host-focus` / `--morph-host-focus-dark` | nuit / or | couleur simple |
| `fontText`, `fontDisplay`, `radius` | `--morph-host-*` | polices MORPH, 4px | caractères sûrs, sans `url()` ni `expression()` |

Les nuances (texte secondaire, filets, or assombri pour le texte sur ivoire) sont dérivées avec `color-mix()`. L'hôte reste responsable du contraste de ses remplacements. La typographie réelle du musée est inconnue : le harnais utilise des polices système comme emplacements.

### Entrée et sortie de l'objet

- En haut : `nav.morph-exit` (« Navigation de la visite »), avec le lien de retour et `contextLabel`.
- En fin de page : `nav.morph-visit-end` (« Suite de la visite »), avec « Objet suivant : … » et le retour. Un clic simple appelle `onProductChange` ; Ctrl/Cmd-clic suit le vrai lien.
- Après un changement d'objet, le focus passe au titre du produit (`#morph-title`).
- `update({ productId })` utilise une transition de vue typée (`morph-product`, `morph-to-essential` ou `morph-to-performance`), coupée si l'utilisateur demande moins d'animations.

## Harnais

`npm run build && npm run preview`, puis ouvrir `http://localhost:4173/museum.html`.

- Les vitrines A et B changent d'objet via `update()`. L'URL du musée (`?objet=…&mode=…&lang=…`) est la seule source de vérité, et le bouton Retour fonctionne.
- Le sélecteur de langue passe l'interface MORPH en anglais, sans toucher au contenu officiel.
- Les jetons du musée (polices, couleurs, focus, rayon) s'appliquent à MORPH et uniquement à lui.
- Une introduction courte de « L'Atelier des Objets Vivants » se replie (état mémorisé dans la session). « Entrer dans l'atelier » donne le focus au titre de l'objet.
- Un bandeau rappelle que la page est une simulation. La typographie, les routes et les libellés du musée y sont provisoires. Les innovations imaginées pour 2046 ne sont jamais présentées comme des caractéristiques Decathlon.

Tests : [`e2e/museum.spec.ts`](../e2e/museum.spec.ts) (navigation conservée, absence d'en-tête MORPH, changement d'objet, de mode et de langue, portée des jetons), [`e2e/refinement.spec.ts`](../e2e/refinement.spec.ts) (introduction, entrée, retour, objet suivant), [`tests/tokens.test.ts`](../tests/tokens.test.ts) (validation des couleurs) et l'audit axe de `museum.html`.

## Pour une intégration réelle

1. Copier `src/` (données normalisées, moteur, application, intégration) ou le publier comme paquet interne.
2. Fournir le catalogue normalisé : le plugin `morphCatalog` de [`vite.config.ts`](../vite.config.ts) ou un JSON généré au build.
3. Appeler `mountMorph` dans la route du musée qui présente l'objet.
4. Relancer `npm run e2e` contre l'application du musée, en adaptant le harnais.
