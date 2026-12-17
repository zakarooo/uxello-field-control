# Modèle de données — V1

Le schéma complet est défini dans `src/db/schema.ts` et versionné dans `drizzle/`.

## Principes

- Clés primaires UUID (`gen_random_uuid()`) sauf identités better-auth en `text`.
- Horodatages `timestamptz` avec `created_at` / `updated_at`.
- Suppression logique par `archived_at` pour les données de référentiel sensibles.
- Contraintes `CHECK`, clés étrangères et index explicites.
- Migration `0000_initial_schema` : structure.
- Migration `0001_audit_and_procedure_guards` : triggers et privilèges.
- Migration `0002_archived_procedure_immutability` : immutabilité des versions archivées.
- Migration `0003_procedure_documents_and_criteria` : documents de procédure et critères.
- Migration `0004_procedure_steps_immutability` : immutabilité des étapes publiées.
- Migration `0005_checklist_response_attachments` : photos privées de réponses.
- Migration `0006_intelligent_checklists` : règles conditionnelles, commentaires, matrice de gravité, pièces jointes et anti-doublon d'anomalie.
- Migration `0007_left_goliath` : demandes de fiche manquante.
- Migration `0008_little_ogun` : règles et cycles de validation, unicité des signatures, unicité des rapports par intervention, immutabilité des versions archivées.
- Migration `0009_dusty_gressill` : horodatage de validation d'anomalie, immuabilité des signatures et transitions de validation, garde d'insertion des versions de rapport.
- Migration `0010_early_avengers` : domaines techniques, phases, risques, mesures de sécurité, ressources et revues des modes opératoires.
- Migration `0011_procedure_modes_guards` : immuabilité des nouvelles tables et protection des nouvelles colonnes des versions publiées.
- Migration `0012_lying_switch` : statuts de revue technique/QSE, `to_correct`, `suspended` et compteur `review_cycle`.
- Migration `0013_procedure_workflow_guards` : suspension, reprise et immuabilité du contenu.
- Migration `0014_procedure_suspension_guard_fix` : correction du garde de suspension.

## Organisation et identité

| Table | Rôle |
|---|---|
| `organizations` | Organisation racine, mode DEMO |
| `business_units` | Entités / agences |
| `users` | Identité, fonction, téléphone, statut |
| `sessions` | Sessions better-auth |
| `accounts` | Comptes credential better-auth (hash du mot de passe) |
| `verifications` | Vérifications temporaires better-auth |
| `roles` | 10 rôles métier, niveau hiérarchique |
| `permissions` | Permissions `resource:action` |
| `role_permissions` | Association rôle / permission |
| `memberships` | Utilisateur ↔ organisation ↔ business unit |
| `membership_roles` | Rôles portés par un membership |
| `user_site_assignments` | Sites explicitement affectés à un utilisateur |

Un utilisateur peut avoir plusieurs memberships. Le lot 0 sélectionne le premier membership actif comme organisation courante.

## Clients et patrimoine

| Table | Rôle |
|---|---|
| `customers` | Clients, rattachés à une organisation et une entité |
| `sites` | Établissements / sites, avec informations d'accès |
| `buildings` | Bâtiments d'un site |
| `zones` | Zones / locaux techniques d'un bâtiment |
| `contacts` | Contacts client, éventuellement par site |
| `equipment_categories` | Familles et catégories d'équipements |
| `equipment` | Fiche patrimoniale, référence interne, QR token, état |
| `attachments` | Métadonnées de fichiers privés (nom, type, taille, SHA-256) |
| `equipment_documents` | Lien équipement ↔ document |

Les documents sont stockés hors de `public/`, sous `var/storage/`, avec une clé aléatoire et une empreinte SHA-256. Le lot 1 implémente l'upload, le téléchargement authentifié et le rattachement à un équipement.

## Référentiel métier

| Table | Rôle |
|---|---|
| `procedures` | Procédure logique, référence, famille et domaine technique |
| `procedure_versions` | Versions successives, statut, dates, cadrage et conditions |
| `procedure_steps` | Étapes, description, critère, phase, type d'étape, point d'arrêt et exigences (mesure, photo, signature) |
| `procedure_documents` | Documents privés rattachés à une version |
| `technical_domains` | Taxonomie contrôlée des domaines techniques |
| `procedure_phases` | Phases Préparation, Sécurité, Exécution, Contrôle, Remise en service |
| `procedure_risks` | Analyse des risques et interactions |
| `procedure_safety_measures` | Consignations, neutralisations, compensations et vérifications |
| `procedure_resources` | Outillage, EPI, compétences, habilitations et documents |
| `procedure_reviews` | Revues technique et QSE, décisions et signatures |

Statuts : `draft`, `in_review` (héritage), `in_technical_review`, `in_qse_review`, `to_correct`, `validated`, `published`, `suspended`, `archived`.

Chaque version porte un `review_cycle` incrémenté lors d'une resoumission après corrections. Les revues technique et QSE sont enregistrées dans `procedure_reviews`, avec signature et décision.

Une version `published` ne peut plus être modifiée que pour être archivée. Une version `archived` est totalement immuable. Une nouvelle version doit être créée pour toute évolution. Les triggers protègent également les étapes, documents, phases, risques, mesures de sécurité et ressources rattachés à une version publiée ou archivée. Les revues sont append-only.

La génération de checklists crée un snapshot des étapes dans `checklist_items` ; les évolutions ultérieures de la procédure ne modifient pas les checklists déjà générées. Le snapshot conserve la phase, le type d'étape, le point d'arrêt et le seuil de mesure. Un point d'arrêt de procédure génère un `stop_points` bloquant lié à l'item. L'exécution renseigne `checklist_responses`, `measurements` et `checklist_response_attachments`.

