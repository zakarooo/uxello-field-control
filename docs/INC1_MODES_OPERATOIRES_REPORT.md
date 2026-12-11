# Incrément 1 — Fondations du référentiel de modes opératoires

Date : 11 décembre 2026  
Branche : `feat/modes-operatoires-inc1`  
Base de départ : `feat/ecc-pilot` — `7ce53f6`  
Commit de l'incrément : `e07fa77`  
Statut : **développé et vérifié localement, non déployé, non migré en production**.  
Suite : l'incrément 2 ajoute le workflow de revue et la séparation des responsabilités — voir `docs/INC2_MODES_OPERATOIRES_REPORT.md`.

## 1. Objectif

Poser les fondations additives du référentiel professionnel de modes opératoires sans casser les procédures existantes :

- domaines techniques ;
- cadrage du mode opératoire ;
- phases Préparation → Mise en sécurité → Exécution → Contrôle → Remise en service ;
- analyse des risques ;
- mesures de sécurité ;
- ressources et prérequis ;
- revues technique et QSE ;
- immuabilité des versions publiées ;
- verrouillage serveur des phases de sécurité à l'exécution.

## 2. Décisions appliquées

1. Aucune fonctionnalité existante supprimée.
2. Ajouts uniquement additifs.
3. Aucune procédure publiée existante modifiée.
4. Immuabilité étendue aux nouvelles tables.
5. Permissions granulaires préparées pour la séparation des responsabilités.
6. Rôles existants identifiés avant modification.
7. Exigences de complétude réservées aux futures versions.
8. Exemple Q-Fuel conservé en **brouillon**.
9. Blocage serveur des phases de sécurité implémenté.
10. Aucun déploiement, aucune migration de production.

## 3. Migrations

Dernière migration réelle avant l'incrément : **`0009_dusty_gressill.sql`** et entrée `idx: 9` du journal Drizzle.

| Migration | Contenu |
|---|---|
| `0010_early_avengers.sql` | Tables `technical_domains`, `procedure_phases`, `procedure_risks`, `procedure_safety_measures`, `procedure_resources`, `procedure_reviews` ; colonnes de cadrage sur `procedure_versions` ; phases et types d'étapes sur `procedure_steps` ; snapshot de phase sur `checklist_items` ; lien point d'arrêt ↔ item de checklist. |
| `0011_procedure_modes_guards.sql` | Mise à jour du trigger des versions publiées ; triggers d'immuabilité sur phases, risques, mesures de sécurité, ressources et revues. |

Aucune valeur de l'enum `procedure_status` n'a été ajoutée dans cet incrément. Les statuts de revue technique/QSE, `to_correct` et `suspended` restent prévus pour l'incrément 2 afin d'éviter une migration d'enum risquée.

## 4. Modèle ajouté

### Nouvelles tables

- `technical_domains` : taxonomie contrôlée par organisation.
- `procedure_phases` : une phase par type et par version.
- `procedure_risks` : danger, cause, conséquence, gravité, probabilité, prévention, compensation, risque résiduel, source.
- `procedure_safety_measures` : consignation, neutralisation, balisage, compensation, vérification, coordination.
- `procedure_resources` : outillage, EPI, compétence, habilitation, document.
- `procedure_reviews` : revue technique ou QSE, cycle, décision, commentaire, signature éventuelle.

### Colonnes ajoutées

- `procedure_versions` : objectif, périmètre, type d'installation, prérequis, conditions de sécurité, conditions de remise en service, gestion des anomalies, motif de révision, dates de validation/suspension, motif de suspension.
- `procedure_steps` : phase, type d'étape, point d'arrêt, seuil de mesure.
- `checklist_items` : phase, position de phase, type d'étape, point d'arrêt, seuil de mesure.
- `stop_points` : lien vers l'item de checklist à l'origine du point d'arrêt.

## 5. Permissions préparées

| Permission | Rôle(s) |
|---|---|
| `procedure:author` | QSE, responsable d'affaires, conducteur de travaux, admin |
| `procedure:review_technical` | Responsable d'affaires, conducteur de travaux, admin |
| `procedure:review_qse` | QSE, admin |
| `procedure:publish` | Directeur, admin |
| `procedure:suspend` | QSE, directeur, admin |

