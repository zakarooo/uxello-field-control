# CI/CD et couverture de tests

Date : 14 décembre 2026  
Périmètre : intégration continue locale et GitHub Actions. Aucun déploiement automatique n'est configuré.

## 1. Commandes locales

| Commande | Contenu |
|---|---|
| `npm run test:unit` | tests unitaires seuls |
| `npm run test:coverage` | unitaires avec seuils + intégration avec couverture |
| `npm run ci` | ECC, typecheck, lint, couverture, build |
| `npm run verify` | `npm run ci` sans couverture, puis E2E |

`npm run ci` ne lance pas les E2E : ils nécessitent Chromium et une base seedée. Le workflow les exécute séparément.

## 2. Couverture

### Tests unitaires — seuils bloquants

Périmètre : `src/lib/**/*.ts`, hors `src/lib/report-pdf.ts` (couvert par les E2E et l'intégration).

| Métrique | Mesuré | Seuil |
|---|---|---|
| Statements | 90,88 % | 88 % |
| Branches | 77,21 % | 75 % |
| Functions | 83,18 % | 80 % |
| Lines | 91,88 % | 89 % |

Configuration : `vitest.config.ts`. Rapports générés dans `coverage/unit` (`text`, `json-summary`, `html`, `lcov`).

### Tests d'intégration — indicateur de progrès

Périmètre : `src/server/services/**`, `src/server/auth/**`, `src/server/audit.ts`.

| Métrique | Mesuré |
|---|---|
| Statements | 61,05 % |
| Branches | 48,26 % |
| Functions | 56,89 % |
| Lines | 64,65 % |

Aucun seuil bloquant : la couverture d'intégration est publiée pour suivre la progression. Les modules `catalog`, `quality` et `portfolio` restent faiblement couverts et sont les prochains candidats.

## 3. Workflow GitHub Actions

Fichier : `.github/workflows/ci.yml`.

Déclencheurs : `push` et `pull_request`.

Étapes :

1. checkout et Node.js 22 avec cache npm ;
2. `npm ci` ;
3. création des bases `uxello_ci_test` et `uxello_ci_demo` ;
4. écriture de `.env.local` à partir des variables du job ;
5. `npm run db:migrate` et `npm run db:seed` ;
6. `npm run ci` (ECC, typecheck, lint, couverture, build) ;
7. installation de Chromium ;
8. `npm run test:e2e` ;
9. publication des rapports `coverage`, `playwright-report`, `test-results` pendant 7 jours.

Le service PostgreSQL 15 est fourni par le runner. Aucun secret de production n'est utilisé : le secret d'authentification est une valeur de CI uniquement.

### Activation

1. Pousser le dépôt sur GitHub.
2. Vérifier que le workflow apparaît dans l'onglet Actions.
3. Protéger la branche principale et rendre le job `Vérifications` obligatoire.
4. Ne pas ajouter de secret de production au workflow : il n'en a pas besoin.

## 4. Limites

- Le workflow n'a pas été exécuté sur GitHub : aucun dépôt distant n'est configuré dans cet environnement. Le YAML a été validé syntaxiquement.
- Aucun déploiement, migration de production ni publication d'image.
- Pas d'analyse SBOM, SAST ou audit de dépendances bloquant.
- Pas de tests E2E sur Neon dans la CI.
- La couverture d'intégration n'est pas encore bloquante.
- `npm run ci` suppose une base PostgreSQL migrée et seedée pour l'intégration ; le workflow s'en charge, pas la commande seule.
