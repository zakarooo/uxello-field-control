# Pilote ECC — Phase 1 vendorisée

Date : 10 décembre 2026  
Branche : `feat/ecc-pilot`  
Mode : lecture seule, sans plugin, sans hook, sans mémoire et sans MCP.

## Objectif

Intégrer progressivement ECC dans UXELLO FIELD CONTROL sans remplacer l'environnement existant et sans donner aux agents de pouvoir d'écriture ou de décision métier.

## Source vendorisée

- Dépôt : `https://github.com/affaan-m/ECC`
- Commit épinglé : `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`
- Date : 2026-11-19
- Version observée : 2.2.3
- Licence : MIT

Manifeste complet : `.opencode/vendor/ECC_SOURCE.md`.  
Licence : `.opencode/vendor/ECC_LICENSE`.

## Agents

| Agent | Rôle | Écriture |
|---|---|---|
| `uxello-reviewer` | Revue indépendante du code | Non |
| `uxello-security` | Audit RBAC, isolation, secrets, preuves | Non |
| `uxello-tester` | Cartographie et stratégie de tests | Non |
| `uxello-database` | Revue PostgreSQL/Drizzle/migrations | Non |

Permissions communes : `edit: deny`, `bash` limité à `git status`, `git diff`, `git log`, `rg`, `grep`, `webfetch: deny`, `task: deny`, `external_directory: deny`, lecture des `.env` refusée.

## Commandes

- `/uxello-review`
- `/uxello-security`
- `/uxello-test-plan`
- `/uxello-db-review`

## Skills vendorisées

- `coding-standards`
- `security-review`
- `tdd-workflow`
- `e2e-testing`
- `verification-loop`
- `nextjs-turbopack`
- `postgres-patterns`
- `database-migrations`

## Éléments volontairement exclus

- Plugin ECC et hooks runtime.
- Mémoire, instincts et continuous learning.
- MCP.
- Agents ECC génériques non adaptés au métier.
- Scripts d'installation ECC.
- Tout accès à la production.

## Vérifications

Commandes exécutées :

```powershell
npm run check:ecc
opencode agent list
opencode debug skill
```

Résultats :

- `check:ecc` : **OK**, 4 agents, 8 skills, aucun plugin/hook/mémoire/MCP.
- `opencode agent list` : les 4 agents `uxello-*` sont chargés en mode `subagent`.
- `opencode debug skill` : les 8 skills sont découvertes depuis `.opencode/skills/`.

## Compatibilité OpenCode

- Environnement courant : OpenCode **1.18.3**.
- Agents et skills découverts et chargés.
- Test séparé OpenCode **2.5.1** :
  - le plugin ECC issu du paquet npm `ecc-universal@2.2.3` échoue ;
  - le plugin ECC issu de GitHub `main` au commit épinglé se charge ;
  - la Phase 1 n'active aucun plugin, donc elle reste compatible avec l'environnement actuel.

## Retour arrière

Supprimer `.opencode/` ou revenir au commit précédent de la branche. Aucun état global OpenCode n'est modifié.

## Critères pour passer en Phase 2

1. Valider les 4 agents sur des revues réelles.
2. Mesurer les coûts et la qualité des sorties.
3. Ajouter `UXELLO-ARCHITECT` et `UXELLO-CONTROL-AUDITOR` en lecture seule.
4. N'autoriser l'écriture qu'à `UXELLO-DEVELOPER` et `UXELLO-TESTER`, sur branche dédiée.
5. Ne jamais autoriser un agent à valider, signer, clôturer une anomalie critique ou déployer.
