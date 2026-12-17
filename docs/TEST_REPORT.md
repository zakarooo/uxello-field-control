# Rapport de tests — Lots 0 à 5

Date des vérifications : **11 décembre 2026**  
Environnement : Windows, Node.js 22.19.0, PostgreSQL 15.18 (cluster isolé, port 55432), Chromium 159.

## Synthèse

| Vérification | Commande | Résultat | Statut |
|---|---|---|---|
| TypeScript strict | `npm run typecheck` | Aucune erreur | **CONFIRMÉ** |
| Lint | `npm run lint` | Aucune erreur, aucun avertissement | **CONFIRMÉ** |
| Tests unitaires | `npm run test:unit` | 21 fichiers, 131 tests réussis | **CONFIRMÉ** |
| Tests d'intégration | `npm run test:integration` | 11 fichiers, 66 tests réussis | **CONFIRMÉ** |
| Couverture unitaire | `npm run test:coverage` | 90,88 % statements, 77,21 % branches | **CONFIRMÉ** |
| Couverture intégration | `npm run test:coverage` | 61,05 % statements, 48,26 % branches | **CONFIRMÉ**, sans seuil |
| Build production | `npm run build` | Compilation réussie, 41 routes | **CONFIRMÉ** |
| Tests E2E | `npm run test:e2e` | 32 tests réussis sur Chromium | **CONFIRMÉ** |
| E2E Neon | `npm run test:e2e:neon` | 32 tests réussis sur Neon preproduction (Postgres + S3) | **CONFIRMÉ** |
| Sauvegarde/restauration | `npm run test:backup` | 56 tables et 15 migrations vérifiées | **CONFIRMÉ** local |
| Sonde de santé | `npm run healthcheck` | OK sur préproduction, migrations 15 | **CONFIRMÉ** |
| Chaîne complète | `npm run verify` | Typecheck + lint + tests + build + E2E réussis | **CONFIRMÉ** |
| Intégration locale | `npm run ci` | ECC + typecheck + lint + couverture + build | **CONFIRMÉ** |
| Workflow GitHub Actions | `.github/workflows/ci.yml` | YAML validé | **FOURNI**, non exécuté |

La base TEST est réinitialisée avant chaque campagne d'intégration (schémas `public` et `drizzle` supprimés, migrations rejouées depuis zéro). La base DEV DEMO est réinitialisée avec `npm run db:seed` avant les E2E.

## Tests unitaires — 131 tests

### `tests/unit/permissions.test.ts` — 7 tests

- Unicité des codes de permission.
- Aucune permission inconnue référencée par un rôle.
- L'administrateur possède toutes les permissions.
- Le technicien possède `work_order:read_assigned` mais pas `read_all` ni `admin:manage`.
- Le responsable client possède `work_order:read_site` mais pas la gestion.
- Combinaisons `hasAnyPermission`.
- Séparation rédaction / revue technique / revue QSE / publication.

### `tests/unit/procedure-phases.test.ts` — 7 tests

- Ordre des phases de préparation à la remise en service.
- Non-régression des checklists historiques sans phase.
- Blocage d'une phase aval tant que la préparation obligatoire n'est pas renseignée.
- Cumul des phases amont et ignorance des phases aval.
- Non-blocage d'un contrôle optionnel, déjà répondu ou ignoré.
- Absence de blocage pour la phase de préparation.
- Regroupement des contrôles dans l'ordre des phases, héritage en dernier.

### `tests/unit/procedure-workflow.test.ts` — 3 tests

- Séparation rédaction / revue technique / revue QSE / publication / suspension.
- Modification réservée aux brouillons et versions à corriger.
- Présence des cinq phases obligatoires.

### `tests/unit/filters.test.ts` — 9 tests

- Période par défaut de 90 jours, bornée par une date de fin.
- Période explicite et période « tout l'historique ».
- Période inconnue ignorée.
- Validation UUID des filtres client/site.
- Activité inconnue ignorée.
- Nettoyage de la recherche.
- Site invalide rejeté.
- Troncature d'une recherche trop longue.

### `tests/unit/dashboard-metrics.test.ts` — 7 tests

- Contrôles sans réponse classés « non renseignés ».
- Contrôle non renseigné jamais compté conforme.
- Non applicables et non testés exclus du taux de conformité.
- Taux de conformité nul sans contrôle évalué.
- Taux de réalisation hors interventions annulées.
- Taux nul quand tout est annulé.
- Taux nul sans intervention.

### `tests/unit/seed-guard.test.ts` — 5 tests

