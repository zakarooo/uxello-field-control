# P1 — Statistiques, seed DEMO, audit et CSP

Date : 12 décembre 2026  
Branche : `feat/modes-operatoires-inc4`  
Référence : audit global, constats P1 « statistiques non fiables », « seed production insuffisamment gardé », « audit absorbé » et P2 « pas de CSP ».

## 1. Statistiques fiabilisées

### Période bornée

`DashboardFilters` porte désormais une date de fin (`toDate`), calculée avec la date de début (`src/lib/filters.ts:28,57-74`). Le service applique une borne basse **et** haute (`src/server/services/dashboard.ts:104-110`). Une intervention sans date planifiée est datée par sa date de création via `coalesce(scheduled_date, created_at::date)` (`dashboard.ts:107`).

Effet : « 30 derniers jours » n'inclut plus les interventions futures, et les interventions sans date planifiée ne disparaissent plus.

### Périmètre « à venir » séparé

Les prochaines interventions utilisent le périmètre hors période (`scopeWhere`, `dashboard.ts:100,217`) : elles restent visibles même quand la période est bornée.

### Contrôles non renseignés

La requête des contrôles utilise une jointure externe (`dashboard.ts:142`) et exclut les contrôles marqués « ignorés ». Les contrôles sans réponse alimentent désormais `pending` au lieu de disparaître.

`nonTestedControls` compte les non testés **et** les non renseignés (`dashboard.ts:292`) ; le libellé et l'aide de `/stats` ont été corrigés.

### Anomalies et actions en retard

- Anomalies : période bornée sur `detected_at` (`dashboard.ts:155-159`), filtre client via le site (`:160`), jointure `sites` explicite.
- Actions en retard : filtre client et site (`:183-184`), sans borne de période car il s'agit d'un indicateur d'état courant, documenté dans le code (`:176`).

### Logique pure testée

`src/lib/dashboard-metrics.ts` isole l'agrégation des contrôles et le taux de réalisation. Sept tests unitaires couvrent les cas limites (`tests/unit/dashboard-metrics.test.ts`).

## 2. Garde-fou du seed DEMO

`scripts/seed-guard.ts` refuse :

- `APP_ENV=production` ;
- une base Neon sans `APP_ENV=demo`.

`scripts/seed.ts` utilise ce garde-fou. `.env.neon.preprod.local` déclare `APP_ENV=demo`. Cinq tests unitaires couvrent les cas (`tests/unit/seed-guard.test.ts`).

Limite : un opérateur peut encore forcer un seed sur une base nommée « demo » par erreur. Le garde-fou réduit le risque, il ne remplace pas une sauvegarde.

## 3. Audit non absorbé

Les helpers d'audit de `src/server/actions/procedures.ts:96-113` et `src/server/actions/catalog.ts:105-122` ne capturent plus l'erreur d'écriture : un échec d'audit fait échouer l'action au lieu d'être seulement journalisé.

Limite connue : les mutations et l'audit ne sont pas encore dans une même transaction. Un échec d'audit après une écriture laisse une modification sans trace. Le correctif complet demande une transaction par action (P2).

## 4. Content-Security-Policy

`next.config.ts:5-21,30` ajoute une CSP appliquée à toutes les routes :

- `default-src 'self'` ;
- `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'` ;
- `script-src 'self' 'unsafe-inline'` (plus `'unsafe-eval'` en développement) ;
- `img-src 'self' data: blob:`.

Limite : sans nonce par requête, `'unsafe-inline'` reste nécessaire pour les scripts Next.js. La CSP bloque déjà les origines externes et l'inclusion du site dans un cadre.

## 5. Résultats

| Vérification | Résultat |
|---|---|
| `npm run typecheck` | Aucune erreur |
| `npm run lint` | Aucune erreur |
| `npm run test:unit` | 15 fichiers, **89 tests** |
| `npm run test:integration` | 10 fichiers, **56 tests** |
| `npm run build` | Compilation réussie, 41 routes |
| `npm run test:e2e` local | **30 tests** |
| E2E Neon préproduction | **30 tests** |
| `npm run verify` | typecheck, lint, unit, intégration et build OK |

Un test E2E (`intelligent-checklists`, clôture sans photo/signature) s'est révélé instable lors d'une campagne complète : il est passé en exécution isolée, en paire et lors de la relance complète. La cause probable est une boucle de test qui rebinde les champs après re-rendu serveur. À stabiliser (P2).

## 6. Reste ouvert

- Transactions mutations + audit.
- Filtres activité/responsable non applicables aux anomalies (pas de lien métier direct) : à documenter dans l'UI.
- Définition métier du taux de réalisation à valider (brouillons au dénominateur).
- Administration utilisateurs/rôles, SSO, API, sauvegardes, supervision, antivirus, CI/CD.
