# CAHIER DES CHARGES — MORPH V1.2
## The Living Product Page
**Équipe :** NeuralOps  
**Événement :** Nuit de l’Info 2026  
**Défi partenaire :** Description Produit Caméléon — Decathlon Digital  
**Statut :** Spécification révisée après l'audit des données (Phase 06, validée le 03/12/2026) — Gates 01 à 07 implémentés (intégration au dépôt réel du musée non réalisée, voir §7)

> **Révision 1.1.** Les exigences officielles du défi (§2) sont inchangées. Les modifications précisent l'exploitation des données réelles et sont marquées « *(V1.1)* ». Référence : `docs/AUDIT_DONNEES_PHASE_06.md` et `docs/DATA_MODEL.md`.

---

## 1. Présentation du projet

MORPH est un moteur de présentation de produits sportifs capable d'adapter automatiquement la structure, le contenu, le parcours utilisateur et les interactions d'une page aux caractéristiques du produit présenté.

Le démonstrateur utilise les deux jeux de données fournis par le partenaire :

- `chaussettes.json` : produit simple, expérience rapide et accessible.
- `velo.json` : équipement technique, expérience exploratoire et détaillée.

**Promesse produit :** *One Engine. Two Worlds.*

L'application devra présenter deux expériences réellement distinctes tout en s'appuyant sur un socle logiciel partagé.

## 2. Objectifs

### Objectifs obligatoires — issus du défi officiel

**Niveau 1 — Interface à géométrie variable**

- Adapter dynamiquement l'organisation de la page.
- Différencier l'expérience d'un produit simple et celle d'un équipement technique.
- Adapter le discours, les informations visibles et les fonctionnalités.

**Niveau 2 — Créativité UX & écosystème sportif**

- Proposer au moins une interaction originale et utile.
- Améliorer la compréhension ou la découverte du produit.
- Exploiter les données disponibles sans inventer de caractéristiques commerciales.

### Objectifs bonus — issus du défi officiel

**Niveau 3 — Accessibilité augmentée**

- Navigation clavier.
- Contrastes et structure sémantique adaptés.
- Lecture simplifiée et réglage typographique.
- Animations compatibles avec les préférences de réduction du mouvement.

**Niveau 4 — Personnalisation & IA contextuelle**

- Adapter l'explication du produit au niveau de l'utilisateur.
- Proposer des présentations distinctes pour débutant et expert.
- Utiliser un moteur intelligent local ou une API IA, sans rendre l'expérience principale dépendante d'un service externe.

## 3. Concept UX

### 3.1 MORPH Essential — Chaussettes

Direction artistique : minimalisme éditorial, palette claire, typographie lisible, interactions courtes.

Parcours recommandé :

1. Découvrir le produit et ses avantages essentiels.
2. Examiner les visuels.
3. Explorer les tailles, coloris et variantes disponibles à la date du relevé officiel (16/11/2026). *(V1.1)* Les coloris indisponibles ou portant un statut technique non documenté (`CORRUPTED`) restent visibles mais désactivés, avec une explication accessible.
4. Consulter les matériaux et caractéristiques.
5. Obtenir une synthèse claire et rapide.

Fonction spécifique : **Smart Fit Assistant**, limité aux informations de tailles vérifiées. *(V1.1)* Seule correspondance disponible dans les données : pointure 35 à 46 → taille 35/38, 39/42 ou 43/46. Hors de cette grille (demi-pointures comprises), l'assistant l'indique explicitement et ne propose rien.

### 3.2 MORPH Performance — Vélo Gravel

Direction artistique : présentation technique premium, contraste maîtrisé, photographie immersive et interactions contextuelles.

Parcours recommandé :

1. Découvrir le vélo dans une composition visuelle forte.
2. Explorer les composants identifiés.
3. Comprendre les fonctions techniques.
4. Comparer les présentations Débutant et Expert.
5. Consulter les spécifications complètes.

Fonction spécifique : **Product Anatomy Explorer**, avec points interactifs sur les images disponibles.

Aucun point interactif ne devra affirmer une caractéristique absente ou non vérifiée dans les données.

*(V1.1)* Précisions issues de l'audit :

