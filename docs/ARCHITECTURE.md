# Architecture

## Vue d'ensemble

```text
Navigateur
  └─ React Server Components + composants clients ciblés
        │
        ▼
Next.js 16 — App Router
  ├─ Server Actions (connexion, déconnexion)
  ├─ Route Handler better-auth (/api/auth/[...all])
  ├─ Pages protégées par requireActor()
  ├─ Services métier (src/server/services)
  ├─ Politique RBAC et périmètre (src/server/auth)
  ├─ Validation Zod et erreurs contrôlées
  └─ Drizzle ORM
        │
        ▼
PostgreSQL 15
  ├─ Schéma relationnel versionné
  ├─ Contraintes CHECK métier
  ├─ Triggers d'immutabilité
  └─ Rôles SQL séparés : uxello_app / uxello_migrator
```

## Organisation du code

| Dossier | Responsabilité |
|---|---|
| `src/app` | Routes, layouts, pages, Server Actions, route handler d'authentification |
| `src/components` | Design system et composants métier |
| `src/db` | Schéma Drizzle et connexion |
| `src/lib` | Permissions, libellés, filtres, validation d'environnement, utilitaires |
| `src/server/auth` | Session, chargement de l'acteur, policies et périmètre |
| `src/server/services` | Requêtes métier et agrégations |
| `src/server/storage` | Stockage privé local des documents |
| `src/server/actions` | Server Actions de connexion et de gestion du patrimoine |
| `src/server/audit.ts` | Journal d'audit chaîné |
| `drizzle` | Migrations SQL versionnées |
| `scripts` | Bootstrap PostgreSQL, migrations, seed, préparation des tests |
| `tests` | Unitaires, intégration, E2E |

## Authentification

- `better-auth` avec email / mot de passe.
- Mots de passe hachés par `better-auth` (scrypt), jamais stockés en clair.
- Sessions en cookie `httpOnly`, `sameSite=lax`, `secure` en production.
- Plugin `nextCookies` pour la propagation des cookies depuis les Server Actions.
- Limitation de débit intégrée à better-auth.
- Route `/api/auth/[...all]` réservée aux flux d'authentification.
- Le layout applicatif appelle `requireActor()` : sans session valide, redirection vers `/login`.

## RBAC et périmètre

Le modèle combine :

1. **Rôles** : 10 rôles métier, avec un niveau hiérarchique.
2. **Permissions** : codes `resource:action` (ex. `work_order:read_bu`).
3. **Memberships** : rattachement d'un utilisateur à une organisation et éventuellement à une business unit.
4. **Affectations de sites** : périmètre explicite pour certains rôles.
5. **Affectations d'interventions** : accès du technicien à ses interventions.

### Calcul de l'acteur

`getActor()` charge la session, l'utilisateur, ses memberships actifs, ses rôles, les permissions associées et ses sites affectés. Il construit des `grants` par membership afin de conserver le périmètre de chaque rôle.

`requireActor()` est mémorisé par requête via `cache()` de React et redirige vers `/login` ou `/forbidden`.

### Portée des données

Deux périmètres distincts existent :

- **Périmètre des sites** (`getVisibleSiteIds`) : utilisé pour les clients, équipements et anomalies.
  - `work_order:read_all` ou `admin:manage` → tous les sites de l'organisation.
  - `work_order:read_bu` → sites des business units autorisées.
  - `work_order:read_site` → sites explicitement affectés.
  - `work_order:read_assigned` ou `work_order:execute` → sites des interventions affectées.
- **Périmètre des interventions** (`getWorkOrderScopeCondition`) :
  - `read_all` → toutes les interventions de l'organisation.
  - `read_bu` → interventions des business units autorisées.
  - `read_site` → interventions des sites affectés.
  - `read_assigned` / `execute` → uniquement les interventions affectées à l'utilisateur.

Cette séparation évite qu'un technicien affecté à une intervention voie toutes les interventions du même site. Le test d'intégration `WO-TEST-S2` couvre ce cas.

