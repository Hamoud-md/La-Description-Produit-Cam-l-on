# Moteur adaptatif MORPH (Gates 02 à 05)

Le moteur transforme un `ProductModel` normalisé (voir [DATA_MODEL.md](DATA_MODEL.md)) en deux objets de données pures, sans dépendance à React ni au DOM :

```ts
import { resolveExperience, buildContent } from './src/client';

const config = resolveExperience(product, { mode: 'expert' }); // ExperienceConfig
const content = buildContent(product, 'expert');               // ProductContent
```

- **Déterministe** : mêmes entrées, même sortie (tests sur modèle gelé).
- **Sérialisable** : `JSON.parse(JSON.stringify(x))` redonne `x` (aucune fonction, aucune date).
- **Indépendant des noms** : aucune règle ne lit un titre, un identifiant ou un nom de fichier. Renommer un produit ne change rien (testé).
- **Compilé sans DOM ni Node** : `npm run build:lib` compile `src/data` et `src/engine` avec `lib: ES2022` et `types: []`.

Code : [`src/engine/`](../src/engine/). Tests : [`tests/engine.test.ts`](../tests/engine.test.ts) et [`tests/render.test.tsx`](../tests/render.test.tsx).

## 1. Décision Essential / Performance

`decideExperience()` évalue une liste fixe de règles pondérées sur les capacités détectées (`detectCapabilities`). Le score est la somme des poids des règles appliquées : au-dessus de 0, expérience Performance ; sinon Essential (une égalité donne Essential, l'expérience la plus calme).

| Règle | Poids | Chaussettes | Vélo |
|---|---:|:---:|:---:|
| Famille « matériel » | +2 | | ✓ |
| Famille « habillement » | −2 | ✓ | |
| Au moins 30 lignes de fonctionnalités | +2 | | ✓ (95) |
| 10 lignes ou moins | −1 | ✓ (2) | |
| Au moins 2 tableaux par taille | +1 | | ✓ (6) |
| Taille selon une mesure du corps | +1 | | ✓ |
| Taille par correspondance d'étiquette | −1 | ✓ | |
| Notice ou limite d'usage | +1 | | ✓ |
| Au moins 3 gros plans annotés | +1 | | ✓ (6) |
| Public confirmé ou expert | +1 | | ✓ |
| Public débutant ou tous niveaux | −1 | ✓ | |
| Au moins 3 coloris | −1 | ✓ (4) | |
| **Score** | | **−6 → Essential** | **+9 → Performance** |

Chaque règle porte son libellé et la valeur observée (`evidence`). L'interface les affiche dans « Pourquoi cette expérience ? ». Un hôte peut forcer l'expérience (`kind`) : la décision calculée reste visible et `overridden` vaut `true`.

## 2. Composition

`composeSections()` part d'un catalogue de 18 sections, ordonné et pondéré différemment par chaque gabarit :

- **Essential (`editorial-split`)** : galerie fixe à côté d'une colonne de décision (coloris, taille), puis un flux éditorial. Le choix vient d'abord.
- **Performance (`cinematic-scroll`)** : visuel plein cadre, bandeau de chiffres clés, puis chapitres numérotés (anatomie, taille, spécifications). L'exploration vient d'abord.

Une section que les données ne peuvent pas soutenir est retirée et listée dans `layout.omitted` avec sa raison (par exemple « Aucune annotation de composants vérifiée »). `composeInteractions()` fait de même pour les interactions. `composeTheme()` reprend la couleur du coloris comme accent et choisit l'encre selon la luminance relative WCAG.

### Révélation progressive (`disclosure`)

Chaque section composée porte une politique d'affichage, calculée par `sectionDisclosure(emphasis, mode)` :

| | Section principale | Autres sections |
|---|---|---|
| Débutant | `always` (toujours ouverte) | `collapsed` (repliée, avec sa raison en accroche) |
| Expert | `always` | `open` (ouverte, repliable) |
| Lecture simplifiée | `always` | `open`, sauf les références (`collapsed`) |

Rien n'est retiré par cette politique : une section repliée reste dans la page et s'ouvre d'un clic ou au clavier. Les avertissements (conflits de taille, coloris indisponibles, données manquantes) sont dans des sections principales ou dans le corps des outils, et restent donc visibles.

### Transformation (`describeTransformation`)

`describeTransformation(from, to)` compare deux `ExperienceConfig` : gabarit, nombre de sections, sections ouvertes, outils d'exploration, surface (`light` / `dark`), mouvement et densité. Il renvoie aussi `toolsAdded`, `toolsRemoved` et `kindChanged`. Cette comparaison reste disponible pour un hôte ou un outil d'audit ; l'interface montre le changement par la transition de vue, sans panneau de texte. `ExperienceConfig.schemaVersion` vaut 2 depuis l'ajout de `disclosure` et le passage de la surface à `light` / `dark`.

## 3. Modes de contenu

| Mode | Sections | Texte |
|---|---|---|
| Débutant | Toutes celles soutenues par les données, sauf la géométrie | Premières phrases des bénéfices, lexique |
| Expert | Toutes, y compris la géométrie vérifiée ; densité « dense » | Textes complets, poids détaillés, sources visibles |
| Lecture simplifiée | Parcours de décision uniquement (choix, taille, bénéfices, questions, transparence) | Phrases courtes, pas de lexique, police plus grande, animations d'ambiance coupées |

## 4. Contenu fidèle aux données

`buildContent()` sélectionne et ordonne ; il ne reformule jamais un fait produit. Chaque phrase porte une origine :

- `official` : extrait verbatim. Un test vérifie que chaque phrase officielle se retrouve dans le JSON officiel, au chemin indiqué par sa source.
- `derived` : calculée à partir de valeurs officielles (comptes, correspondances, comparaisons), avec ses sources.
- `editorial` : rédaction MORPH, limitée aux définitions du lexique et aux mentions « information non disponible ». Elle n'a jamais de source produit.

Les **questions guidées** (taille, usage, coloris, poids, entretien, durabilité, accessoires, avis, environnement) sont répondues de façon déterministe, avec un statut : réponse complète, partielle ou indisponible. Exemples de garde-fous testés :

- Le poids du vélo n'est jamais réduit à une valeur : les 14 déclarations restent visibles avec leur contexte.
- La taille XXL n'est jamais proposée, et l'écart entre le texte et l'infographie est signalé.
- La fourche carbone ne devient jamais un « vélo carbone » ou un « cadre carbone ».
- Aucun prix n'apparaît dans la configuration ni dans le contenu.
- Les avis : seule la note agrégée existe (échelle non précisée). L'absence d'avis rédigés est dite : aucun tri ni résumé de commentaires n'est simulé.

**Pas d'IA externe.** Le niveau 4 du défi (adaptation au niveau de l'utilisateur) est couvert par ce moteur déterministe et local. Aucune clé ni aucun appel réseau n'est nécessaire.

## 5. Données curées ajoutées au Gate 04

- [`data/annotations/anatomy.json`](../data/annotations/anatomy.json) : 9 points placés sur l'image de profil officielle. Chaque explication est un extrait verbatim de la fonctionnalité citée. Les positions ont été vérifiées sur des captures navigateur.
- [`data/annotations/accessories.json`](../data/annotations/accessories.json) : 6 accessoires, références ou compatibilités cités par le texte officiel, chacun avec son chemin JSON.

Le normaliseur rejette toute entrée dont l'extrait est introuvable ou dont la référence ne figure pas dans la citation. L'entrée rejetée devient un `curated-note` signalé (tests de falsification dans [`tests/curated.test.ts`](../tests/curated.test.ts)).

## 6. Produit synthétique

[`tests/fixtures/synthetic-product.json`](../tests/fixtures/synthetic-product.json) est une gourde fictive, sans guide des tailles, sans annotation et de famille inconnue. Elle sert uniquement aux tests et n'est jamais affichée. Le moteur la classe en Essential, retire les sections sans données et répond « information non disponible ». Rendue côté serveur par React, elle produit une page valide. Rendue plus technique par mutation, elle passe en Performance.