- Les points interactifs sont des **annotations curées**, séparées des JSON officiels, posées sur l'image de profil (`p2833332`) et liées aux gros plans. Chaque texte cite verbatim `functionalities` ou `productBenefits`, et un test vérifie l'existence de chaque citation.
- **Guide des tailles :** les plages de taille du cycliste du texte officiel servent de référence d'affichage. L'écart avec l'infographie officielle (les 5 tailles diffèrent) est signalé à l'utilisateur. La taille XXL vendue n'est couverte par aucun guide. Aucune taille n'est recommandée automatiquement : toutes les plages correspondantes sont affichées.
- **Mode Expert :** le tableau de géométrie (11 cotes × 5 tailles) est transcrit depuis l'image officielle `p3128416` et vérifié deux fois, valeur par valeur, puis présenté sous forme de tableau accessible avec mention de sa source.
- **Valeurs contradictoires** (par exemple le poids du vélo : 11,3 kg, 10,5 kg, 10,88 kg en M, et 10,50 à 10,98 kg selon la taille) : elles sont affichées avec leur contexte et jamais réduites à une valeur unique.

### 3.3 The Morph Moment

Le passage d'un produit à l'autre transforme :

- La disposition des sections.
- La hiérarchie de l'information.
- Les composants fonctionnels.
- Le rythme des animations.
- La densité du contenu.

La transition devra rester fluide, compréhensible et désactivable selon les préférences d'accessibilité.

## 4. Architecture logicielle

### Technologies proposées

- React et TypeScript.
- Vite pour le développement initial.
- CSS moderne avec design tokens.
- Motion ou GSAP uniquement lorsque leur usage est justifié.
- Vitest pour les tests unitaires.
- Playwright pour les tests navigateur.
- Zod, ou une solution équivalente, pour la validation des données.

Les bibliothèques exactes seront arrêtées après inspection du projet existant et des contraintes d'intégration.

*(V1.1)* Retenu pour le Gate 01 : TypeScript 7 (strict, `noUncheckedIndexedAccess`), Zod 4 et Vitest 5. React, Vite et Playwright seront ajoutés au Gate 03. La couche de données est compilée sans aucun type Node ni DOM, ce qui garantit sa portabilité vers le navigateur et vers le projet principal.

*(V1.2)* Ajoutés aux Gates 03 à 07 :
- React 19 et Vite 8 ; les JSON sont normalisés au build par un module virtuel, et le navigateur ne reçoit ni Zod ni données brutes.
- Playwright et axe-core.
- Polices auto-hébergées (Fontsource).

Motion et GSAP ne sont pas utilisés. Les transitions, l'apparition des images et l'impulsion du point actif tiennent en CSS et dans l'API View Transitions. Tout est coupé sous `prefers-reduced-motion`. Documentation : `docs/ENGINE.md`, `docs/INTEGRATION.md`.

### Modules

**A. Data Layer**

Chargement, validation et normalisation des JSON officiels.

**B. Product Capability Engine**

Détection des fonctionnalités disponibles selon les informations présentes : tailles, variantes, composants, matériaux et spécifications.

**C. Experience Resolver**

Production d'un profil de présentation à partir des capacités détectées, avec règles explicites et testables.

**D. UI Composer**

Assemblage des modules appropriés selon le profil : Essential ou Performance.

**E. Contextual Content Engine**

Adaptation du niveau de détail du texte à l'utilisateur.

**F. Integration Adapter**

Interface permettant d'insérer MORPH dans le projet principal sans réécrire le moteur.

## 5. Règles de gestion des données

- Les fichiers JSON officiels restent la référence.
- Les données brutes et les modèles normalisés sont distingués.
- Les prix, disponibilités et variantes ne sont pas présentés comme des données commerciales en temps réel.
- Les propriétés absentes produisent un comportement de repli explicite.
- Les textes enrichis ne doivent pas créer de caractéristiques produits fictives.
- Les images et médias doivent provenir de ressources utilisables et traçables.
- Les contenus proposés par une éventuelle IA sont contrôlés avant affichage.

Un audit du schéma réel et une documentation des correspondances des champs seront produits avant le développement de la couche UI. *(V1.1 : réalisés — `docs/AUDIT_DONNEES_PHASE_06.md`, `docs/DATA_MODEL.md`.)*

### 5.1 Décisions issues de l'audit *(V1.1, validées le 03/12/2026)*

