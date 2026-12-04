# Audit des données — Phase 06 (MORPH V1.0)

**Date :** 3 décembre 2026 · **Statut :** audit **validé** le 03/12/2026 — décisions appliquées au Gate 01 (voir §9 et `docs/DATA_MODEL.md`)
**Périmètre :** `data/chaussettes.json`, `data/velo.json`, médias référencés. Aucun code applicatif écrit.

---

## 1. Provenance et intégrité

| Fichier | Taille | SHA-256 | Identique à la source officielle |
|---|---|---|---|
| `data/chaussettes.json` | 212 140 o | `907efab5…b0ec7c` | Oui |
| `data/velo.json` | 158 574 o | `31c124cb…ed51` | Oui |

- Source : dépôt `Weamix/nuit_info_2026_decathlon_smart_description`, commit HEAD `c3f9b652a2` (2 déc. 2026). Les deux fichiers locaux sont identiques octet par octet aux fichiers téléchargés depuis ce commit.
- Le README officiel du défi précise : *« vous êtes libres de l'enrichir ou d'y ajouter d'autres équipements Decathlon »*. L'enrichissement est donc autorisé par le défi, mais la spécification doit en fixer les règles de traçabilité (voir §8).
- Encodage : UTF-8 valide, sans BOM, fins de ligne LF, aucun caractère de remplacement (U+FFFD) ni mojibake. Caractères non ASCII : é è à ê É ’ ° º.
- Date de l'extraction : `freshness.loaderUpdateDate` = 2026-11-16 (chaussettes 05:48Z, vélo 13:23Z). `expiryDate` = `null`.

## 2. Schéma réel

Chaque fichier contient **un objet « supermodel »** (pas de tableau), découpé en `models[]` (coloris), eux-mêmes découpés en `skus[]` (tailles).

```
Supermodel (55 clés chaussettes / 56 clés vélo)
├─ identité : supermodelId, webLabel, brandLabel, brandLogoUrl, natureLabel,
│             parentProductNatureLabel, productNatureGroupLevel1/2, commercialProductNature
├─ discours : catchline, designedFor, description (HTML), labTests, guarantee
├─ contenu technique : productBenefits[], functionalities[], structurationValues[]
├─ entretien : careSymbols[], careInstructions[], maintenanceAdv, [storageAdv]
├─ usage : sports[], sportGroups[], sportDisciplines[], [sportActivities[]], genders[],
│          genderSuitabilities[], [usageRestriction], [notice]
├─ avis : reviews { notation, count }
├─ [climateImpactKgCO2e] (chaussettes seulement)
├─ bruit commercial/technique : categories*, categoryLocationTriggers, rankings[],
│          varianceCodes[], availableColors[], types, productOrigin, url, supermodelPath…
└─ models[]
   ├─ modelId, varianceCode, webLabel, colors[{colorLabel,colorHexa}], genericColors[]
   ├─ composition (chaîne libre), medias.images.product[] / context[] (toujours vide)
   ├─ availableOnline, isModelAvailable, [similarModels[], recommendedModels[]] (UUID)
   └─ skus[]
      ├─ skuCode, size, sizeGridId, sizeValueSortOrder (chaîne), sizeGroups[].sizeGroupItems[]
      ├─ weight { value, unitText }, [itemQuantity], state
      ├─ prix : price, [previousPrice], discountType, [discountRate], priceStart, [priceEnd]…
      └─ logistique : availableInStores[], channelOffers[], minimumDeliveryCosts[], leadTimes[],
                      gtins[], seller, fulfiller, stickers[], sales {J-1,J-15,J-30} (vides)
```

**Écarts de schéma entre les deux fichiers** (les champs concernés doivent être optionnels dans le validateur) :

| Présent uniquement dans | Champs |
|---|---|
| chaussettes | `climateImpactKgCO2e`, `sportActivities`, `models[].similarModels`, `models[].recommendedModels`, `skus[].itemQuantity`, `skus[].pricePerUnit`, `skus[].outOfStock` |
| vélo | `notice`, `storageAdv`, `usageRestriction`, `models[].rankings`, `skus[].previousPrice*`, `skus[].discountRate`, `skus[].discountStartDate/EndDate`, `skus[].priceEnd` |

Profils complets (chemin, types, cardinalités, exemples) régénérables avec les scripts décrits au §9.

## 3. Volumétrie utile