- Production explicite refusée.
- Base Neon sans `APP_ENV=demo` refusée.
- Branche Neon explicitement DEMO acceptée.
- Base locale de développement acceptée.
- Base locale de test acceptée.

### `tests/unit/user-admin-validation.test.ts` — 7 tests

- Compte valide accepté et e-mail normalisé en minuscules.
- Mot de passe de moins de dix caractères refusé.
- E-mail invalide refusé.
- Statut inconnu refusé.
- Identifiant requis pour la mise à jour.
- Mise à jour valide avec statut suspendu.
- Réinitialisation de mot de passe validée.

### `tests/unit/backup-utils.test.ts` — 11 tests

- URL PostgreSQL analysée sans exposer le mot de passe.
- URL non PostgreSQL refusée.
- Nom de dump stable et assaini.
- Écarts de comptes de lignes détectés.
- `--confirm` obligatoire.
- Production refusée.
- Cible hors liste blanche refusée.
- Cible identique à la source refusée.
- Nom de base évoquant la production refusé.
- Cible Neon refusée sans autorisation.
- Restauration explicite sur la base de test acceptée.

### `tests/unit/healthcheck.test.ts` — 6 tests

- Service sain accepté.
- Base indisponible signalée.
- Stockage inconnu signalé.
- Écart de migrations signalé.
- Contrôle des migrations facultatif.
- Sonde sans nombre de migrations acceptée.

### `tests/unit/utils.test.ts` — 3 tests

- Fusion des classes truthy.
- Ignorance de null, undefined et false.
- Chaîne vide sans valeur.

### `tests/unit/labels.test.ts` — 8 tests

- Libellé connu, inconnu ou absent.
- Résolution des rôles.
- Dates valides et invalides.
- Pourcentages et nombres au format français.
- Tailles de fichier.
- Initiales.
- Ajout de jours sans mutation.

### `tests/unit/navigation.test.ts` — 7 tests

- Aucune section sans permission.
- Tableau de bord et statistiques filtrés.
- Intervention visible avec une permission affectée.
- Administration visible avec `admin:manage`.
- Navigation mobile limitée à cinq entrées prioritaires.
- Permissions respectées en mobile.

### `tests/unit/validation.test.ts` — 7 tests

- Normalisation du code client et rejet des caractères interdits.
- Validation d'un site et d'une référence équipement.
- Validation des métadonnées de document.
- Normalisation d'une procédure et de ses étapes.
- Validation d'une anomalie, d'une autorisation et d'un point d'arrêt.
- Validation des règles conditionnelles et des commentaires proposés.

### `tests/unit/measurements.test.ts` — 3 tests

- Résultat indéterminé sans seuil validé.
- Résultat dans ou hors plage avec un seuil validé.
- Résultat indéterminé si le seuil est invalide.

### `tests/unit/checklist-rules.test.ts` — 5 tests

- Contrôle toujours applicable.
- Dépendance au résultat d'un contrôle précédent : `pending`, `skipped`, `applicable`.
- Condition liée à l'état de l'équipement.
- Commentaires contextualisés sans observation inventée.
- Normalisation d'une règle invalide.

### `tests/unit/actor-scope.test.ts` — 4 tests

- Sélection déterministe de l'organisation active.
- Second critère stable par identifiant.
- Filtrage des adhésions de l'organisation active.
- Absence d'adhésion.

### `tests/unit/storage-driver.test.ts` — 6 tests

- Driver local par défaut.
- Driver S3-compatible accepté.
- Driver inconnu refusé.
- Stockage local refusé sur Vercel.
- Stockage local autorisé hors Vercel.
- Clé de stockage préfixée par l'organisation, sans traversée.

### `tests/unit/storage-s3.test.ts` — 12 tests

- Écriture avec clé générée, type MIME et empreinte SHA-256.
- Relecture d'un objet.
- Suppression idempotente.
- Refus d'un contenu incohérent avec le type déclaré.
- Traduction d'un échec réseau en erreur métier.
- Copie à clé identique pour la migration.
- Refus d'une empreinte locale incohérente avant écriture.
- Lecture de la taille et de l'empreinte distantes.
- Path-style activé pour un endpoint personnalisé, désactivable explicitement.
- Repli sur les variables `AWS_*` injectées par Neon.
- Échec explicite si les identifiants manquent.

### `tests/unit/env.test.ts` — 6 tests