1. **Prix :** masqués par défaut. S'ils sont affichés, la date de relevé historique est toujours indiquée (« Prix relevé le 16/11/2026 — donnée historique, non contractuelle »).
2. **Chaussettes noires indisponibles :** affichées désactivées, avec une explication accessible.
3. **Tailles du vélo :** le texte officiel sert de référence d'affichage ; le conflit avec l'infographie est signalé ; aucune recommandation non étayée.
4. **Images :** variantes optimisées du CDN Decathlon, avec repli systématique sur l'URL officielle. Le paramètre de redimensionnement n'est pas documenté : son fonctionnement est vérifié par script, jamais supposé.
5. **Géométrie :** tableau accessible en mode Expert, uniquement après vérification manuelle de chaque valeur transcrite.
6. **Valeurs contradictoires :** toutes conservées avec leur provenance, jamais choisies ni corrigées silencieusement.
7. **Enregistrements `CORRUPTED` :** sémantique inconnue, donc jamais présentés comme des variantes valides ou sélectionnables.
8. **Audit reproductible :** scripts dans `tools/audit/`.

### 5.2 Modèle normalisé et enrichissement *(V1.1)*

- Le contrat `ProductModel` est défini dans `src/data/model/product.ts` et documenté dans `docs/DATA_MODEL.md`.
- Chaque fait porte sa provenance : chemin JSON officiel (et ligne exacte), annotation curée ou mesure.
- Les JSON officiels sont épinglés (commit amont et SHA-256 dans `data/official-manifest.json`) et ne sont jamais modifiés.
- L'enrichissement, autorisé par le README officiel du défi, vit uniquement dans `data/annotations/` : transcriptions vérifiées, rôles et textes alternatifs d'images, notes citées et mesures des médias. Il n'ajoute jamais de caractéristique commerciale.
- Chaque clé des JSON officiels est classée (exploitée, commerciale masquée, exclue avec motif) dans `src/data/fieldRegistry.ts`.

## 6. Accessibilité et responsive design

L'application devra :

- Fonctionner sur mobile, tablette et ordinateur.
- Être utilisable au clavier.
- Présenter des états de focus visibles.
- Utiliser des éléments HTML sémantiques.
- Fournir des alternatives textuelles aux images informatives.
- Respecter les préférences `prefers-reduced-motion`.
- Offrir un mode de lecture épurée.
- Éviter le défilement horizontal non intentionnel.
- Garantir que les interactions essentielles ne dépendent pas du survol.

## 7. Intégration au sujet principal

**Sujet principal visé :** Musée des réussites de l'Humanité — 2026.

MORPH sera intégrable comme sous-page d'une exposition consacrée aux objets, aux usages et à l'innovation sportive.

L'intégration devra respecter :

- Le design system et la navigation du musée.
- Les conventions de routage du projet principal.
- Une entrée et une sortie naturelles de la sous-page.
- L'absence de duplication des composants globaux.
- L'isolation du moteur produit vis-à-vis des autres modules du musée.

L'intégration réelle aura lieu une fois les contrats techniques du projet principal stabilisés.

*(V1.2)* Le dépôt du musée n'était pas disponible. L'adaptateur (`mountMorph`, `MorphProductPage`) est livré et testé contre un harnais qui simule le musée (`museum.html`). L'intégration réelle n'est pas revendiquée. Voir `docs/INTEGRATION.md`.

## 8. Exigences non fonctionnelles

**Qualité logicielle :** séparation des responsabilités, TypeScript strict, composants réutilisables, tests automatisés.

**Performance :** chargement progressif des médias, limitation des animations coûteuses et maîtrise des dépendances. *(V1.1)* Les originaux pèsent jusqu'à 6,5 Mo (8000 px) : seules les variantes redimensionnées sont chargées, avec des dimensions intrinsèques connues (`media-manifest.json`). Le manuel PDF du vélo (81 Mo) n'est proposé qu'en lien externe, avec sa taille indiquée.

**Fiabilité :** gestion des données manquantes, des images indisponibles et des états d'erreur.

**Sécurité :** aucun secret dans le client ; validation et encodage des contenus externes ; aucune clé API exposée.

**Maintenabilité :** conventions de nommage cohérentes, documentation courte mais suffisante et absence de code expérimental abandonné.

## 9. Stratégie de vérification

### Gate 01 — Data Foundation

- Les deux JSON sont chargés.
- Les champs nécessaires sont identifiés et normalisés.
- Les erreurs et champs absents sont traités.
- *(V1.1)* Les empreintes des JSON officiels sont vérifiées.
- *(V1.1)* Chaque clé officielle est classée dans le registre des champs.
- *(V1.1)* Chaque citation d'annotation existe verbatim dans les données officielles.
- *(V1.1)* Les transcriptions d'images sont vérifiées deux fois.
- *(V1.1)* Les capacités ne dépendent ni du nom ni de l'identifiant du produit (tests sur jeux de données mutés).

