# Correctif P0 — Contrôle d'accès aux modules

Date : 12 décembre 2026  
Branche : `feat/modes-operatoires-inc4`  
Commit du correctif : `f7cb63d`  
Référence : audit global, constat **P0-1**.

## 1. Défaut corrigé

Les pages de lecture s'appuyaient uniquement sur `requireActor()` : la navigation masquait les entrées non autorisées, mais une URL directe permettait d'ouvrir les modules sans permission dédiée.

## 2. Pages protégées

| Page | Permission appliquée |
|---|---|
| `/dashboard` | `dashboard:read` |
| `/stats` | `stats:read` |
| `/work-orders` | une permission de lecture/exécution/gestion d'intervention |
| `/work-orders/[id]` | idem |
| `/work-orders/[id]/execute` | `work_order:execute` ou `work_order:manage` |
| `/equipment` | `equipment:read` |
| `/equipment/[id]` | `equipment:read` |
| `/e/[token]` | `equipment:read` |
| `/clients` | `customer:read` ou `site:read` |
| `/clients/[id]` | `customer:read` ou `site:read` |
| `/sites/[id]` | `site:read` |
| `/anomalies` | `anomaly:read` |
| `/anomalies/[id]` | `anomaly:read` |
| `/procedures` | `procedure:read` |
| `/procedures/[id]` | `procedure:read` |
| `/procedures/[id]/versions/[versionId]` | `procedure:read` |

Les pages de création/modification conservent leurs gardes existantes (`work_order:manage`, `customer:manage`, `equipment:manage`, `site:manage`, `procedure:author`/`manage`, `anomaly:create`/`manage`).

`/validations`, `/reports`, `/authorizations` et `/admin` appliquaient déjà leurs permissions.

## 3. Tests négatifs ajoutés

`tests/e2e/rbac.spec.ts` :

1. Le responsable client ne peut pas ouvrir `/stats`, `/procedures`, `/procedures/[id]`, `/anomalies`, `/anomalies/[id]`, `/equipment`, `/equipment/[id]` : redirection vers `/forbidden`.
2. Le responsable client conserve l'accès à `/clients` avec uniquement son site.
3. Le technicien ne peut pas ouvrir `/stats`.
4. Le technicien conserve l'accès à `/procedures`, `/equipment` et `/anomalies`.

## 4. Résultats

| Vérification | Résultat |
|---|---|
| `npm run typecheck` | Aucune erreur |
| `npm run lint` | Aucune erreur |
| `npm run test:unit` | 13 fichiers, **76 tests** |
| `npm run test:integration` | 10 fichiers, **56 tests** |
| `npm run test:e2e` | **30 tests** |
| `npm run verify` | **EXIT=0** |

Aucune migration, aucun changement de schéma, aucune donnée de production modifiée.

## 5. Limites restantes

- Les gardes sont explicites page par page ; une cartographie centralisée des permissions de routes reste recommandée pour éviter les oublis futurs.
- Les tests négatifs couvrent le rôle client et le technicien ; une matrice complète des dix rôles reste à ajouter.
- Les autres constats P1 de l'audit restent ouverts : administration utilisateurs, statistiques, API, SSO, sauvegardes, supervision, antivirus.