- Configuration locale minimale acceptée.
- Secret d'authentification trop court refusé.
- Driver `s3` sans bucket ni identifiants refusé.
- Driver `s3` complet accepté.
- Variables `AWS_*` et `NEON_BUCKET` acceptées.
- Driver inconnu refusé.

### `tests/unit/next-config.test.ts` — 2 tests

- En-têtes de sécurité appliqués à toutes les routes, dont Content-Security-Policy.
- En-tête `X-Powered-By` désactivé.

### `tests/unit/validation-workflow.test.ts` — 6 tests

- Application du second niveau aux seules interventions critiques.
- Calcul du prochain niveau et de l'approbation complète.
- Interdiction de valider un niveau avant le précédent.
- Refus d'un niveau déjà décidé ou non applicable.
- Résumé des résultats sans compter les non testés comme conformes.

## Tests d'intégration — 66 tests

### `tests/integration/procedures.test.ts` — 3 tests

- Génération depuis une procédure publiée puis idempotence.
- Refus de modification des étapes d'une version publiée.
- Signalement d'une génération sans procédure publiée applicable (aucune checklist créée, équipement listé comme manquant).

### `tests/integration/procedure-modes.test.ts` — 7 tests

- Snapshot de checklist avec phases, type d'étape et point d'arrêt.
- Génération automatique d'un point d'arrêt bloquant sans doublon.
- Blocage serveur de l'exécution tant que préparation et sécurité ne sont pas renseignées.
- Non-blocage d'une phase de sécurité ignorée ou non obligatoire.
- Snapshot de rapport enrichi avec le cadrage, les phases, les risques et la sécurité.
- Espace d'exécution exposant phases, risques et mesures de sécurité.
- Immuabilité des nouvelles tables et des revues sur version publiée.
- Version brouillon toujours modifiable.

### `tests/integration/procedure-workflow.test.ts` — 6 tests

- Enchaînement rédaction → revue technique → revue QSE → publication → suspension → reprise → archivage.
- Refus de revue par l'auteur et de revue QSE par le validateur technique.
- Refus de publication par l'auteur ou par le validateur QSE.
- Corrections demandées et incrément du cycle de revue.
- Blocage de publication d'un mode opératoire incomplet.
- Immuabilité du contenu pendant la suspension.

### `tests/integration/notifications.test.ts` — 1 test

- Notifie les validateurs technique et QSE lors des transitions.
- Vérifie le compteur non lu, la lecture unitaire et la lecture globale.

### `tests/integration/intelligent-checklists.test.ts` — 10 tests

- Une checklist distincte par équipement de même famille.
- Une checklist par famille sur une intervention multi-familles (sprinkler + SSI + désenfumage).
- Signalement des équipements sans procédure applicable.
- Idempotence sur une intervention multi-équipements.
- Contrôle conditionnel marqué non applicable selon l'état de l'équipement.
- Blocage de clôture tant qu'un contrôle obligatoire n'a pas de résultat.
- Blocage de clôture pour mesure et signature obligatoires manquantes ; photo non bloquante.
- Absence de blocage pour un contrôle non applicable par règle.
- Traçabilité d'une demande de fiche pour un équipement sans checklist.
- Interdiction de deux anomalies liées à la même réponse de contrôle (index unique).

### `tests/integration/validation-report.test.ts` — 6 tests

- Initialisation d'un seul niveau pour une intervention non critique.
- Initialisation de deux niveaux ordonnés pour une intervention critique.
- Génération d'un PDF archivé, empreinté SHA-256 et immuable (trigger PostgreSQL).
- Conservation du numéro de rapport et création d'une deuxième version.
- Refus de génération avant validation.
- Téléchargement du rapport limité au périmètre d'intervention.

### `tests/integration/remediation.test.ts` — 3 tests

- Blocage de clôture pour contrôle non conforme sans anomalie liée.
- Immuabilité des signatures et transitions de validation définitives.
- Refus d'une version non archivée sous un rapport archivé.

### `tests/integration/document-access.test.ts` — 3 tests

- Refus d'un document équipement hors organisation, hors site ou sans permission.
- Refus d'une pièce jointe de contrôle à un utilisateur non affecté.
- Isolation des pièces jointes d'anomalie, d'action corrective et de mesure.

### `tests/integration/guards.test.ts` — 12 tests

- Périmètre des données par rôle et par site.
- Isolation des documents privés.
- Refus des actions hors périmètre.
- Contrôles de permissions et de transitions d'état.

### `tests/integration/storage.test.ts` — 5 tests

- Empreinte SHA-256 et stockage privé.
- Refus des formats ou tailles invalides.
- Lecture authentifiée.
- Suppression et cohérence des métadonnées.
- Dispatch local via l'abstraction de stockage.