### Gate 02 — Adaptive Engine

- Le moteur sélectionne les capacités pertinentes.
- Les résultats sont déterministes et testables.
- Aucun composant ne repose uniquement sur un nom de produit codé en dur.

### Gate 03 — Visual & Interaction

- Les deux expériences possèdent une structure visiblement différente.
- Le changement de produit fonctionne sans rechargement incorrect.
- Les transitions respectent l'accessibilité.

### Gate 04 — Product Innovation

- Le Smart Fit Assistant répond réellement aux interactions.
- Le Product Anatomy Explorer expose des données vérifiables.
- Les parcours principaux fonctionnent au clavier et au toucher.

### Gate 05 — Contextual Experience

- Les modes Débutant et Expert présentent des informations adaptées.
- Le mode de lecture simplifiée fonctionne.
- Les contenus restent fidèles aux données.

### Gate 06 — Integration

- MORPH fonctionne comme sous-page du musée.
- Il partage sa navigation et son identité globale.
- Aucune régression importante n'est introduite dans l'application principale.

### Gate 07 — Final Audit

- Typecheck et build réussis.
- Tests unitaires et navigateur réussis.
- Vérification visuelle mobile et desktop.
- Audit accessibilité.
- Documentation des limites connues.
- Démonstration jury reproductible.

Aucune phase ne sera déclarée terminée sans preuves correspondantes.

### État d'avancement *(V1.2, 03/12/2026)*

| Gate | État | Preuves |
|---|---|---|
| 01 Data Foundation | Implémenté | `tests/` (données, registre, citations, mutations) ; empreintes inchangées |
| 02 Adaptive Engine | Implémenté | `tests/engine.test.ts` : 12 règles pondérées (chaussettes −6, vélo +9), déterminisme, sérialisation, produit synthétique, renommage sans effet |
| 03 Visual & Interaction | Implémenté | `e2e/navigation`, `essential`, `performance` ; captures `docs/screenshots/` |
| 04 Product Innovation | Implémenté | Assistant de taille (pointure, taille du cycliste, conflit, jamais XXL), anatomie (9 points cités), spécifications par taille ; tests clavier et toucher |
| 05 Contextual Experience | Implémenté | Débutant, Expert, Lecture simplifiée, questions guidées, lexique, synthèse vocale ; `e2e/adaptation.spec.ts` |
| 06 Integration | Adaptateur et harnais livrés ; intégration réelle **non réalisée** | `e2e/museum.spec.ts`, `docs/INTEGRATION.md` |
| 07 Final Audit | Réalisé | `npm run check` : typecheck, 183 tests unitaires, builds ; `npm run e2e` : 78 réussis, 4 ignorés (sans objet sur mobile), dont axe WCAG 2.2 AA sur 8 pages, mouvement réduit, repli des images, absence de défilement horizontal et d'erreur console, poids du bundle |

### Raffinement créatif et intégration *(V1.3, 04/12/2026)*

| Volet | État | Preuves |
|---|---|---|
| Identité HUMANITÉ 2046 (ivoire, nuit, or) en jetons remplaçables ; Essentiel clair, Performance sombre | Implémenté | `tests/tokens.test.ts`, `e2e/museum.spec.ts`, captures 01–18 |
| Révélation progressive (Débutant replié, Expert ouvert, Simplifié court), avertissements conservés | Implémenté | `tests/engine.test.ts`, `e2e/refinement.spec.ts` |
| Sources en langage clair, chemins techniques sur demande | Implémenté | `e2e/refinement.spec.ts` |
| Transitions de vue typées (panneau Morph Moment retiré en V1.4), mouvement réduit respecté | Implémenté | `tests/engine.test.ts`, `e2e/refinement.spec.ts`, `e2e/adaptation.spec.ts` |
| Studio anatomie (9 points, gros plans officiels ou vue rapprochée) | Implémenté | `e2e/refinement.spec.ts`, `e2e/performance.spec.ts` |
| Concept « L'Atelier des Objets Vivants » : introduction, entrée, retour, objet suivant | Dans le harnais ; intégration réelle **non réalisée** | `e2e/refinement.spec.ts`, `docs/INTEGRATION.md` |

