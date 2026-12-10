# Pilote ECC — Phase 2 UXELLO

Date : 10 décembre 2026  
Branche : `feat/ecc-pilot`  
Mode : intégration sélective, sans plugin, sans hook, sans mémoire et sans MCP.

## Objectif

Étendre le pilote Phase 1 avec la conception, l'audit métier et un développement strictement encadré, tout en conservant la validation humaine et l'interdiction de toute décision de sécurité automatisée.

## Agents ajoutés ou modifiés

### Lecture seule

| Agent | Rôle |
|---|---|
| `uxello-architect` | Architecture, frontières, ADR, options d'évolution |
| `uxello-control-auditor` | Traçabilité, contrôles, preuves, validations |

### Écriture limitée

| Agent | Périmètre | Interdits |
|---|---|---|
| `uxello-tester` | `tests/**` | code applicatif, E2E, DB, commit, push |
| `uxello-developer` | `src/**`, `tests/**`, `scripts/**`, `docs/**`, `README.md` | migrations, dépendances, seed, E2E, commit, push, deploy |

Les agents `uxello-reviewer`, `uxello-security` et `uxello-database` restent strictement en lecture seule.

## Commandes ajoutées

- `/uxello-design`
- `/uxello-control-audit`
- `/uxello-implement`
- `/uxello-write-tests`

## Permissions vérifiées

Extrait de `opencode debug agent uxello-developer` :

```text
edit   deny   *
edit   allow  src/**
edit   allow  tests/**
edit   allow  scripts/**
edit   allow  docs/**
edit   allow  README.md
bash   deny   git push*
bash   deny   git merge*
bash   deny   git reset*
bash   deny   git commit*
bash   deny   npm run db:*
bash   deny   npx drizzle-kit *
bash   deny   npm install*
bash   deny   npm run test:e2e*
```

Extrait de `opencode debug agent uxello-tester` :

```text
edit   deny   *
edit   allow  tests/**
bash   deny   npm run test:e2e*
bash   deny   npm run db:*
bash   deny   git commit*
bash   deny   git push*
```

## Vérifications

```powershell
npm run check:ecc
opencode agent list
opencode debug agent uxello-developer
opencode debug agent uxello-tester
npm run verify
```

Résultats :

- `check:ecc` : **OK**, 5 agents lecture seule, 2 agents à écriture limitée, 8 skills, 8 commandes.
- `opencode agent list` : les 7 agents `uxello-*` sont chargés en `subagent`.
- Permissions `uxello-developer` et `uxello-tester` conformes aux restrictions ci-dessus.
- `npm run verify` : chaîne complète réussie.

## Garde-fous maintenus

- Écriture uniquement sur demande explicite.
- Aucune migration, aucun seed, aucune dépendance, aucun déploiement.
- Aucun `git commit`, `push`, `merge` ou `reset`.
- Aucun secret, aucune donnée client réelle.
- Aucune clôture ou validation d'anomalie critique par un agent.
- Aucune invention de conformité réglementaire.

## Critères de passage en Phase 3

1. Mesurer la qualité des revues et des implémentations sur plusieurs tâches réelles.
2. Vérifier qu'aucun agent n'écrit hors de son périmètre.
3. Valider les coûts LLM et le temps de revue humaine.
4. Ajouter les agents métier `uxello-qse` et `uxello-ssi-expert` en lecture seule.
5. Envisager l'écriture sur migrations uniquement avec validation humaine explicite.
6. Ne jamais autoriser un agent à valider, signer, clôturer une anomalie critique ou déployer.

## Retour arrière

```powershell
git revert <commit-phase-2>
```

ou supprimer `.opencode/`. Aucun état global OpenCode n'est modifié.
