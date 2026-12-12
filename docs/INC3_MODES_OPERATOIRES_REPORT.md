# Incrément 3 — Restitution, notifications et préparation Neon

Date : 12 décembre 2026  
Branche : `feat/modes-operatoires-inc3`  
Base : `feat/modes-operatoires-inc2` — `abf8e31`  
Commit de l'incrément : `2d39336`  
Statut : **développé et vérifié localement, non déployé, non migré en production**.

## 1. Objectif

- Enrichir le snapshot et le rapport PDF avec le mode opératoire appliqué.
- Ajouter les notifications applicatives de revue, publication, suspension et archivage.
- Préparer la migration Neon sans l'exécuter.

## 2. Rapport et PDF

Le snapshot de rapport contient désormais, pour chaque checklist :

- objectif, périmètre, type d'installation ;
- prérequis, conditions de mise en sécurité, conditions de remise en service ;
- gestion des anomalies ;
- phases du mode opératoire ;
- analyse des risques ;
- mesures de mise en sécurité ;
- phase, type d'étape et point d'arrêt pour chaque contrôle.

Le PDF ajoute ces éléments avant les contrôles de chaque équipement. Les anciens snapshots restent lisibles : le rendu tolère les champs absents.

## 3. Notifications

Notifications créées lors des transitions :

| Événement | Destinataires |
|---|---|
| Soumission en revue technique | Validateurs techniques |
| Revue technique approuvée | Validateurs QSE |
| Revue technique refusée | Auteur |
| Revue QSE approuvée | Diffuseurs et auteur |
| Revue QSE refusée | Auteur |
| Publication | Auteur et validateurs |
| Suspension | Auteur |
| Reprise | Auteur |
| Archivage | Auteur |

- Les notifications sont créées dans la même transaction que la décision.
- La boîte `/notifications` est accessible depuis la barre supérieure avec compteur non lu.
- Chaque utilisateur ne voit que ses notifications.
- Lecture unitaire et lecture globale disponibles.
- Aucun e-mail ni push : notifications applicatives uniquement.

## 4. Préparation Neon

- Script `npm run db:check` / `db:check:neon` : vérification **en lecture seule** des tables et triggers des modes opératoires.
- Documentation `docs/NEON_MIGRATION_INC3.md` : préconditions, séquence, contrôles et retour arrière.
- Vérification locale : **15 migrations**, tables et triggers OK.
- Branche Neon `preproduction` (`br-aged-rain-bgz7b92b`) créée depuis `production`.
- Avant migration : 10 migrations, tables manquantes.
- Après migration : **15 migrations**, tables et triggers OK.
- Bucket `uxello-documents` copié sur la branche, seed DEMO exécuté.
- E2E contre Neon preproduction Postgres + bucket : **25/25**.
- La branche Neon de production n'a **pas** été migrée.

## 5. Tests

| Vérification | Résultat |
|---|---|
| `npm run typecheck` | Aucune erreur |
| `npm run lint` | Aucune erreur |
| `npm run test:unit` | **13 fichiers, 75 tests** |
| `npm run test:integration` | **10 fichiers, 55 tests** |
| `npm run build` | Compilation réussie, 41 routes |
| `npm run test:e2e` | **25 tests** |
| `npm run verify` | **EXIT=0** |
| `npm run db:check` | 15 migrations, tables et triggers OK |

Tests ajoutés :

- `tests/integration/notifications.test.ts` — notifications de revue et suivi de lecture.
- `tests/integration/procedure-modes.test.ts` — snapshot de rapport enrichi.
- `tests/e2e/notifications.spec.ts` — accès à la boîte de notifications.

## 6. Limites restantes

- Parcours multi-utilisateurs couvert en intégration, pas en E2E navigateur multi-sessions.
- Versions `validated` héritées sans revues à reprendre manuellement.
- Notifications sans e-mail ni push.
- Branche Neon de production non migrée.
- Q-Fuel toujours en brouillon fictif à compléter par un expert.
- Signatures simples, non qualifiées.

## 7. Décision

**GO** pour valider l'incrément 3 et la migration Neon de `preproduction`.
**NO GO** pour migrer la branche `production` ou déployer sans sauvegarde, fenêtre de migration et validation humaine.
