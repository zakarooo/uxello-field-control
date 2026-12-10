# Intégration ECC — Phase 1 UXELLO

Cette configuration projet est une intégration **sélective et lecture seule** de quelques skills ECC, sans plugin, sans hooks, sans mémoire et sans MCP.

## Agents

| Agent | Usage |
|---|---|
| `uxello-reviewer` | Revue indépendante du code |
| `uxello-security` | Audit RBAC, isolation, secrets, preuves |
| `uxello-tester` | Cartographie et stratégie de tests |
| `uxello-database` | Revue PostgreSQL/Drizzle/migrations |

## Commandes

- `/uxello-review`
- `/uxello-security`
- `/uxello-test-plan`
- `/uxello-db-review`

## Skills vendorisées

Voir `.opencode/vendor/ECC_SOURCE.md` pour le commit épinglé et la liste exacte.

## Garde-fous

Les instructions communes sont dans `.opencode/instructions/UXELLO_GUARDRAILS.md`.

- Aucune modification de fichier.
- Aucune exécution de commande d'écriture, migration ou déploiement.
- Aucun secret ni donnée client réelle.
- Aucune validation ou clôture métier par un agent.
- Aucune invention de conformité réglementaire.

## Retour arrière

Supprimer `.opencode/` ou revenir au commit précédent. Aucun état global OpenCode n'est modifié.
