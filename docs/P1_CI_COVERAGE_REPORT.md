# P1 — CI/CD et couverture de tests

Date : 14 décembre 2026  
Branche : `feat/modes-operatoires-inc4`  
Référence : audit global, constats P1 « CI/CD absent » et « couverture de tests non mesurée ».

## 1. Livré

| Capacité | Fichier / commande | État |
|---|---|---|
| Couverture unitaire avec seuils | `vitest.config.ts`, `npm run test:coverage` | CONFIRMÉ |
| Couverture d'intégration publiée | `vitest.integration.config.ts` | CONFIRMÉ, sans seuil |
| Commande d'intégration locale | `npm run ci` | CONFIRMÉ |
| Workflow GitHub Actions | `.github/workflows/ci.yml` | FOURNI, YAML validé, non exécuté |
| Runbook CI | `docs/CI_CD.md` | LIVRÉ |
| Dépendance de couverture | `@vitest/coverage-v8@5.1.2` | INSTALLÉE |

## 2. Preuves

```
Tests unitaires : 21 fichiers, 131 tests
Statements : 90,88 % (319/351)
Branches   : 77,21 % (227/294)
Functions  : 83,18 % (94/113)
Lines      : 91,88 % (283/308)

Tests d'intégration : 11 fichiers, 66 tests
Statements : 61,05 % (685/1122)
Branches   : 48,26 % (389/806)
Functions  : 56,89 % (161/283)
Lines      : 64,65 % (633/979)
```

Seuils unitaires : 88 % statements, 75 % branches, 80 % functions, 89 % lines.

Nouveaux tests ajoutés pour élever la couverture des modules purs :

- `tests/unit/utils.test.ts` — 3 tests ;
- `tests/unit/labels.test.ts` — 8 tests ;
- `tests/unit/navigation.test.ts` — 7 tests.

## 3. Workflow

`.github/workflows/ci.yml` :

- PostgreSQL 15 en service ;
- Node.js 22 avec cache npm ;
- création de la base de test et de démonstration ;
- `.env.local` généré à partir des variables du job ;
- migrations, seed, `npm run ci`, E2E Chromium ;
- rapports publiés même en cas d'échec.

Le workflow ne déploie rien et n'utilise aucun secret de production.

## 4. Limites restantes

- Workflow non exécuté : pas de dépôt distant dans cet environnement.
- Pas de déploiement continu ni de migration automatique de la production.
- Pas de SAST, SBOM ni audit de dépendances bloquant.
- Couverture d'intégration non bloquante.
- Modules `catalog`, `quality` et `portfolio` faiblement couverts.
