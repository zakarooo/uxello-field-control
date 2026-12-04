# Rapport de tests — Lots 0 à 4

Date des vérifications : **4 décembre 2026**
Environnement : Windows, Node.js 22.19.0, PostgreSQL 15.18 (cluster isolé, port 55432), Chromium 159.

## Synthèse

| Vérification | Commande | Résultat | Statut |
|---|---|---|---|
| TypeScript strict | `npm run typecheck` | Aucune erreur | **CONFIRMÉ** |
| Lint | `npm run lint` | Aucune erreur ni avertissement | **CONFIRMÉ** |
| Tests unitaires | `npm run test:unit` | 4 fichiers, 24 tests réussis | **CONFIRMÉ** |
| Tests d'intégration | `npm run test:integration` | 3 fichiers, 19 tests réussis | **CONFIRMÉ** |
| Build production | `npm run build` | Compilation réussie, 37 routes | **CONFIRMÉ** |
| Tests E2E | `npm run test:e2e` | 13 tests réussis sur Chromium | **CONFIRMÉ** |
| Chaîne complète | `npm run verify` | Typecheck + lint + tests + build + E2E réussis | **CONFIRMÉ** |

## Tests unitaires

### `tests/unit/permissions.test.ts` — 6 tests

- Unicité des codes de permission.
- Aucune permission inconnue référencée par un rôle.
- L'administrateur possède toutes les permissions.
- Le technicien possède `work_order:read_assigned` mais pas `read_all` ni `admin:manage`.
- Le responsable client possède `work_order:read_site` mais pas la gestion.
- Combinaisons `hasAnyPermission`.

### `tests/unit/filters.test.ts` — 8 tests

- Période par défaut de 90 jours.
- Période explicite et période « tout l'historique ».
- Période inconnue ignorée.
- Validation UUID des filtres client/site.
- Activité inconnue ignorée.
- Nettoyage de la recherche.
- Site invalide rejeté.
- Troncature d'une recherche trop longue.

### `tests/unit/validation.test.ts` — 5 tests

- Normalisation du code client.
- Rejet d'un code contenant des caractères interdits.
- Validation d'un site.
- Normalisation de la référence équipement et rejet d'une date invalide.
- Validation des métadonnées de document.
- Normalisation d'une procédure et de ses étapes, y compris les cases à cocher.
- Validation d'une anomalie, d'une autorisation et d'un point d'arrêt.

### `tests/unit/measurements.test.ts` — 3 tests

- Résultat indéterminé sans seuil validé.
- Résultat dans ou hors plage avec un seuil validé.
- Résultat indéterminé si le seuil est invalide.

## Tests d'intégration — 19 tests

Base TEST réinitialisée (schémas `public` et `drizzle` supprimés), migrations rejouées depuis zéro.

### Périmètre des données

1. Un acteur `read_bu` ne voit que les sites de son entité.
2. Un technicien voit les sites de ses interventions affectées.
3. Un acteur `read_all` voit toutes les interventions.
4. Un responsable client est limité à ses sites affectés.
5. Une intervention non affectée au technicien est inaccessible en accès direct (`getWorkOrderDetail` → `null`).

### Contraintes et garde-fous

6. `NON_TESTE` sans justification est rejeté par `checklist_responses_justification_check`.
7. Une anomalie critique `validated` sans validateur et preuve est rejetée.
8. Une version de procédure publiée est immuable ; l'archivage est autorisé ; une version archivée est immuable.
9. `UPDATE` et `DELETE` sur `audit_logs` sont bloqués par le trigger append-only.
10. Un point d'arrêt `released` sans preuve est rejeté.
11. Un doublon de synchronisation `(user_id, client_operation_id)` est rejeté.
12. Les migrations sont enregistrées et le rôle applicatif ne peut pas modifier l'audit (`permission denied`).

### Stockage privé (`tests/integration/storage.test.ts`) — 4 tests

