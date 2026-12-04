# Modèle de données normalisé — MORPH

**Statut :** Gates 01 à 07 implémentés (modèle étendu au Gate 04 : `anatomy`, `accessories`) · **Date :** 3 décembre 2026
**Code :** `src/data/` · **Tests :** `tests/` · **Contrat de types :** [`src/data/model/product.ts`](../src/data/model/product.ts)

## 1. Chaîne de traitement

```
data/chaussettes.json ─┐                       data/annotations/*.json (enrichissement tracé)
data/velo.json ────────┤                                   │
                       ▼                                   ▼
          validateRawSupermodel (Zod) ──► normalizeProduct(raw, dataset, enrichment)
                       │ erreurs avec chemin JSON          │
                       ▼                                   ▼
                 DataError[]                         ProductModel ──► detectCapabilities()
```

- `loadOfficialProducts()` charge les deux jeux et l'enrichissement, et renvoie `{ products, errors }` **sans jamais lever d'exception**.
- `normalizeProduct()` est pure et déterministe. Elle ne modifie jamais l'entrée (vérifié sur une entrée gelée).
- Le code de `src/` n'utilise aucune API Node ni DOM : le build est compilé sans aucun type d'environnement.

## 2. Principes

| Règle | Mise en œuvre |
|---|---|
| Les JSON officiels sont la référence | Empreintes épinglées dans `data/official-manifest.json`, vérifiées par les tests et par `tools/audit/verify-provenance.mjs` |
| Provenance explicite | Chaque fait porte une `SourceRef` : `official` (chemin JSON, et la ligne exacte pour les textes multilignes), `annotation` (fichier, entrée, méthode) ou `measurement` (fichier généré, date) |
| Aucune correction silencieuse (décision 6) | Les valeurs divergentes sont conservées comme `Claim` (valeur, portée, contexte, source) ; le conflit est signalé dans `issues` |
| Repli explicite | Un champ facultatif absent donne `null` ou `[]`, jamais une valeur inventée |
| Aucun champ perdu sans le savoir | `src/data/fieldRegistry.ts` classe chaque clé (supermodèle, modèle, SKU) ; un test échoue si une clé apparaît sans être classée |

## 3. `ProductModel` — correspondance des champs

| Champ normalisé | Source officielle | Remarques |
|---|---|---|
| `id` | `supermodelId` | |
| `dataset` | manifeste + `freshness.loaderUpdateDate` | `capturedAt` = date du relevé |
| `identity.title` / `brand` / `brandLogoUrl` | `webLabel` / `brandLabel` / `brandLogoUrl` | Marque affichée telle quelle (voir la note « Artengo ») |
| `identity.nature` / `family` / `natureGroups` | `natureLabel` / `parentProductNatureLabel` / `productNatureGroupLevel1-2` | |
| `narrative.catchline` / `designedFor` | `catchline` / `designedFor` | `TextBlock` : texte verbatim plus lignes |
| `audience.practiceLevels` | `structurationValues[type = « niveau de pratique »]` | |
| `audience.genders` / `sports` | `genderSuitabilities[].name` / `sports[].sportLabel` | Métadonnées de classement |
| `attributes` / `notApplicableAttributes` | `structurationValues[]` | Les valeurs « non concerné » sont isolées, pas supprimées |
| `benefits` | `productBenefits[]` | Pictogramme : identifiant seul, aucune URL dans les données |
| `features` | `functionalities[]` | |
| `sizeKeyedTables` | lignes « XS - 400 mm », « M/L : 172,5 mm »… des `functionalities` | Source à la ligne près, légende verbatim |
| `variants[]` | `models[]` | Coloris, composition analysée, images, tailles, intégrité, disponibilité, avis accessibles |
| `variants[].sizes[]` | `models[].skus[]` | `label` = `size` ; `covers` = `sizeGroups[].sizeGroupItems[].label` (par exemple `2XL` pour XXL) |
| `sizing` | SKU et tables de plages en cm | `lookup` : `covered-label` (pointure → taille), `body-height` (taille du cycliste) ou `none` |
| `facts.weightClaims` | `communicationWeight`, attribut « poids », avantages « … kg en taille X », tables en kg, `skus[].weight` | Toutes conservées |
| `facts.bodyRangeClaims` | Texte officiel plus transcription de l'infographie | Le texte est la référence d'affichage |
| `care` | `careSymbols`, `careInstructions`, `maintenanceAdv`, `storageAdv` | `maintenanceAdv` = `careInstructions` (redondance signalée) |
| `trust` | `labTests`, `guarantee`, `usageRestriction`, `notice` | Garantie : nombre de tête sans unité déclarée ; manuel PDF de 81 Mo (mesuré) |
| `reviews` | `reviews` | `scaleMax: null` : échelle non déclarée |
| `environment` | `climateImpactKgCO2e` | `isBreakdownComplete` calculé |
| `infographics` | `data/annotations/infographics.json` | Transcriptions vérifiées deux fois |
| `anatomy` *(Gate 04)* | `data/annotations/anatomy.json` + `functionalities[].functionalityValue` | Points placés visuellement ; extrait verbatim vérifié, sinon rejeté |
| `accessories` *(Gate 04)* | `data/annotations/accessories.json` + chemin JSON cité | Citation et référence vérifiées, sinon rejetées |
| `commercial` | `skus[].price`, `previousPrice`, `discount*`, `priceStart/End`, `itemQuantity` | `displayByDefault: false` et `captureLabel` obligatoire |
| `issues` | calculé, plus `data/annotations/notes.json` | Conflits, trous de couverture, incohérences, notes citées |