Vérification du 04/12/2026 : `npm run check` (typecheck, 191 tests unitaires, builds) ; `npm run e2e` : 96 réussis, 4 ignorés (sans objet sur mobile) ; les tests d'images, du studio et du musée réussissent aussi contre le vrai CDN (`MORPH_E2E_LIVE_CDN=1`, desktop) ; empreintes des JSON officiels inchangées.

### Direction visuelle approuvée *(V1.4, 04/12/2026)*

Trois références visuelles fournies par l'équipe fixent la composition, la hiérarchie et l'ambiance, pas les couleurs : l'identité reste ivoire, nuit et or.

| Référence | Application | Preuves |
|---|---|---|
| Photo vélo et chaussettes en situation | Accueil : galerie de sélection en deux panneaux, photos officielles (packshot des chaussettes, photo de pratique du vélo) | `e2e/navigation.spec.ts` (URL du CDN officiel), captures 01 et 12 |
| Page vélo sombre à points « + » | Performance Studio : vitrine éclairée, marqueurs dorés, loupe des gros plans officiels, rail des composants, action « Trouver ma taille » | `e2e/refinement.spec.ts` (9 points, loupe sans recouvrement, accès à la taille), captures 04, 05, 09, 13 |
| Page chaussettes épurée | Essentiel : grande image, titre, coloris, tailles en pastilles, guide des pointures à la demande | `e2e/essential.spec.ts`, captures 02, 03, 08 |

Vérification du 04/12/2026 : `npm run check` (typecheck, 191 tests unitaires, builds) ; `npm run e2e` : 98 réussis, 4 ignorés (sans objet sur mobile), dont axe WCAG 2.2 AA ; sur le vrai CDN (desktop), 29 tests de navigation, Essentiel, Performance et studio réussis ; empreintes des JSON officiels inchangées.

Le panneau texte du Morph Moment est retiré. Le réglage de lecture passe dans un menu « Aa » ; le mode de lecture reste visible. Aucune photo n'est retouchée ni générée : la vitrine recadre la photo officielle par CSS et garde les coordonnées vérifiées des points.

## 10. Démonstration jury

Le scénario devra être réalisable en quelques minutes :

1. Ouvrir MORPH à partir du musée.
2. Découvrir la page des chaussettes.
3. Tester une interaction liée aux tailles.
4. Passer au vélo et observer la transformation structurelle.
5. Explorer un composant technique.
6. Passer de Débutant à Expert.
7. Activer le mode de lecture simplifiée.
8. Revenir au musée.

Chaque interaction doit être fonctionnelle, et non une simple animation décorative.

## 11. Périmètre et exclusions

**Inclus :** adaptation des pages, exploration produit, personnalisation contextuelle, accessibilité, tests, intégration au musée.

**Exclus de la première version :** véritable paiement, gestion commerciale des stocks, recommandations fondées sur des données clients inexistantes, création artificielle d'avis et modélisation 3D complète non justifiée.

Un modèle 3D ne sera ajouté que s'il apporte une valeur fonctionnelle et reste compatible avec les ressources disponibles.

## 12. Livrables

- Code source MORPH.
- Deux expériences produit opérationnelles.
- Schéma des données normalisées.
- Documentation du moteur adaptatif.
- Résultats de tests.
- Captures d'écran des interfaces réelles.
- Instructions d'exécution.
- Démonstration jury.
- Documentation d'intégration au projet principal.

## 13. Règles d'exécution par Claude

Claude devra :

- Inspecter les données et le code avant toute modification.
- Respecter les exigences officielles et les distinguer des propositions créatives.
- Créer directement le design fonctionnel dans l'application.
- Vérifier chaque changement par des tests.
- Présenter les preuves d'exécution et les limites éventuelles.
- Ne jamais prétendre avoir testé une fonctionnalité sans l'avoir exécutée.
- Ne pas effectuer de commit, push, publication npm ou déploiement sans autorisation explicite.

---

**Version :** MORPH V1.4 (direction visuelle approuvée, 04/12/2026 ; V1.3 raffinement créatif ; V1.2 implémentation du 03/12/2026 ; V1.1 post-audit ; V1.0 initiale)  
**État :** Gates 01 à 07 implémentés et vérifiés (§9). Intégration au dépôt réel du musée non réalisée : dépôt indisponible.  
**Prochaine étape :** relecture humaine des annotations curées, puis intégration dans le dépôt du musée.