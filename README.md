# La-Description-Produit-Cam-l-on

**MORPH : un moteur, deux mondes.** Projet de l'équipe NeuralOps (Nuit de l'Info 2026) pour le défi Decathlon « Description Produit Caméléon ».

MORPH lit les données officielles d'un produit et choisit, règle par règle, la page qui lui convient :

- les **chaussettes** reçoivent l'expérience **Essentielle** : éditoriale, claire, centrée sur le choix du coloris et de la taille ;
- le **vélo gravel** reçoit l'expérience **Performance** : cinématique, technique, avec une exploration des composants et des spécifications progressives.

Aucune règle ne dépend du nom du produit. Tout ce qui est affiché vient des données officielles, avec sa source. Les conflits et les manques sont montrés, jamais masqués.

MORPH est présenté dans **HUMANITÉ 2046 — Musée des réussites de l'Humanité**, exposition **« L'Atelier des Objets Vivants »** : *Deux objets. Deux univers. Une seule intelligence.* L'exposition sert de cadre narratif. Elle n'ajoute aucune caractéristique aux produits.

## Identité et expérience

- **Couleurs partagées** (HUMANITÉ 2046) : ivoire `#F5F1E8`, bleu nuit `#101D30`, or ancien `#C5A36C`. Essentiel est clair et éditorial ; Performance est sombre et technique. L'or ne porte du texte que sur fond nuit (contraste 7,1:1) ; sur ivoire, il sert au décor et une version assombrie porte le texte. Les couleurs sont des jetons que l'hôte peut remplacer.
- **Sélection d'abord** : l'accueil est une galerie en deux panneaux plein écran, une photo officielle et un mot par objet. L'expérience ne s'applique qu'après le choix.
- **Performance Studio** (vélo) : le premier écran montre le titre et l'action « Trouver ma taille » à côté de la photo officielle du vélo, présentée dans une vitrine éclairée. Neuf marqueurs « + » dorés y sont placés. Une loupe montre le gros plan officiel du composant ; pour les roues, qui n'en ont pas, c'est une vue rapprochée de la même photo. En bas, un rail liste les composants avec leur citation mot pour mot et leurs sources ; il se pilote au clavier (flèches, Début, Fin). Le recadrage de la vitrine garde les coordonnées vérifiées des marqueurs.
- **Essentiel** (chaussettes) : grande image officielle, titre, coloris, tailles en pastilles et trois atouts. Le guide des pointures est à un geste.
- **Changement d'objet** : la page se recompose dans une transition de vue typée (`morph-to-performance` / `morph-to-essential`), sans panneau de texte. Rien ne s'anime si l'utilisateur demande moins d'animations.
- **Commandes discrètes** : le mode de lecture reste visible en pastilles compactes. La taille du texte, l'interlignage et le résumé audio sont dans le menu « Aa ».
- **Révélation progressive** : en Débutant, les sections secondaires sont repliées, avec une phrase qui dit ce qu'elles contiennent. En Expert, tout est ouvert, matrices comprises. En Lecture simplifiée, le parcours est court et ouvert. Les avertissements et les conflits restent visibles dans tous les modes.
- **Sources lisibles** : « Fiche Decathlon », « Repère MORPH vérifié » ou « Mesure MORPH » ; les chemins JSON exacts restent un clic plus loin (« Détails techniques »).

## Démarrage

```bash
npm install
npm run build       # bibliothèque (dist/lib) + application (dist/app)
npm run preview     # http://localhost:4173  (musée simulé : /museum.html)
```