Les conditions sont appliquées dans les requêtes SQL, jamais uniquement dans l'interface. Une URL directe vers une intervention hors périmètre renvoie une page 404.

## Base de données

- PostgreSQL 15, UUID `gen_random_uuid()`.
- Horodatages `timestamptz`.
- Enums PostgreSQL pour les vocabularies métier.
- Clés étrangères avec `ON DELETE` explicite.
- Index sur les clés étrangères, statuts, dates, échéances.
- Colonne `version` sur les interventions pour l'optimistic locking futur.
- Tables de liaison : `membership_roles`, `user_site_assignments`, `work_order_assignments`, `work_order_equipment`.

### Invariants SQL

- `checklist_responses` : `NON_APPLICABLE` et `NON_TESTE` exigent une justification non vide.
- `anomalies` : une anomalie critique au statut `validated` ou `closed` exige un validateur, une preuve de résolution et une date.
- `stop_points` : un point d'arrêt `released` exige un auteur, une date et une preuve.
- `authorizations` : une autorisation `restored` exige une preuve et une date ; les dates de début/fin sont cohérentes.
- `measurement_thresholds` : un seuil `validated` exige un validateur, une date et une source.
- `sync_operations` : unicité `(user_id, client_operation_id)` pour l'idempotence.
- Triggers : audit append-only, versions de procédures publiées/archivées immuables.

## Journal d'audit

`writeAudit()` :

1. prend un verrou consultatif PostgreSQL par organisation ;
2. lit le dernier hash de la chaîne ;
3. calcule `sha256(prevHash + payload canonique)` ;
4. insère l'entrée avec `prev_hash` et `hash`.

Le rôle `uxello_app` ne possède que `SELECT` et `INSERT` sur `audit_logs`. Un trigger bloque également `UPDATE` et `DELETE`, y compris pour le rôle migrateur. La remise à zéro DEMO utilise `TRUNCATE`, réservé au rôle migrateur.

## Patrimoine, QR codes et documents (lot 1)

- Les clients, sites, bâtiments, zones, contacts et équipements sont créés via des Server Actions protégées par permission et périmètre.
- Les options d'entité et de client sont filtrées par business unit autorisée.
- La localisation d'un équipement (bâtiment/zone) est vérifiée côté serveur pour appartenir au site choisi.
- Chaque équipement possède un `qr_token` opaque (UUID) ; `/e/[token]` résout l'équipement après authentification et contrôle de périmètre.
- Le QR est généré côté serveur en data URL PNG et peut être téléchargé.
- Les documents sont stockés sous `var/storage/`, hors de `public/`, avec clé aléatoire et empreinte SHA-256.
- L'upload vérifie la taille, le MIME, la signature binaire et le périmètre. Le téléchargement passe par `/api/documents/[id]` avec contrôle d'accès et audit.
- L'historique équipement agrège les interventions, anomalies et documents.

## Référentiel versionné et checklists (lot 2)

- Les familles d'équipements sont gérées par les rôles `procedure:manage`.
- Une procédure contient des versions successives : `draft`, `in_review`, `validated`, `published`, `archived`.
- La création d'une nouvelle version clone les étapes de la dernière version.
- Les étapes et documents sont modifiables uniquement en brouillon ou en revue ; les triggers PostgreSQL bloquent toute mutation sur une version publiée ou archivée.
- La publication archive automatiquement les versions précédemment publiées de la même procédure.
- La génération de checklists utilise la version liée à l'intervention si elle est publiée, sinon la dernière version publiée correspondant au type d'intervention et à la famille des équipements.
- Une checklist est générée par équipement compatible, avec un snapshot des étapes (description, critère, type de contrôle, exigences mesure/photo/signature).
- La génération est idempotente : une checklist existante pour le même équipement et la même version n'est pas dupliquée.

## Exécution terrain (lot 3)