### `tests/integration/user-admin.test.ts` — 10 tests

- Création d'un compte local avec rôle, adhésion, mot de passe haché et audit.
- Refus d'un e-mail déjà utilisé, insensible à la casse.
- Refus d'attribution du rôle administrateur par un non-administrateur.
- Refus d'un rôle inconnu.
- Refus de désactiver son propre compte.
- Refus de retirer le dernier administrateur actif.
- Refus d'un utilisateur d'une autre organisation.
- Suspension : adhésion inactive et sessions supprimées.
- Réinitialisation du mot de passe et invalidation des sessions.
- Refus d'un acteur sans permission d'administration.

## Tests E2E — 32 tests

- 2 tests d'exploitation :
  - sonde `GET /api/health` : base, latence, stockage, migrations et uptime disponibles ;
  - en-têtes de sécurité HTTP et CSP sur une page publique.
- 5 tests d'authentification et de tableau de bord.
- 2 tests de patrimoine et documents privés.
- 2 tests d'exécution terrain :
  - saisie d'un contrôle et d'une mesure, avec mode opératoire et groupes de phases affichés ;
  - refus d'exécution d'une intervention non affectée.
- 3 tests de fiches intelligentes :
  - mobile 390 px avec commentaire proposé, photo et lien anomalie prérempli ;
  - clôture refusée sans signature obligatoire, photo non bloquante ;
  - demande de fiche manquante tracée sans sélection arbitraire de procédure.
- 2 tests de référentiel et génération de checklist.
- 1 test de notifications : accès à la boîte de réception depuis la barre supérieure.
- 2 tests de modes opératoires :
  - brouillon Q-Fuel avec cadrage, phases, risques et mise en sécurité ;
  - technicien en lecture seule, sans action de modification.
- 2 tests de qualité, autorisations et points d'arrêt.
- 3 tests de validation, signature et rapport :
  - approbation, signature simple, clôture et téléchargement d'un PDF réel ;
  - rejet motivé avec retour en cours ;
  - lisibilité mobile 390 px de la restitution.
- 1 test de cycle de vie des anomalies : création, refus de rôle, résolution, validation QSE et clôture.
- 4 tests de contrôle d'accès RBAC :
  - refus client sur statistiques, procédures, anomalies, patrimoine et leurs détails ;
  - accès client conservé à ses clients et sites ;
  - refus technicien sur les statistiques ;
  - accès technicien conservé aux procédures, au patrimoine et aux anomalies.
- 1 test de recette métier : rédaction QSE, revue technique, revue QSE et publication du mode opératoire Q-Fuel.
- 2 tests d'administration des utilisateurs :
  - création d'un compte local puis suspension, avec contrôle dans la liste ;
  - refus d'accès du technicien à la création de comptes.

Les E2E s'exécutent sur un serveur de production isolé (port 3100 par défaut) et ne réutilisent plus un serveur de développement.

## Points vérifiés manuellement