| Indicateur | Chaussettes | Vélo |
|---|---|---|
| Modèles (coloris) | 4 | 1 |
| SKU (tailles) | 12 (3 par coloris) | 6 |
| Grille de tailles | `Z272` « taille de chaussure » : 35/38, 39/42, 43/46 | `Z200` « taille » : XS, S, M, L, XL, XXL |
| `productBenefits` | 3 | 5 |
| `functionalities` | 1 | 14 (texte long structuré par lignes) |
| `structurationValues` | 13 | 19 (dont 7 « non concerné ») |
| Images produit | 28 (5 à 11 par coloris) | 12 |
| Niveau de pratique | « débutant », « tous niveaux » | « confirmé » |
| Famille | `HABILLEMENT` / Textile | `MATERIEL` / mobilité |

Ces écarts suffisent à piloter le moteur de capacités **sans référence au nom du produit** (Gate 02).

## 4. Correspondance avec le modèle normalisé

> La spécification annonce un « modèle normalisé » mais ne le définit pas. Proposition ci-dessous (à valider).

| Champ normalisé | Source brute | Transformation / remarque |
|---|---|---|
| `id` | `supermodelId` | — |
| `source.capturedAt` | `freshness.loaderUpdateDate` | Affiché avec toute donnée commerciale |
| `title` | `webLabel` | — |
| `brand.name` / `brand.logoUrl` | `brandLabel` / `brandLogoUrl` | Voir incohérence C4 |
| `family` | `parentProductNatureLabel`, `productNatureGroupLevel1/2.label` | Signal de capacité |
| `pitch` | `catchline` | `\n` → paragraphes |
| `designedFor` | `designedFor` | `description` ignoré : c'est `<p>` + `designedFor` à l'identique dans les 2 fichiers |
| `practiceLevels[]` | `structurationValues[type="niveau de pratique"]` | — |
| `attributes[]` | `structurationValues[]` | Regroupés par `structurationTypeLabel` ; valeurs « non concerné » exclues ; unités dans des chaînes (« 10,5 kg », virgule décimale) |
| `benefits[]` | `productBenefits[]` | `{label, text, pictoId}` ; pictos = identifiants sans URL |
| `features[]` | `functionalities[]` | `{title, body}` ; titres en MAJUSCULES côté vélo → normaliser la casse à l'affichage |
| `variants[]` | `models[]` | `{modelId, colorLabel, colorHex, genericColor, composition, images[], sizes[]}` |
| `variants[].sizes[]` | `skus[]` | `{skuCode, label: size, order: Number(sizeValueSortOrder), covers: sizeGroupItems[].label, weightKg}` |
| `variants[].listedAvailable` | `isModelAvailable`, `skus[].availability` | Instantané du 16/11, jamais présenté comme stock réel |
| `materials` | `models[].composition` | Format « Partie: x% Matière, … » à parser |
| `care` | `careSymbols[].careSymbolLabel`, `careInstructions[]`, `maintenanceAdv`, `storageAdv?` | `careInstructions` et `maintenanceAdv` sont redondants |
| `trust.labTests` | `labTests` | — |
| `trust.guarantee` | `guarantee` | Format « années\ndétails » : `'1'` / `'2\nGarantie à vie pour le cadre…'` |
| `trust.usageRestriction` | `usageRestriction?` | — |
| `trust.manualUrl` | `notice?` | PDF de 81,3 Mo → lien externe uniquement |
| `reviews` | `reviews` | Note et nombre uniquement, aucun texte d'avis |
| `environment?` | `climateImpactKgCO2e?` | Chaînes → nombres ; décomposition incomplète (C10) |
| `commercialSnapshot?` | `skus[].price`, `previousPrice`, `discount*`, `currency`, `itemQuantity` | Exclu de l'affichage par défaut (voir décision D1) |

**Champs écartés** (bruit, sémantique inconnue, ou données non exploitables) : `categories*`, `categoryLocationTriggers`, `rankings`, `varianceCodes`, `availableColors` (redondant avec `models[].colors`), `sales` (objets vides), `availableInStores`, `channelOffers`, `minimumDeliveryCosts`, `minimumLeadTimes`, `leadTimes`, `gtins`, `seller`, `fulfiller`, `partner*`, `stickers`, `commercialMessages`, `state`, `similarModels` / `recommendedModels` (UUID non résolubles), `types`, `productOrigin`.

## 5. Incohérences et données manquantes vérifiées

