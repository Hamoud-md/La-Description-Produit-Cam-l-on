# Scripts d'audit des données

Scripts minimaux et reproductibles de l'audit Phase 06. Node.js ≥ 20, **aucune dépendance**.
Chaque appel réseau a un délai maximal, un nombre de tentatives borné et une concurrence limitée.

| Commande | Rôle | Réseau |
|---|---|---|
| `npm run audit:provenance` | Vérifie que `data/chaussettes.json` et `data/velo.json` sont identiques octet pour octet aux fichiers épinglés dans `data/official-manifest.json` (taille et SHA-256). | Non |
| `npm run audit:provenance -- --remote` | Télécharge en plus les fichiers du commit amont épinglé et compare leurs empreintes. | Oui |
| `npm run audit:schema` | Affiche le schéma réel : chaque chemin JSON, ses types, ses occurrences, ses valeurs vides et deux exemples. Options : `--depth N`, `--diff` (chemins présents dans un seul jeu). | Non |
| `npm run audit:media` | Vérifie chaque URL média (HEAD), lit la taille en pixels via une requête partielle et sonde le paramètre de redimensionnement non documenté du CDN. Options : `--write` (régénère `data/annotations/media-manifest.json`), `--resize-all`, `--concurrency N`. | Oui |

Code de sortie non nul en cas d'échec, utilisable en intégration continue.

## Règles

- Les JSON officiels ne sont **jamais** modifiés. En cas de nouvelle version du défi, mettre à jour `data/official-manifest.json` (commit, tailles, empreintes) **puis** relancer tout l'audit et les tests.
- `media-manifest.json` est un fichier **généré** : ne pas l'éditer à la main.
- Le paramètre CDN `?format=auto&quality=Q&f=WxH` n'est pas documenté par Decathlon. `audit:media` indique s'il est encore respecté ; le code conserve toujours l'URL d'origine en repli.

## Résultats de référence (3 décembre 2026)

- Provenance : 2/2 fichiers identiques en local et au commit amont `c3f9b652a23d4e0906944e910de85cfc92f139a4`.
- Médias : 43 URL, 43 réponses HTTP 200 (40 images produit, 2 logos, 1 PDF de 81 318 410 octets) ; redimensionnement respecté sur 40/40 sondes.
