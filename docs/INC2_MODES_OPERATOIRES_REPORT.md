# Incrément 2 — Workflow de revue et séparation des responsabilités

Date : 12 décembre 2026  
Branche : `feat/modes-operatoires-inc2`  
Base : `feat/modes-operatoires-inc1` — `e8781c2`  
Commit de l'incrément : `e4934fd`  
Statut : **développé et vérifié localement, non déployé, non migré en production**.

## 1. Objectif

Mettre en place le cycle de revue professionnel d'un mode opératoire :

- revue technique ;
- revue QSE ;
- corrections et resoumission ;
- publication ;
- suspension et reprise ;
- archivage ;
- séparation stricte des responsabilités ;
- formulaires de saisie du cadrage, des phases, risques, mesures de sécurité et ressources ;
- contrôle de complétude avant publication.

## 2. Migrations

Dernière migration de l'incrément 1 : `0011_procedure_modes_guards.sql`.

| Migration | Contenu |
|---|---|
| `0012_lying_switch.sql` | Ajout des statuts `in_technical_review`, `in_qse_review`, `to_correct`, `suspended` ; ajout de `review_cycle` sur `procedure_versions`. |
| `0013_procedure_workflow_guards.sql` | Trigger de suspension/reprise ; immuabilité du contenu pendant la suspension. |
| `0014_procedure_suspension_guard_fix.sql` | Correction : une mise à jour de contenu sur une version suspendue est désormais évaluée par la règle d'immuabilité, sans être rejetée comme une transition de statut. |

Aucune migration n'a été appliquée à la branche Neon de production.

## 3. Workflow

```text
draft
  → in_technical_review
      → in_qse_review
          → validated → published → suspended → published
                                   → archived
      → to_correct → draft (cycle de revue +1)
  → to_correct → draft (cycle de revue +1)
```

Règles appliquées côté serveur :

- auteur ≠ validateur technique ;
- validateur technique ≠ validateur QSE ;
- diffuseur ≠ auteur, validateur technique et validateur QSE ;
- motif obligatoire pour un refus ou une suspension ;
- mise à jour conditionnelle du statut pour éviter les doubles décisions ;
- signature simple et audit dans la même transaction.

## 4. Permissions appliquées

| Permission | Rôles |
|---|---|
| `procedure:author` | QSE, responsable d'affaires, conducteur de travaux, admin |
| `procedure:review_technical` | Responsable d'affaires, conducteur de travaux, admin |
| `procedure:review_qse` | QSE, admin |
| `procedure:publish` | Directeur, admin |
| `procedure:suspend` | QSE, directeur, admin |

Les actions de création, modification, étapes et documents acceptent désormais `procedure:author` ou `procedure:manage`.

## 5. Complétude avant publication

La publication est refusée si l'un des éléments suivants manque :

- objectif, périmètre, type d'installation ;
- prérequis, conditions de mise en sécurité, conditions de remise en service ;
- gestion des anomalies ;
- domaine technique ;
- cinq phases : préparation, sécurité, exécution, contrôle, remise en service ;
- au moins une étape, toutes rattachées à une phase ;
- au moins une étape de contrôle ;
- au moins un risque ;
- au moins une mesure de mise en sécurité ;
- au moins une ressource ;
- revue technique approuvée et revue QSE approuvée pour le cycle courant.

## 6. Interface

- Panneau de workflow : soumission, approbation/refus technique, approbation/refus QSE, publication, suspension, reprise, archivage.
- Éditeur de mode opératoire sur les statuts `draft` et `to_correct` :
  - cadrage ;
  - phases ;
  - risques ;
  - mesures de sécurité ;
  - ressources.
- Sélection du domaine technique à la création et à la modification d'une procédure.
- Les versions en revue, validées, publiées, suspendues ou archivées sont en lecture seule.

## 7. Sécurité et traçabilité

- Chaque revue crée une signature simple avec empreinte SHA-256.
- Les signatures et revues sont immuables.
- Les transitions sensibles utilisent `writeAuditTx` dans la même transaction.
- Les erreurs d'audit ne sont plus absorbées pour ces décisions.
- Le contenu d'une version publiée ou suspendue reste immuable.
- Le seed DEMO désactive les triggers pour sa remise à zéro privilégiée.

## 8. Tests

| Vérification | Résultat |
|---|---|
| `npm run typecheck` | Aucune erreur |
| `npm run lint` | Aucune erreur |
| `npm run test:unit` | **13 fichiers, 75 tests** |
| `npm run test:integration` | **9 fichiers, 53 tests** |
| `npm run build` | Compilation réussie, 41 routes |
| `npm run test:e2e` | **24 tests** |
| `npm run verify` | **EXIT=0** |

Tests ajoutés :

- `tests/unit/procedure-workflow.test.ts` — permissions et statuts modifiables.
- `tests/integration/procedure-workflow.test.ts` — cycle complet, refus, resoumission, séparation, complétude, suspension.
- `tests/e2e/procedure-modes.spec.ts` — affichage du brouillon et des actions de workflow, lecture seule technicien.

## 9. Point corrigé en cours d'incrément

Le premier trigger de suspension refusait une mise à jour de contenu sur une version suspendue avec le message de transition de statut. La migration `0014_procedure_suspension_guard_fix.sql` autorise le statut inchangé et laisse la règle d'immuabilité produire le bon refus.

## 10. Limites restantes

- Rapport PDF non enrichi avec le mode opératoire.
- Parcours multi-utilisateurs couvert en intégration, pas en E2E navigateur multi-sessions.
- Versions `validated` héritées sans revues à reprendre manuellement ou via nouvelle version.
- Notifications aux validateurs non implémentées.
- Branche Neon de production non migrée.
- Q-Fuel toujours en brouillon fictif à compléter par un expert.

## 11. Décision

**GO** pour valider l'incrément 2 et préparer l'incrément 3 (restitution PDF, notifications et préparation de migration Neon).  
**NO GO** pour un déploiement ou une migration de production sans validation de ce rapport.