| # | Constat | Preuve | Impact |
|---|---|---|---|
| C1 | **Poids du vélo contradictoire** | `communicationWeight` 11.3 kg et `skus[].weight` 11.3 kg ; structuration « 10,5 kg » ; bénéfice « 10,88 kg en taille M » ; fonctionnalité « POIDS DU VELO » XS 10,50 → XL 10,98 | Ne jamais afficher un poids unique sans préciser le contexte |
| C2 | **Taille XXL non documentée** | 6 SKU (XS→XXL ; libellé `2XL` dans `sizeGroupItems`) mais tous les guides (texte et images) s'arrêtent à XL. XXL : `END_OF_LINE`, 0 magasin | Le guide de taille vélo ne peut pas couvrir XXL |
| C3 | **Plages de taille cycliste contradictoires** | Texte JSON : XS 154–165, S 165–173, M 173–180, L 180–188, XL 188–200 cm. Image n° 4 : 155/166, 166/173, 173/181, 181/186, 186/196 | Une source de référence doit être fixée (décision D3) |
| C4 | **Marque des chaussettes** | `brandLabel` = « DECATHLON », mais `catchline`, `labTests` et la fonctionnalité citent « Artengo » ; les images des modèles 962376 et 8488911 portent « ARTENGO », celles de 8795952 et 8795951 un autre logo | Deux générations de produit sous un même supermodel |
| C5 | Public ciblé des chaussettes | `designedFor` : « joueur de tennis DEBUTANT » ; `sports` : 16 sports de raquette et de pelote ; niveaux « débutant » et « tous niveaux » | Discours à dériver prudemment |
| C6 | `state = CORRUPTED` | 6 SKU sur 12 (modèles 962376 et 8488911), dont des SKU `availability=true` | Sémantique inconnue → champ ignoré |
| C7 | Coloris noir 962376 indisponible | `availableOnline=false`, `isModelAvailable=false`, `outOfStock=true`, 0 magasin, `END_OF_LINE` | « Variantes réellement disponibles » = 3 coloris (décision D2) |
| C8 | Prix des chaussettes différents selon le coloris | 3,00 € / 3,79 € / 3,99 € par lot de 3 (`itemQuantity`=3) | Aucun prix unique |
| C9 | Promotion vélo bientôt expirée | 1 149,99 € au lieu de 1 349,99 € (`priceEnd` 2026-12-05T23:00Z) ; prix indicatif 1 500 € ; autocollant « Économisez en pack » | Prix faux après le 5 décembre |
| C10 | Bilan carbone incomplet | total 1,453 kg CO2e, mais endOfLife + production (« 0 ») + transport + use = 0,494 ; ~0,959 non expliqué | Ne pas présenter la décomposition comme complète |
| C11 | Pas d'URL pour les pictogrammes | `careSymbolPicto` et `productBenefitPicto` ne sont que des identifiants | Pictos officiels inutilisables sans deviner une URL |
| C12 | Pas de textes alternatifs, pas de rôle d'image | `medias.images` = `{url, media}` ; `context[]` vide alors que l'image vélo n° 2 est une photo d'ambiance et que les n° 4 et 5 sont des infographies | Classement et textes alternatifs à rédiger (annotation) |
| C13 | Composants du vélo en texte libre uniquement | Aucun champ structuré « composant » ; tout est dans 14 `functionalities` (listes « XS - 400 mm », etc.) | L'Anatomy Explorer nécessite une annotation curée |
| C14 | Géométrie complète uniquement en image | Image n° 5 : ST, HT, TT, HTA, STA, CS, FL, FR, stack, reach, E par taille | Absente du JSON ; transcription nécessaire si on veut l'exposer en texte |
| C15 | Chaussettes : aucune donnée de pointure fine | Seulement 35–46 par groupes de 4 ; ni demi-pointure, ni longueur de pied, ni conseil « entre deux tailles » | Le Smart Fit est limité à pointure → taille |
| C16 | Matériaux du vélo | `composition` = « Cadre: 100.0% Aluminium » seulement ; la fourche carbone n'apparaît que dans le texte | Capacité « matériaux » pauvre pour le vélo |

Cohérences confirmées (utilisables sans réserve) : charge maximale 110 kg (3 sources), disques 160 mm (3 sources), pneus 45 mm Hutchinson Touareg (texte et image n° 11), transmission SRAM Apex 1x12 (texte et image n° 6), composition des chaussettes identique sur les 4 modèles.

## 6. Médias