13. Stockage et relecture d'un PDF valide avec empreinte SHA-256.
14. Rejet d'un type MIME non autorisé.
15. Rejet d'un contenu ne correspondant pas au type déclaré.
16. Rejet d'un fichier supérieur à 10 Mo.

### Référentiel et checklists (`tests/integration/procedures.test.ts`) — 3 tests

17. Génération d'une checklist depuis une procédure publiée, puis nouvelle génération sans doublon (`created = 0`, `skipped = 1`).
18. Impossibilité de modifier, supprimer ou ajouter une étape d'une version publiée.
19. Refus de génération lorsqu'aucune version publiée applicable n'existe.

## Tests E2E — 13 tests

1. **Administrateur** : connexion, dashboard, données de démonstration, administration, audit.
2. **Technicien** : seules les interventions affectées sont visibles ; les interventions non affectées du même site ne le sont pas ; `/admin` renvoie 403.
3. **Responsable client** : seul son site est visible dans Clients & sites.
4. **Visiteur non connecté** : `/dashboard` redirige vers `/login`.
5. **Mot de passe invalide** : message d'erreur affiché, aucune session ouverte.
6. **Patrimoine administrateur** : fiche client, site, équipement, QR code, document privé et redirection `/e/[token]`.
7. **Patrimoine technicien** : consultation autorisée, boutons de modification et upload absents, `/clients/new` renvoie 403.
8. **Référentiel administrateur** : procédure publiée, version, étapes et génération de checklist.
9. **Référentiel technicien** : lecture des procédures, absence des actions de gestion, `/procedures/categories` renvoie 403.
10. **Exécution technicien** : saisie d'un contrôle conforme et d'une mesure sur une intervention affectée.
11. **Hors périmètre** : une intervention non affectée renvoie 404 à l'exécution.
12. **Qualité administrateur** : anomalie critique, autorisations et points d'arrêt consultables.
13. **Qualité technicien** : le registre des autorisations renvoie 403.

## Vérifications manuelles

| Vérification | Preuve |
|---|---|
| Rôle applicatif sans droit d'écriture sur l'audit | `permission denied for table audit_logs` |
| Rendu desktop | Capture 1440 px du dashboard, des interventions et de la fiche intervention |
| Rendu mobile | Capture 390 px du dashboard technicien |
| Scoping technicien après correction | 4 interventions affectées, aucune intervention non affectée |
| Navigation filtrée par permissions | Entrées Administration absentes pour le technicien, page 403 en accès direct |

Les captures sont générées localement dans `var/screenshots/`, dossier ignoré par Git.

## Sécurité des dépendances

`npm audit --omit=dev` signale **4 vulnérabilités modérées** dans l'outillage de développement :

- `esbuild <= 0.24.2` via `@esbuild-kit/esm-loader` et `drizzle-kit`.
- Le correctif automatique proposé rétrograde `drizzle-kit` vers une version incompatible.
- Ces paquets ne sont pas utilisés par le runtime de production.
- À suivre lors de la mise à jour de `drizzle-kit`.

## Non vérifié / hors périmètre du lot 0

- Accessibilité automatisée avec axe (non intégrée).
- Navigateurs Firefox et WebKit (seul Chromium est testé).
- Tests de charge et de performance.
- Tests de sauvegarde/restauration.
- Modules non développés : checklists, PDF, PWA, hors ligne, uploads.

## Conclusion

Le périmètre des lots 0 à 4 est **réellement exécuté et vérifié** : application démarrable, base migrée depuis zéro, authentification, RBAC, périmètre serveur, dashboard, navigation, fiches en lecture seule, CRUD du patrimoine, QR codes, documents privés, historique équipement, procédures versionnées, familles d'équipements, génération de checklists, exécution terrain, mesures et photos, anomalies, actions correctives, autorisations, points d'arrêt, audit append-only, tests unitaires, d'intégration et E2E.

Cela ne signifie pas que l'application complète est terminée. Les lots 1 à 6 restent à développer.