- Création d'interventions par les rôles `work_order:manage`.
- Affectation d'utilisateurs et rattachement d'équipements du site.
- Démarrage : `planned`/`assigned` → `in_progress`.
- Saisie des contrôles conditionnée au statut `in_progress` et au périmètre.
- Réponses upsertées par point de contrôle, avec justification obligatoire pour `NON_APPLICABLE` et `NON_TESTE`.
- Mesures rattachées à une réponse et à un équipement ; résultat calculé uniquement si un seuil validé existe, sinon `indeterminate`.
- Photos et documents rattachés à une réponse via `checklist_response_attachments`, avec validation de format, taille, SHA-256 et audit.
- Terminaison : `in_progress` → `pending_validation`, bloquée si un contrôle obligatoire applicable, une mesure requise ou une signature requise manque (la photo reste optionnelle), si un point d'arrêt bloquant reste ouvert ou si une anomalie critique est encore ouverte.
- La validation finale, les signatures et la clôture sont livrées au lot 5.

## Qualité et sécurité (lot 4)

- Anomalie créée depuis une intervention, un contrôle non conforme ou un équipement.
- Workflow : ouverte → prise en compte → action planifiée → en cours → résolue → validée → fermée.
- Une anomalie critique ne peut être fermée qu'après résolution, preuve et validation par un rôle habilité.
- La clôture d'une intervention ne modifie jamais les anomalies.
- Actions correctives : planifiée, en cours, réalisée, vérifiée, annulée.
- Autorisations : demande, approbation/refus, remise en service avec preuve.
- Points d'arrêt : création, levée avec preuve, blocage de la clôture d'intervention.
- Le registre `/authorizations` est filtré par périmètre de site.
- Les permissions `anomaly:*`, `authorization:*`, `validation:perform` et `work_order:manage` sont vérifiées côté serveur.

## Moteur intelligent des fiches (lot 4.5)

- Génération automatique après ajout d'équipement, affectation ou démarrage, et génération manuelle idempotente.
- Résolution explicite par version liée à l'intervention, sinon dernière version publiée par famille et type d'intervention.
- Une checklist par équipement ; les équipements sans procédure sont listés sans sélection arbitraire.
- Demande de fiche manquante tracée dans `procedure_requests`, visible sur l'intervention.
- Règles conditionnelles : résultat d'un contrôle précédent ou état de l'équipement ; états `applicable`, `pending`, `skipped`.
- Un contrôle ignoré conserve sa règle et son motif et n'est jamais conforme automatiquement.
- Commentaires proposés par résultat, rendus avec le libellé et la référence équipement, puis modifiables par le technicien.
- Anomalie préremplie depuis un contrôle non conforme ; lien direct et index unique anti-doublon.
- Matrice de gravité indicative par famille, configurable et confirmée par le technicien.
- Pièces jointes privées pour réponses, mesures, anomalies et actions correctives.
- Blocage serveur de clôture centralisé dans `getWorkOrderClosureBlockers`.

## Validation, signatures et restitution (lot 5)

- Règles de validation configurables en base : niveau, ordre, application aux interventions critiques.
- Cycle de validation créé à la soumission en validation ; un rejet renvoie l'intervention en cours et un nouveau cycle est créé à la resoumission.
- Approbation séquentielle : un niveau ne peut être décidé avant les niveaux précédents.
- Signature simple : nom, rôle, date, décision, empreinte SHA-256, IP et user-agent.
- Clôture uniquement après validation complète et absence d'anomalie critique ouverte.
- Rapport PDF généré côté serveur à partir d'un snapshot complet de l'intervention.
- Versions de rapport stockées hors du dossier public, avec SHA-256 et trigger d'immutabilité.
- Téléchargement authentifié, filtré par périmètre site et audité.
- Indicateurs de conformité distincts du taux de réalisation des interventions.

## Modes opératoires — incréments 1 et 2