- **42 URL vérifiées, 42 réponses HTTP 200** (40 images produit et 2 logos). Le PDF `notice` répond aussi en 200 (signature `%PDF-1.4`, 81 318 410 octets).
- Hôte unique `contents.mediadecathlon.com` ; JPEG progressif ; `Access-Control-Allow-Origin: *` ; `Cache-Control: max-age=2592000`. Aucun doublon d'URL ni de ressource. Pour toutes les images, `url` = `resource/name.extension`.
- Originaux lourds : chaussettes de 2363 à 3957 px de côté (90 à 680 Ko), vélo de 2000 à 8000 px (jusqu'à **6,5 Mo**, environ 17 Mo pour l'ensemble). Mesuré sur ce poste : 2 à plus de 30 s par original.
- **Redimensionnement CDN vérifié** : `?format=auto&quality=70&f=800x800` fait passer l'image n° 2 de 6 518 219 o (7505×5003) à 44 086 o (800×533) en conservant le ratio. Ce paramètre n'est pas documenté : prévoir un repli sur l'URL d'origine.
- Ratios : toutes les images sont carrées, sauf l'image vélo n° 2 (3:2).

**Rôle des images du vélo** (classement visuel, à stocker comme annotation curée) :

| N° | Contenu | Usage proposé | `functionalities` liées |
|---|---|---|---|
| 0 | Profil latéral sur fond neutre | **Base des points interactifs de l'Anatomy Explorer** | toutes |
| 1 / 3 | Vues 3/4 avant et arrière | Galerie | — |
| 2 | Photo d'ambiance, 3 cyclistes gravel | Visuel héros (Performance) | GAMME GRAVEL AF |
| 4 | Infographie des tailles (cm, entrejambe, hauteur de selle) | Guide de taille, nécessite un texte alternatif détaillé | CHOISIR LA TAILLE (en conflit, C3) |
| 5 | Infographie de géométrie | Mode Expert, nécessite un tableau accessible | — (C14) |
| 6 | Gros plan transmission (cassette, dérailleur, pédalier Apex) | Zoom sur un composant | TRANSMISSION |
| 7 | Poste de pilotage, leviers | Zoom sur un composant | POSTE DE PILOTAGE, FREINAGE |
| 8 | Roue avant, fourche, disque | Zoom sur un composant | FOURCHE, FREINAGE, ROUES |
| 9 | Selle et tige de selle | Zoom sur un composant | POSITION |
| 10 | Nœud de selle, haubans | Zoom sur un composant | CADRE |
| 11 | Pneu Touareg « tubeless ready » | Zoom sur un composant | PNEUS |

Chaussettes : packshots, vues portées et gros plans. Aucune image ne contient de guide des tailles.

## 7. Risques d'architecture

| # | Risque | Mesure proposée |
|---|---|---|
| R1 | Extraire automatiquement les composants du texte libre est fragile et peut produire des affirmations fausses | Fichier d'annotations versionné (`data/annotations/*.json`), séparé du JSON officiel. Chaque entrée cite **un extrait verbatim** et son chemin source. Un test vérifie que chaque extrait existe tel quel dans le JSON officiel |
| R2 | Les coordonnées des points interactifs n'existent pas dans les données | Coordonnées en % sur l'image n° 0, stockées dans l'annotation ; test d'existence de l'image référencée |
| R3 | Avec seulement 2 produits, le moteur risque d'être réglé sur eux et codé en dur (Gate 02) | Règles fondées sur les signaux du §3 ; tests sur des jeux de données mutés (fixtures dérivées, sans `functionalities`, sans tailles…) |
| R4 | Données commerciales périmées (C9) | Masquées par défaut ; sinon libellé « relevé le 16/11/2026 » |
| R5 | Poids et latence des images | Variantes redimensionnées, `width`/`height` explicites, chargement différé, repli sur l'original ; envisager une copie locale pour une démonstration jury hors ligne (D4) |
| R6 | HTML dans `description` | Champ non utilisé (redondant) ; si besoin, rendu en texte, jamais en `innerHTML` |
| R7 | Divergence de schéma entre les fichiers | Validation brute permissive (champs optionnels) puis modèle normalisé strict ; erreurs explicites |
| R8 | Poids du bundle (370 Ko de JSON brut, en majorité du bruit) | Normalisation à la compilation vers un JSON allégé, plus un test « normalisé = normalize(brut) » |
| R9 | Modes Débutant/Expert : aucune donnée par niveau | Débutant = sélection et reformulation des champs existants ; tout glossaire est un contenu éditorial à marquer comme tel. L'IA éventuelle n'affiche que des contenus ancrés sur des extraits cités |
| R10 | Accessibilité des infographies n° 4 et n° 5 | Textes alternatifs longs ou tableaux transcrits, avec mention de la source |

