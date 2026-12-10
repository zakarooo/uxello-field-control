# Intégration ECC — Phase 2 UXELLO

Intégration **sélective** de skills ECC, sans plugin, sans hooks, sans mémoire et sans MCP.

## Agents lecture seule

| Agent | Usage |
|---|---|
| `uxello-reviewer` | Revue indépendante du code |
| `uxello-security` | Audit RBAC, isolation, secrets, preuves |
| `uxello-database` | Revue PostgreSQL/Drizzle/migrations |
| `uxello-architect` | Architecture, frontières, ADR |
| `uxello-control-auditor` | Traçabilité, contrôles, preuves, validations |

## Agents à écriture limitée

| Agent | Écriture autorisée | Interdits |
|---|---|---|
| `uxello-tester` | `tests/**` uniquement | code applicatif, E2E, DB, commit, push |
| `uxello-developer` | `src/**`, `tests/**`, `scripts/**`, `docs/**`, `README.md` | migrations, dépendances, seed, E2E, commit, push, deploy |

## Commandes

- `/uxello-review`
- `/uxello-security`
- `/uxello-test-plan`
- `/uxello-db-review`
- `/uxello-design`
- `/uxello-control-audit`
- `/uxello-implement`
- `/uxello-write-tests`

## Skills vendorisées

Voir `.opencode/vendor/ECC_SOURCE.md` pour le commit épinglé et la liste exacte.

## Garde-fous

Les instructions communes sont dans `.opencode/instructions/UXELLO_GUARDRAILS.md`.

- Un agent n'écrit que sur demande explicite.
- Aucune migration, aucun seed, aucun déploiement.
- Aucun secret ni donnée client réelle.
- Aucune validation ou clôture métier par un agent.
- Aucune invention de conformité réglementaire.

## Retour arrière

Supprimer `.opencode/` ou revenir au commit précédent. Aucun état global OpenCode n'est modifié.