## Interventions et exécution

| Table | Rôle |
|---|---|
| `work_orders` | Ordre de travail, type, statut, priorité, planification |
| `work_order_assignments` | Affectations utilisateur / rôle sur l'intervention |
| `work_order_equipment` | Équipements concernés |
| `checklists` | Instance de checklist rattachée à une version de procédure |
| `checklist_items` | Points de contrôle générés (snapshot), règle conditionnelle et statut d'applicabilité |
| `checklist_responses` | Résultat, justification, commentaire, horodatage |
| `checklist_response_attachments` | Photos et documents privés rattachés à une réponse |
| `measurement_thresholds` | Seuils configurables, avec source et validation expert |
| `measurements` | Valeur, unité, instrument, résultat, technicien, justificatif éventuel |
| `procedure_requests` | Demande tracée d'une fiche manquante pour un équipement |

Types d'intervention : préventive, corrective, dépannage, travaux, vérification périodique, mise en service.

Résultats de contrôle : `conforme`, `non_conforme`, `non_applicable`, `non_teste`.

Applicabilité d'un contrôle : `applicable`, `pending`, `skipped`. Un contrôle `skipped` conserve sa règle et son motif, et ne peut jamais être enregistré conforme automatiquement.

`NON_TESTE` n'est jamais compté comme conforme. Les résultats `NON_APPLICABLE` et `NON_TESTE` exigent une justification.

Aucun seuil réglementaire n'est fourni par défaut. Un seuil non validé ne permet pas de calculer une conformité.

La clôture est refusée côté serveur s'il manque un résultat obligatoire applicable, une mesure requise, une signature requise (la photo est optionnelle), si un point d'arrêt bloquant n'est pas levé ou si une anomalie critique reste ouverte.

## Qualité et sécurité

| Table | Rôle |
|---|---|
| `anomalies` | Anomalie, gravité, priorité, détection, échéance, preuve de résolution, validation horodatée, lien vers le contrôle d'origine |
| `anomaly_severity_rules` | Matrice indicative de gravité / priorité par famille |
| `anomaly_attachments` | Pièces jointes privées d'une anomalie |
| `corrective_actions` | Action corrective, responsable, échéance, statut |
| `corrective_action_attachments` | Pièces jointes privées d'une action corrective |
| `authorizations` | Opération sensible : neutralisation, inhibition, essai, remise en service |
| `stop_points` | Point d'arrêt bloquant et preuve de levée |

Une anomalie critique ne peut passer à `validated` ou `closed` sans `resolution_validated_by` et `resolution_evidence`. La clôture d'une intervention ne modifie pas automatiquement les anomalies.

Un point d'arrêt `released` exige `released_by`, `released_at` et `proof`.

## Validation et restitution

| Table | Rôle |
|---|---|
| `validation_rules` | Niveaux actifs, ordre, application aux interventions critiques |
| `validations` | Décision par niveau et par cycle de validation |
| `signatures` | Preuve de signature simple, hash, IP, user-agent, unicité par validation |
| `reports` | Rapport logique par intervention, numéro et version courante |
| `report_versions` | Version PDF, snapshot, SHA-256, archivage immuable |
| `notifications` | Notifications applicatives |
| `audit_logs` | Journal append-only chaîné |
| `sync_operations` | Idempotence de la synchronisation hors ligne |

Un rejet de validation renvoie l'intervention en `in_progress`. Une nouvelle soumission crée un nouveau cycle ; les décisions et signatures des cycles précédents restent tracées.

Le snapshot de rapport inclut désormais le mode opératoire appliqué : cadrage, phases, risques, mesures de sécurité et points d'arrêt. Les notifications applicatives couvrent les demandes de revue technique/QSE, les corrections, la publication, la suspension, la reprise et l'archivage.

Une version de rapport archivée est immuable : le trigger PostgreSQL refuse toute modification ou suppression.

La signature prévue est une **signature électronique simple**, non qualifiée. Elle ne doit pas être présentée comme une signature légale qualifiée.

## Index et contraintes notables

- Unicité : `organizations.slug`, `users.email`, `(organization_id, code)` pour clients/sites, `(organization_id, reference)` pour interventions/procédures/anomalies.
- Index : statut et date des interventions, site, business unit, responsable, échéances des actions correctives, sévérité des anomalies.
- `sync_operations` : unique `(user_id, client_operation_id)`.
- `checklist_responses` : unique par point de contrôle.
- `validations` : unique `(work_order_id, level, validation_cycle)`.
- `signatures` : unique par validation.
- `reports` : unique par version de rapport et par `(organization_id, work_order_id)`.
- `report_versions` : unique `(report_id, version_number)`, immuable si archivée.
- `signatures` : immuables après insertion.
- `validations` : transition unique `pending` → `approved`/`rejected`, puis immuable.
- `anomalies.resolution_validated_at` : horodatage de la validation de résolution.

## Migration et seed

Toute évolution du schéma doit passer par `npm run db:generate`, puis une migration relue et testée. Les migrations sont rejouées depuis zéro sur la base TEST avant chaque campagne d'intégration.

Le seed DEMO est déterministe et fictif. Il refuse `APP_ENV=production`. Il crée une organisation `demo-protect`, deux business units, trois clients, quatre sites et les données de démonstration décrites dans le README. Il crée également le fichier texte fictif associé au document du local sprinkler.

## Évolutions prévues

- Tables de liaison pour photos d'anomalies et pièces jointes de réponses.
- Historique d'états des interventions (`work_order_events`) pour une timeline détaillée.
- Modèle de stockage objet et politique de rétention.
- Jetons QR signés avec expiration.
- Journal de synchronisation côté client et résolution de conflits.