## 8. Corrections recommandées de la spécification

1. **§4/§5 — Ajouter une section « Modèle normalisé »** : le cahier y fait référence sans le définir (proposition au §4 ci-dessus).
2. **§5 — Enrichissement** : autorisé par le README officiel. Le documenter : fichiers séparés, extraits sourcés, JSON officiels jamais modifiés, empreinte (hash) et commit source épinglés.
3. **§5 — Données commerciales** : prix, promotions, stocks et magasins exclus par défaut ; tout affichage doit mentionner la date d'extraction.
4. **§5 — Ordre de priorité en cas de conflit** (C1, C3) : afficher la valeur avec son contexte (« 10,88 kg en taille M ») plutôt qu'une valeur unique ; ne jamais choisir silencieusement.
5. **§3.1 — Smart Fit Assistant** : préciser « pointure 35–46 → taille 35/38 | 39/42 | 43/46 », avec un repli explicite hors plage ; pas de conseil « entre deux tailles » (absent des données). Remplacer « réellement disponibles » par « disponibles à la date d'extraction » et trancher le cas du coloris noir 962376 (D2).
6. **§3.2 — Product Anatomy Explorer** : points interactifs = annotations curées sur l'image n° 0, liées aux gros plans n° 6 à 11, chaque texte étant un extrait verbatim de `functionalities` ou `productBenefits`.
7. **§3.2 — Guide de taille vélo** : les données le permettent (taille du cycliste → taille de cadre). Fixer la source de référence (D3) et signaler que XXL n'est pas couvert.
8. **§8 Performance** : imposer des variantes d'images redimensionnées (paramètre CDN vérifié mais non documenté, avec repli) ; manuel PDF de 81 Mo en lien externe uniquement, taille indiquée.
9. **§9 Gate 01** : ajouter « empreinte des JSON officiels vérifiée » et « tests d'existence des extraits cités ». **Gate 02** : ajouter « tests sur jeux de données mutés ».
10. **§2 Niveau 4** : préciser qu'aucune donnée n'est rédigée par niveau ; l'adaptation repose sur la sélection et la reformulation ancrées, et l'IA reste facultative.

## 9. Décisions (validées le 03/12/2026)

| # | Décision validée | Mise en œuvre (Gate 01) |
|---|---|---|
| D1 | Prix masqués par défaut ; s'ils sont affichés, date de relevé historique obligatoire | `commercial.displayByDefault = false`, `captureLabel`, `isOfferExpired()` |
| D2 | Chaussettes noires indisponibles affichées désactivées, avec explication accessible | Modèle 962376 : `selectable = false` et avis en français |
| D3 | Plages de taille du vélo : texte JSON comme référence, conflit avec l'image signalé, aucune recommandation non étayée | `sizing.bodyRanges`, problème `conflict:body-height-ranges`, `lookupByBodyHeight()` sans choix |
| D4 | CDN optimisé avec repli fiable sur les URL d'origine ; paramètres non documentés jamais supposés | `imageSources()` (`fallbackSrc`) ; sonde `tools/audit/check-media.mjs` (40/40 respectés le 03/12/2026) |
| D5 | Tableau de géométrie pour le mode Expert, après vérification manuelle de chaque valeur | `data/annotations/infographics.json` : deux passes (600 px puis 1400 px), 55 cellules de géométrie et 20 cellules du guide des tailles concordantes |
| D6 | Valeurs contradictoires conservées avec leur provenance | `facts.weightClaims` (14 pour le vélo), `facts.bodyRangeClaims` (10) |
| D7 | `CORRUPTED` traité avec prudence | Tout état ≠ `ACTIVE` : non sélectionnable (modèles 962376 et 8488911) |
| D8 | Scripts d'audit reproductibles | `tools/audit/` |

**Écart par rapport à la recommandation initiale :** le coloris blanc 8488911, disponible au relevé mais `CORRUPTED`, est lui aussi non sélectionnable (application de D7). Seuls les coloris « blanc ultra » et « noir fumé » restent sélectionnables.

## 10. Preuves et reproductibilité

- Empreintes : `sha256sum data/*.json` comparé aux fichiers bruts téléchargés depuis le commit `c3f9b652a2` du dépôt officiel.
- Profils de schéma, contrôles HTTP, dimensions JPEG et sonde de redimensionnement : reproductibles avec `tools/audit/` (Node, sans dépendance ; voir `tools/audit/README.md`).
- Aucune modification des JSON officiels. Aucun commit, push ni déploiement.