La liste exhaustive des clés exclues et de leurs motifs se trouve dans [`src/data/fieldRegistry.ts`](../src/data/fieldRegistry.ts). Elle couvre les catégories, la logistique, les canaux, les classements, les GTIN, les prix HT, les messages promotionnels et les UUID non résolubles.

## 4. Décisions appliquées

| # | Décision | Comportement vérifié par les tests |
|---|---|---|
| 1 | Prix masqués par défaut | `commercial.displayByDefault === false`, libellé « Prix relevé le 16/11/2026 — donnée historique, non contractuelle et non mise à jour. », `isOfferExpired()` (promotion vélo terminée après le 05/12/2026 à 23:00 UTC) |
| 2 | Chaussettes noires désactivées | Modèle 962376 : `availabilityAtCapture: 'unavailable'`, `selectable: false`, avis `UNAVAILABLE_AT_CAPTURE` en français |
| 3 | Plages de taille du vélo : texte officiel | `sizing.bodyRanges` issues du texte ; `lookupByBodyHeight()` renvoie **toutes** les plages correspondantes (165 cm → XS et S), ne choisit jamais ; XXL jamais proposé ; écart avec l'infographie signalé |
| 4 | Images CDN optimisées avec repli | `imageSources()` → `src` optimisée, `srcSet`, **`fallbackSrc` = URL officielle** ; aucune optimisation hors du CDN Decathlon ; jamais d'agrandissement |
| 5 | Tableau de géométrie | 11 lignes × 5 tailles, transcrites et vérifiées deux fois (600 px puis 1400 px), valeurs re-testées une par une |
| 6 | Conflits conservés | Vélo : 14 poids (dont 2 sans taille) ; 10 plages de taille (5 du texte, 5 de l'image) |
| 7 | `CORRUPTED` traité avec prudence | Tout état ≠ `ACTIVE` → `recordIntegrity: 'undocumented-state'`, jamais sélectionnable (modèles 962376 et 8488911) |
| 8 | Scripts d'audit | `tools/audit/` (voir son README) |

## 5. Données absentes ou non prises en charge

| Donnée | État | Conséquence |
|---|---|---|
| Plage de taille pour le XXL du vélo | Absente de tous les guides | Avis `SIZE_NOT_COVERED_BY_GUIDE` et problème `coverage-gap:size-guide` |
| Unité de la garantie | Non déclarée | `unitStated: false` ; ne jamais ajouter « ans » au nombre de tête |
| Échelle des avis | Non déclarée | `scaleMax: null` |
| Pictogrammes (entretien, avantages) | Identifiants sans URL | Libellés texte uniquement |
| Textes alternatifs des chaussettes | Absents | Texte généré factuel (« … — image n sur N ») ; annotation possible plus tard |
| Images « context » | Tableaux vides | Le rôle des images du vélo vient de `image-roles.json` |
| Composants structurés du vélo | Absents | Tables extraites du texte, à la ligne près ; l'Anatomy Explorer s'appuie sur `anatomy.json` (extraits cités) |
| Cote « BB » de la géométrie | Légendée mais sans valeur | Aucune valeur inventée |
| Textes rédigés pour débutant ou expert | Absents | Sélection d'extraits verbatim et phrases calculées ; voir [ENGINE.md](ENGINE.md) |
| Avis rédigés | Absents (seule la note agrégée existe) | Aucun tri ni résumé d'avis : l'absence est affichée |
| Disponibilité en atelier, pièces détachées | Absentes (`sparePartsUrl` relatif, domaine inconnu) | Non affichées ; mention « information non disponible » |
| `similarModels` / `recommendedModels` | UUID non résolubles | Aucune recommandation |
| Sémantique de `state`, `rankings`, `eligible` | Non documentée | Non interprétée |

## 6. Utilisation

```ts
import { loadOfficialProducts, detectCapabilities, lookupByCoveredLabel, lookupByBodyHeight, imageSources } from './src';

const { products, errors } = loadOfficialProducts(); // errors: [] avec les données actuelles
const [socks, bike] = products;
lookupByCoveredLabel(socks.sizing, '40');            // { status: 'match', sizes: ['39/42'] }
lookupByBodyHeight(bike.sizing, 165);                // { status: 'match', ranges: [XS, S], uncoveredSizes: ['XXL'] }
const { src, srcSet, fallbackSrc } = imageSources(bike.variants[0].images[0]);
detectCapabilities(bike).sizing.lookup;              // 'body-height'
```

## 7. Suite

Le moteur adaptatif, l'interface et l'intégration qui consomment ce modèle sont décrits dans [ENGINE.md](ENGINE.md) et [INTEGRATION.md](INTEGRATION.md). Dans le navigateur, seul le modèle normalisé est livré : il est produit au build par le plugin Vite, et ni le JSON brut ni Zod ne sont embarqués (testé dans `e2e/bundle.spec.ts`).