- Migration `0006_intelligent_checklists.sql` appliquée sur DEV et rejouée sur TEST.
- Migration `0007_left_goliath.sql` (demandes de fiche) appliquée sur DEV et rejouée sur TEST.
- Migration `0008_little_ogun.sql` (règles de validation, cycles, rapports) appliquée sur DEV et rejouée sur TEST.
- Migration `0009_dusty_gressill.sql` (horodatage de validation d'anomalie, triggers signatures/validations/rapports) appliquée sur DEV et rejouée sur TEST.
- Migration `0010_early_avengers.sql` (domaines techniques, phases, risques, sécurité, ressources, revues) appliquée sur DEV et rejouée sur TEST.
- Migration `0011_procedure_modes_guards.sql` (immuabilité des nouvelles tables) appliquée sur DEV et rejouée sur TEST.
- Migration `0012_lying_switch.sql` (statuts de revue et cycle de revue) appliquée sur DEV et rejouée sur TEST.
- Migration `0013_procedure_workflow_guards.sql` (suspension et reprise) appliquée sur DEV et rejouée sur TEST.
- Migration `0014_procedure_suspension_guard_fix.sql` (correction du garde de suspension) appliquée sur DEV et rejouée sur TEST.
- Incrément 4 des modes opératoires : **131 tests unitaires, 66 tests d'intégration, 32 tests E2E, build 41 routes**.
- E2E incrément 4 rejoué sur Neon preproduction : **32 tests réussis**, dont la recette métier complète, les tests RBAC et l'administration des utilisateurs.
- Administration des utilisateurs/rôles : création locale, rôles, sites, suspension, réinitialisation de mot de passe et audit transactionnel. Voir `docs/P1_ADMIN_USERS_REPORT.md`.
- Sauvegarde/restauration : drill local réussi, 56 tables et 15 migrations comparées. Voir `docs/P1_BACKUP_SUPERVISION_REPORT.md`.
- Supervision : `/api/health` enrichi (latence, migrations, uptime) et sonde `npm run healthcheck` validée sur préproduction. Runbook : `docs/EXPLOITATION.md`.
- CI/CD et couverture : seuils unitaires bloquants, couverture d'intégration publiée, workflow GitHub Actions fourni. Voir `docs/P1_CI_COVERAGE_REPORT.md` et `docs/CI_CD.md`.
- Correctif P0 RBAC : gardes de permission sur toutes les pages de lecture/détail, 4 tests E2E négatifs/positifs. Voir `docs/P0_RBAC_CORRECTION_REPORT.md`.
- Fiabilisation statistiques, garde-fou du seed, audit non absorbé et CSP : voir `docs/P1_STATS_SEED_SECURITY_REPORT.md`.
- Recette métier détaillée : `docs/RECETTE_METIER_MODES_OPERATOIRES.md` — validation experte encore requise.
- Seed DEMO corrigé : suppression préalable des revues de procédure avant les signatures, pour respecter les triggers d'immuabilité.
- L'écran d'exécution expose le cadrage, les phases, les risques, les mesures de sécurité et les points d'arrêt ; les contrôles sont regroupés par phase.
- Les checklists historiques sans phase restent affichées dans un groupe « Contrôles historiques ».
- `npm run db:check` sur DEV : **15 migrations, tables et triggers modes opératoires OK**.
- Le snapshot de rapport inclut le cadrage, les phases, les risques et les mesures de sécurité.
- Les notifications de revue technique, QSE, publication, suspension et archivage sont créées et consultables.
- La branche Neon de production n'a **pas** été migrée pendant les incréments 1 à 3.
- La branche Neon `preproduction` a été migrée : **15 migrations**, tables et triggers OK, seed DEMO, E2E **30/30**.
- Procédure de migration préparée dans `docs/NEON_MIGRATION_INC3.md`.
- Abstraction de stockage `local`/`s3` testée avec un client S3 mocké, puis contre le bucket Neon réel.
- Bucket Neon `uxello-documents` créé et privé ; migration réelle **4/4** avec vérification SHA-256.
- Vérification distante `storage:check` : **4/4**.
- Aller-retour réel upload/lecture/head/suppression : **OK**.
- E2E complet avec `STORAGE_DRIVER=s3` : **22 tests réussis**.
- PostgreSQL Neon 18.7 : **50 tables**, **8 triggers**, migrations appliquées sans erreur.
- Seed DEMO chargé sur Neon : 14 interventions, 6 anomalies, comptes fictifs.
- E2E complet `npm run test:e2e:neon` sur Neon preproduction (Postgres + Neon S3) : **32 tests réussis**.
- Script `storage:verify` exécuté en dry-run sur DEMO : 4 objets vérifiés, 0 échec (dont artefacts E2E).
- Validation d'environnement : `s3` exige bucket et identifiants ; stockage local refusé sur Vercel.
- Sonde `GET /api/health` et en-têtes de sécurité vérifiés en E2E.
- Tests d'isolation documentaire entre organisations, sites et interventions.
- Cycle de vie complet d'une anomalie critique couvert par un E2E avec validation QSE humaine.
- PDF généré côté serveur avec `pdf-lib`, en-tête `%PDF-` vérifié et SHA-256 comparé au fichier stocké.
- Trigger d'immutabilité des versions de rapport archivées vérifié.
- Aucun fichier de production ni donnée réelle modifiés.
- Les données DEMO restent explicitement fictives.
- Aucun push, merge ou déploiement effectué.

## Limites résiduelles

- La signature est une signature simple tracée (nom, rôle, horodatage, empreinte SHA-256, IP/UA), non qualifiée au sens eIDAS.
- L'archivage est local (`var/storage`) et ne constitue pas un archivage probant certifié.
- La PWA et le mode hors ligne restent hors périmètre du lot 5.
- Les seuils de mesure restent dépendants d'une configuration validée ; sans seuil, le résultat est indéterminé.
- Les demandes de fiche et les notifications automatiques ne sont pas encore reliées à un moteur de notification.