`procedure:manage` est conservé pour compatibilité. Aucun rôle non-admin ne cumule les deux revues. Les transitions de workflow et leur application stricte restent à implémenter dans l'incrément 2.

## 6. Immuabilité

- Les nouvelles colonnes de `procedure_versions` sont protégées après publication.
- Les phases, risques, mesures de sécurité et ressources sont bloqués en insertion, modification et suppression sur une version publiée ou archivée.
- Les revues sont append-only : modification et suppression interdites.
- Les étapes et documents existants restent protégés par les triggers des migrations 0002 et 0004.
- Le seed DEMO désactive temporairement les nouveaux triggers pour sa remise à zéro privilégiée.

## 7. Exécution et sécurité

- Les checklists générées conservent la phase, le type d'étape, le point d'arrêt et le seuil dans le snapshot.
- Les étapes de type point d'arrêt génèrent automatiquement un `stop_point` bloquant, sans doublon.
- Le serveur refuse la saisie d'une étape d'exécution si des étapes obligatoires de préparation ou de mise en sécurité ne sont pas renseignées.
- Les checklists historiques sans phase restent compatibles : aucun blocage rétroactif.

## 8. Données DEMO

- 14 domaines techniques ajoutés.
- Catégories existantes rattachées à un domaine.
- Procédures existantes rattachées à un domaine.
- Nouveau brouillon `PROC-SPR-QFUEL-001` :
  - phases complètes ;
  - risques d'interaction (arrosage, CO₂, disjoncteurs, automatismes, asservissements, alarmes, neutralisation) ;
  - mesures de sécurité génériques encadrées ;
  - ressources à définir ;
  - **aucune séquence universelle de neutralisation** ;
  - valeurs et mesures explicitement laissées à la documentation du site et à l'expert.

## 9. Interface

- Page de version de procédure enrichie en lecture seule :
  - Cadrage et périmètre ;
  - Phases du mode opératoire ;
  - Analyse des risques ;
  - Mise en sécurité ;
  - Ressources et prérequis ;
  - Revue et validation.
- Les sections ne s'affichent que si des données existent.
- Aucun formulaire d'édition des nouveaux champs dans cet incrément : la saisie/révision est prévue pour l'incrément 2.

## 10. Tests et résultats

| Vérification | Résultat |
|---|---|
| `npm run typecheck` | Aucune erreur |
| `npm run lint` | Aucune erreur |
| `npm run test:unit` | **12 fichiers, 72 tests** |
| `npm run test:integration` | **8 fichiers, 47 tests** |
| `npm run build` | Compilation réussie, 41 routes |
| `npm run test:e2e` | **24 tests** |
| `npm run verify` | **EXIT=0** |

Tests ajoutés :

- `tests/unit/procedure-phases.test.ts` : ordre des phases, non-régression des checklists historiques, blocage des phases aval, éléments ignorés/optionnels.
- `tests/unit/permissions.test.ts` : séparation rédaction / revue technique / revue QSE / publication.
- `tests/integration/procedure-modes.test.ts` : snapshot de phases, génération de point d'arrêt, blocage de sécurité, immuabilité des nouvelles tables, brouillon modifiable.
- `tests/e2e/procedure-modes.spec.ts` : brouillon Q-Fuel visible, sections affichées, technicien en lecture seule.

## 11. Point d'attention découvert

Next.js charge automatiquement `.env.production.local` lorsque `NODE_ENV=production`. Le fichier de préproduction Neon a donc été renommé en **`.env.neon.local`**, chargé uniquement par les scripts explicites (`--env-file`). Cela évite qu'un serveur E2E local utilise par erreur la base Neon.

## 12. Limites de l'incrément 1

- Pas de formulaire de saisie des phases/risques/sécurité/ressources.
- Pas de workflow de revue technique/QSE ni de statuts `in_technical_review`, `in_qse_review`, `to_correct`, `suspended`.
- Pas de séparation stricte appliquée aux transitions (permissions préparées seulement).
- Pas d'enrichissement du rapport PDF avec le mode opératoire.
- Pas d'exigence de complétude à la publication.
- Pas de migration de la branche Neon de production.
- Le brouillon Q-Fuel contient volontairement des champs à compléter par un expert.

## 13. Décision

**GO** pour valider l'incrément 1 et passer à la conception détaillée de l'incrément 2.  
**NO GO** pour un déploiement ou une migration de production sans validation de ce rapport.