- Le référentiel `procedures` est enrichi de façon additive, sans second module.
- Nouvelles tables : `technical_domains`, `procedure_phases`, `procedure_risks`, `procedure_safety_measures`, `procedure_resources`, `procedure_reviews`.
- Nouvelles colonnes de cadrage sur `procedure_versions`, de phases/types d'étape sur `procedure_steps` et de snapshot sur `checklist_items`.
- Les versions publiées, suspendues ou archivées restent immuables ; les nouvelles tables sont protégées par triggers.
- Les étapes de type point d'arrêt génèrent des `stop_points` bloquants, sans doublon.
- Le serveur bloque la saisie d'une phase aval tant que les étapes obligatoires de préparation/sécurité ne sont pas renseignées.
- Les checklists historiques sans phase restent compatibles.
- Workflow : `draft` → `in_technical_review` → `in_qse_review` → `validated` → `published` → `suspended` / `archived`, avec `to_correct` et cycle de revue.
- Séparation des responsabilités : auteur, validateur technique, validateur QSE et diffuseur distincts ; contrôles serveur et signatures.
- Les permissions `procedure:author`, `procedure:review_technical`, `procedure:review_qse`, `procedure:publish` et `procedure:suspend` sont appliquées.
- Publication conditionnée à la complétude : cadrage, cinq phases, étapes rattachées, contrôle, risques, sécurité, ressources et deux revues approuvées.
- L'éditeur permet de saisir le cadrage, les phases, risques, mesures de sécurité et ressources sur un brouillon ou une version à corriger.
- Exemple Q-Fuel seedé en brouillon, sans séquence universelle de neutralisation.
- Le snapshot de rapport et le PDF incluent désormais le cadrage, les phases, les risques, les mesures de sécurité et les points d'arrêt.
- Les transitions de revue créent des notifications applicatives pour les validateurs, l'auteur et les diffuseurs.
- La boîte de notifications est accessible depuis la barre supérieure ; chaque utilisateur ne voit que ses notifications.
- La migration Neon est préparée et vérifiable en lecture seule via `npm run db:check:neon`.
- L'écran d'exécution regroupe les contrôles par phase et affiche le cadrage, les risques, les mesures de sécurité et les points d'arrêt du mode opératoire.
- Les checklists historiques sans phase restent lisibles dans un groupe dédié, sans blocage rétroactif.

## Interface

- Tailwind CSS 4 avec tokens dans `src/app/globals.css`.
- Palette marine / bleu / blanc / gris bleuté ; rouge réservé aux alertes.
- Marque originale (monogramme et wordmark), aucun asset Uxello.
- Navigation latérale desktop, barre inférieure mobile.
- Cibles tactiles ≥ 44 px, focus visibles, libellés de formulaire, messages d'erreur `role="alert"`.
- Tableaux scrollables horizontalement sur mobile.
- Mention « Prototype indépendant – non affilié à Uxello ou VINCI Energies » persistante.

## Tests

- **Unitaires** : permissions, rôles, parsing des filtres, validation des formulaires, procédures, règles conditionnelles, commentaires proposés, workflow de validation et résumé de conformité.
- **Intégration** : PostgreSQL réel, migrations depuis zéro, contraintes, triggers, périmètre, accès direct, privilèges du rôle applicatif, stockage privé, immutabilité des étapes, génération mono/multi-équipement, familles mixtes, absence de procédure, idempotence, règles conditionnelles, blocages de clôture, demandes de fiche, anti-doublon d'anomalie, cycles de validation, PDF réel, hash et immutabilité d'archivage.
- **E2E** : connexion, dashboard, scoping technicien, scoping client, 403, redirection, échec de connexion, fiches client/site/équipement, QR, document privé, procédures publiées, génération de checklist, exécution terrain, mesure, commentaire proposé, photo, anomalie préremplie, clôture bloquée, demande de fiche, mobile 390 px, validation, signature, clôture, téléchargement PDF, rejet motivé.
- La base TEST est réinitialisée par `scripts/test-db-setup.ts` avant chaque campagne.

## Limites d'architecture du lot 0

- Pas encore de couche d'API publique versionnée : les pages sont rendues côté serveur et les mutations sensibles passent par des Server Actions avec la même politique.
- La génération PDF, la PWA et la synchronisation sont prévues dans les lots suivants.
- Le stockage local des documents doit être remplacé par un stockage objet privé avant un déploiement multi-instances.
- Le choix d'organisation active est simplifié : premier membership de l'utilisateur. Une sélection multi-organisations sera ajoutée si nécessaire.