Développement : `npm run dev` (http://localhost:5173).

| Commande | Rôle |
|---|---|
| `npm run typecheck` | TypeScript strict (données, moteur, application, tests) |
| `npm test` | Tests unitaires et de rendu (Vitest) |
| `npm run build` | `build:lib` (moteur compilé sans DOM ni Node) puis `build:app` (Vite) |
| `npm run e2e` | Tests navigateur Playwright + axe, desktop et mobile (nécessite `npm run build`) |
| `npm run check` | typecheck + tests + build |
| `npm run verify` | check + e2e |
| `npm run audit:provenance` | Vérifie les empreintes des JSON officiels (`-- --remote` : compare au dépôt amont) |
| `npm run audit:schema` / `audit:media` | Profil du schéma réel / vérification des médias (réseau) |
| `node tools/capture-screenshots.mjs` | Régénère `docs/screenshots/` (serveur de prévisualisation lancé) |

Pendant les tests navigateur, les images du CDN officiel sont servies par un bouchon local. Les résultats ne dépendent donc pas de la latence du CDN. `MORPH_E2E_LIVE_CDN=1 npm run e2e` exécute la suite contre le vrai CDN. Les messages d'erreur réseau du CDN sont tolérés ; toute autre erreur console fait échouer le test.

Sous Windows, `npm test` passe par `tools/run-vitest.mjs`. Ce script normalise la lettre du lecteur : un `c:\` en minuscule fait charger Vitest deux fois par Vite 8.

## Parcours jury (5 minutes)

1. **Musée** : ouvrir `/museum.html` (simulation). L'introduction de « L'Atelier des Objets Vivants » se replie ; « Entrer dans l'atelier » amène sur l'objet de la vitrine A (chaussettes).
2. **Chaussettes** : image, coloris, taille et trois atouts sont visibles d'emblée. Deux coloris sont grisés, avec la raison affichée (indisponibles au relevé, statut `CORRUPTED`). Choisir « noir fumé » change la galerie. Le « i » d'un atout donne sa source en clair.
3. **Taille** : ouvrir « Guide des pointures » et cliquer 41. MORPH répond « taille 39/42 » et sélectionne la pastille 39/42, d'après les pointures que couvre chaque taille.
4. **Le vélo** : dans l'application autonome, choisir le vélo sur l'accueil ou dans l'en-tête. La page se recompose en Performance Studio. Dans le musée, la vitrine B ou « Objet suivant » mènent au même résultat.
5. **Studio** : toucher le « + » de la fourche, puis choisir « Roues » dans le rail. La loupe montre le gros plan officiel, puis une vue rapprochée de la photo officielle. Chaque explication est citée mot pour mot.
6. **Trouver ma taille** : le bouton du premier écran mène à la saisie. Saisir 181 cm. Le texte officiel donne L, l'infographie M ou L : l'écart est affiché, et la taille XXL n'est jamais proposée.
7. **Expert** : toutes les sections s'ouvrent ; la géométrie vérifiée, la matrice par taille et les 14 poids officiels (« Plusieurs valeurs officielles ») apparaissent.
8. **Lecture simplifiée** puis **Aa → Écouter le résumé** : un parcours court, un texte plus grand et une synthèse vocale en français.
9. **Transparence** : « Pourquoi cette expérience ? » détaille les règles et le score (−6 contre +9). Les prix relevés ne s'affichent qu'à la demande, avec leur date.
10. **Retour au musée** : « Objet suivant » ou « Retour au musée », en haut et en fin de page.

## Architecture

```
data/                    JSON officiels (épinglés, jamais modifiés) + annotations curées et vérifiées
src/data/                validation (Zod), normalisation, provenance, conflits        → docs/DATA_MODEL.md
src/engine/              décision Essential/Performance, composition, contenu par mode → docs/ENGINE.md
src/client.ts            API sûre pour le navigateur (sans Zod ni JSON brut)
src/app/                 application React : deux mises en page, système de design CSS
src/integration/         adaptateur mountMorph / MorphProductPage                      → docs/INTEGRATION.md
src/museum/, museum.html harnais simulant le musée
tests/                   Vitest : données, moteur, annotations, rendu SSR
e2e/                     Playwright : parcours, accessibilité (axe), mouvement réduit, images, bundle
```

Choix techniques : React 19, Vite 8, TypeScript 7, Zod 4 (au build uniquement), Vitest 5 et Playwright avec axe-core. Les polices sont auto-hébergées (Fraunces, Instrument Sans, Archivo, IBM Plex Mono). Les animations utilisent CSS et l'API View Transitions, sans Motion ni GSAP : le besoin (transition entre produits, apparition des images, impulsion du point actif) ne justifiait pas une dépendance. Tout est coupé si l'utilisateur demande moins d'animations.

## Documentation

- [Cahier des charges](docs/CAHIER_DES_CHARGES.md)
- [Audit des données — Phase 06](docs/AUDIT_DONNEES_PHASE_06.md)
- [Modèle de données normalisé](docs/DATA_MODEL.md)
- [Moteur adaptatif](docs/ENGINE.md)
- [Intégration au musée](docs/INTEGRATION.md)
- [Captures d'écran](docs/screenshots/)
- [Scripts d'audit](tools/audit/README.md)

## Limites connues

- **Intégration réelle au musée non réalisée** : le dépôt principal n'était pas disponible. L'adaptateur est testé contre un harnais qui le simule. La typographie, les routes et les libellés du musée y sont des emplacements provisoires, configurables par jetons et options de navigation.
- **Typographie française** : les chaînes d'interface utilisent une espace simple avant « : » ; une espace insécable fine serait plus juste.
- **Paramètres CDN non documentés** : le redimensionnement des images (`?format=auto&quality=…&f=…`) n'est pas documenté. L'URL officielle sert toujours de repli (testé). Une taille pas encore en cache peut mettre une dizaine de secondes à arriver.
- **Avis** : les données ne contiennent que la note agrégée, sans échelle. Il n'y a pas d'avis rédigés, donc ni tri ni résumé.
- **Données absentes** : atelier, pièces détachées et impact carbone du vélo ne sont pas dans les données ; MORPH le dit au lieu d'inventer.
- **Annotations curées** : la transcription de la géométrie et le placement des points d'anatomie ont été faits et vérifiés par l'assistant. Une relecture humaine reste recommandée.
- **Synthèse vocale** : elle dépend des voix installées dans le navigateur ; le bouton est désactivé sans `speechSynthesis`.

Les fichiers `data/chaussettes.json` et `data/velo.json` sont les jeux de données officiels du défi. Ils sont épinglés dans `data/official-manifest.json` et ne doivent jamais être modifiés.
