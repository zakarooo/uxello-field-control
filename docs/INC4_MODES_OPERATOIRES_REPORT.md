# Incrément 4 — Exécution terrain par phases et visibilité du mode opératoire

Date : 12 décembre 2026  
Branche : `feat/modes-operatoires-inc4`  
Base : `feat/modes-operatoires-inc3` — `33125d3`  
Commit de l'incrément : `071ad77` (fondations `ffe916c`)  
Statut : **développé et vérifié localement et sur préproduction, non déployé**.

## 1. Objectif

Rendre le mode opératoire directement lisible pendant l'intervention :

- afficher le cadrage, les phases, les risques et les mesures de sécurité ;
- regrouper les contrôles par phase ;
- distinguer les points d'arrêt ;
- conserver la compatibilité avec les checklists historiques.

## 2. Écran d'exécution

Chaque checklist affiche désormais :

- le cadrage du mode opératoire : objectif, périmètre, type d'installation ;
- les conditions de mise en sécurité ;
- les cinq phases sous forme de badges ;
- l'analyse des risques, avec gravité, probabilité et prévention ;
- les mesures de mise en sécurité, avec autorisation, vérification et remise en service ;
- les conditions de remise en service.

Les contrôles sont regroupés par phase, dans l'ordre :

1. Préparation ;
2. Mise en sécurité ;
3. Exécution ;
4. Contrôle et validation ;
5. Remise en service.

Les checklists historiques sans phase sont affichées dans un groupe **« Contrôles historiques »**, sans blocage rétroactif.

Chaque groupe affiche son avancement. Les points d'arrêt restent signalés par leur badge et bloquent la clôture selon les règles existantes.

## 3. Services et données

- `getExecutionWorkspace` charge désormais le cadrage, les phases, les risques et les mesures de sécurité de la version de procédure.
- Le type `ExecutionChecklist` expose `modeOperatoire`.
- Le helper `groupItemsByPhase` regroupe les contrôles sans duplication de logique métier.
- Aucune migration supplémentaire : le schéma de l'incrément 1 et le workflow de l'incrément 2 sont réutilisés.

## 4. Interface

- Nouveau composant `ExecutionModeSummary`.
- Groupes de phases dans la page d'exécution.
- Les formulaires de contrôle, mesure, photo et signature existants restent inchangés.
- L'écran mobile conserve les cibles tactiles et la progression existantes.

## 5. Tests

| Vérification | Résultat |
|---|---|
| `npm run typecheck` | Aucune erreur |
| `npm run lint` | Aucune erreur |
| `npm run test:unit` | **13 fichiers, 76 tests** |
| `npm run test:integration` | **10 fichiers, 56 tests** |
| `npm run build` | Compilation réussie, 41 routes |
| `npm run test:e2e` | **30 tests** (dont 4 tests RBAC ajoutés après l'audit) |
| `npm run verify` | **EXIT=0** |
| E2E Neon preproduction | **30 tests réussis** après seed de la branche |

Tests ajoutés :

- `tests/unit/procedure-phases.test.ts` — regroupement des phases et placement de l'héritage.
- `tests/integration/procedure-modes.test.ts` — espace d'exécution exposant phases, risques et sécurité.
- `tests/e2e/execution.spec.ts` — présence du mode opératoire et des groupes de phases.
- `tests/e2e/zz-recette-metier.spec.ts` — rédaction QSE, revue technique, revue QSE et publication du mode opératoire Q-Fuel.

## 5 bis. Recette métier automatisée

Scénario exécuté sur DEV et sur Neon preproduction :

1. QSE ajoute une étape au brouillon Q-Fuel et la rattache à la phase Exécution.
2. QSE soumet à la revue technique.
3. Responsable d'affaires approuve la revue technique.
4. Administrateur approuve la revue QSE.
5. Directeur publie la version.

Le scénario vérifie la séparation des rôles, la complétude et l'absence de contournement. Il a révélé un défaut de seed : la suppression des signatures déclenchait le trigger d'immuabilité des revues. Le seed désactive désormais temporairement ce trigger et supprime les revues avant les signatures.

## 6. Limites restantes

- Pas d'E2E avec une procédure phaseée publiée et utilisée sur une intervention ; le service et le regroupement sont testés en intégration/unité.
- Parcours multi-utilisateurs de revue couvert en intégration, pas en E2E multi-sessions.
- Versions `validated` héritées sans revues à reprendre manuellement.
- Notifications sans e-mail ni push.
- Branche Neon de production non migrée.
- Q-Fuel toujours en brouillon fictif à compléter par un expert.
- Signatures simples, non qualifiées.

## 7. Décision

**GO** pour valider l'incrément 4 et poursuivre la recette métier sur préproduction.  
**NO GO** pour un déploiement public ou une migration de production sans validation humaine et sauvegarde.
