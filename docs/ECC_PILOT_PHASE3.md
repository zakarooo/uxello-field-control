# Pilote ECC — Phase 3 UXELLO

Date : 10 décembre 2026  
Branche : `feat/ecc-pilot`  
Mode : intégration sélective, sans plugin, sans hook, sans mémoire et sans MCP.

## Objectif

Ajouter les reviewers métier QSE et SSI, strictement en lecture seule, pour couvrir les workflows qualité/sécurité et la logique des installations de sécurité incendie sans jamais automatiser une validation ou une conformité.

## Agents ajoutés

| Agent | Rôle | Écriture |
|---|---|---|
| `uxello-qse` | Anomalies, actions correctives, preuves, validations, séparation des responsabilités | Non |
| `uxello-ssi-expert` | Familles SSI/sprinkler/désenfumage, procédures, critères, contrôles, mesures | Non |

Les deux agents sont configurés avec :

- `edit: deny`
- `webfetch: deny`
- `websearch: deny`
- `task: deny`
- `external_directory: deny`
- accès `.env` refusé
- shell limité à `git status`, `git diff`, `git log`, `rg`, `grep`

## Commandes ajoutées

- `/uxello-qse`
- `/uxello-ssi-review`

## Garde-fous métier

### QSE

- Ne jamais valider, signer ou clôturer.
- Une anomalie critique reste sous responsabilité humaine.
- Ne jamais inventer une norme, un seuil ou une conformité.
- Citer le code, la table ou le test.
- Distinguer vérifié, testé et non vérifié.

### SSI

- Ne jamais inventer une norme, un seuil, une périodicité ou une conformité réglementaire.
- Toute affirmation doit être justifiée par le dépôt.
- Si une règle réelle est absente : indiquer « non vérifié » ou « à valider par un expert ».
- Les données DEMO sont fictives.
- Ne jamais valider, signer ou clôturer.

## Vérifications

```powershell
npm run check:ecc
opencode agent list
opencode debug agent uxello-qse
opencode debug agent uxello-ssi-expert
npm run verify
```

Résultats attendus :

- `check:ecc` : **OK**, 7 agents lecture seule, 2 agents à écriture limitée, 8 skills, 10 commandes.
- `opencode agent list` : les 9 agents `uxello-*` sont chargés en `subagent`.
- Permissions QSE/SSI : `edit`, `webfetch`, `websearch`, `task` et `external_directory` refusés.
- `npm run verify` : chaîne complète réussie.

## Périmètre global après Phase 3

| Catégorie | Agents |
|---|---|
| Lecture seule | `uxello-reviewer`, `uxello-security`, `uxello-database`, `uxello-architect`, `uxello-control-auditor`, `uxello-qse`, `uxello-ssi-expert` |
| Écriture limitée | `uxello-tester` (`tests/**`), `uxello-developer` (code/tests/scripts/docs) |

## Interdictions maintenues

- Aucune migration, aucun seed, aucun déploiement.
- Aucun `git commit`, `push`, `merge` ou `reset`.
- Aucun secret ni donnée client réelle.
- Aucune validation ou clôture d'anomalie critique.
- Aucune invention de conformité réglementaire.

## Critères de passage en Phase 4

1. Mesurer la qualité des revues QSE/SSI sur plusieurs interventions.
2. Vérifier que les agents citent bien le dépôt et n'inventent aucune règle.
3. Évaluer les coûts LLM et le temps de revue humaine.
4. Envisager l'écriture sur migrations uniquement avec validation humaine explicite.
5. Ne jamais autoriser un agent à valider, signer, clôturer une anomalie critique ou déployer.

## Retour arrière

```powershell
git revert <commit-phase-3>
```

ou supprimer `.opencode/`. Aucun état global OpenCode n'est modifié.
