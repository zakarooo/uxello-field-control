# Rapport P0 — UXELLO FIELD CONTROL

Date : 11 décembre 2026  
Branche : `feat/ecc-pilot`  
Commit de référence initial : `95532c7`  
Périmètre : isolation documentaire, stockage compatible Vercel, tests des actions anomalies.

## 1. État initial

### Documents

- Les fichiers étaient stockés dans `var/storage` via `src/server/storage/local.ts`.
- La route `/api/documents/[attachmentId]` vérifiait l'organisation et le périmètre **site**, mais pas les permissions métier propres à chaque type de document.
- Les liens document ↔ équipement, contrôle, anomalie, action corrective, mesure et procédure étaient résolus dans la route, sans helper testable.
- Les rapports PDF utilisaient le périmètre site via `getReportDownload`.

### Stockage

- Dépendance directe au système de fichiers local.
- Aucun adaptateur objet, aucune variable `STORAGE_DRIVER`.
- Plusieurs actions importaient directement `@/server/storage/local`.
- Aucune stratégie de migration vers un bucket.

### Anomalies

- Actions `create`, `resolve`, `validate`, `close` présentes.
- Transactions et audit renforcés en Phase 5.
- Aucun test E2E du cycle complet.
- Aucun test négatif de rôle sur ce parcours.

## 2. Vulnérabilités et défauts constatés

| # | Défaut | Gravité |
|---|---|---|
| P0-1 | Un document équipement pouvait être téléchargé sans permission `equipment:read` si le site était dans le périmètre. | Élevée |
| P0-2 | Les pièces jointes de contrôle/mesure étaient accessibles avec le seul périmètre site, sans contrôle d'affectation à l'intervention. | Élevée |
| P0-3 | Les pièces jointes d'anomalie/action corrective ne vérifiaient pas `anomaly:read`. | Élevée |
| P0-4 | Les rapports PDF étaient filtrés par site, pas par périmètre d'intervention. | Moyenne |
| P0-5 | La logique d'autorisation documentaire était non testable et dupliquée dans la route. | Moyenne |
| P0-6 | Le stockage local n'est pas persistant sur Vercel. | Critique |
| P0-7 | Aucun test E2E des actions create/resolve/validate/close d'anomalie. | Élevée |
| P0-8 | Le seed échouait après ajout des triggers d'immuabilité des signatures. | Élevée |

## 3. Modifications réalisées

### Isolation documentaire

- Nouveau service `src/server/services/documents.ts` :
  - résolution du lien document ;
  - vérification de l'organisation ;
  - vérification de la permission métier ;
  - vérification du périmètre site ou intervention ;
  - refus uniforme en 404.
- Route `/api/documents/[attachmentId]` réduite à : authentification → autorisation → lecture → audit → réponse.
- `canAccessWorkOrder` ajouté dans `src/server/auth/scope.ts` pour appliquer le périmètre intervention.
- `getReportDownload` filtre désormais par périmètre intervention, plus par site.

Règles appliquées :

| Type de document | Permission minimale | Périmètre |
|---|---|---|
| Document équipement | `equipment:read` | site |
| Pièce jointe de contrôle | `work_order:execute` / `manage` / `validation:perform` / `anomaly:read` | intervention affectée |
| Pièce jointe de mesure | idem contrôle | intervention affectée |
| Pièce jointe d'anomalie | `anomaly:read` | intervention ou site |
| Pièce jointe d'action corrective | `anomaly:read` | intervention ou site |
| Document de procédure | `procedure:read` | organisation |

### Stockage compatible Vercel

- Nouvelle abstraction :
  - `src/server/storage/index.ts` : sélection `local` ou `s3`.
  - `src/server/storage/local.ts` : développement/test.
  - `src/server/storage/s3.ts` : S3-compatible privé (`PutObject`, `GetObject`, `DeleteObject`).
  - `src/server/storage/core.ts` : types, clés, validation MIME/magic bytes, SHA-256.
- Tous les imports métier utilisent désormais `@/server/storage`.
- `STORAGE_DRIVER=local` reste la valeur par défaut.
- `STORAGE_DRIVER=s3` nécessite `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
- Aucun bucket externe n'a été activé ni facturé.

### Tests anomalies

- Nouveau test E2E `tests/e2e/zz-anomaly-actions.spec.ts` :
  - création d'une anomalie critique par admin ;
  - vérification qu'un technicien ne peut ni résoudre, ni valider, ni clôturer ;
  - résolution avec preuve ;
  - validation par QSE ;
  - clôture par admin ;
  - conservation de la validation humaine.

### Seed

- Nettoyage privilégié des signatures avant suppression des utilisateurs, avec trigger temporairement désactivé.
- Le seed DEMO fonctionne à nouveau.

## 4. Fichiers modifiés

- `src/server/services/documents.ts` (nouveau)
- `src/server/storage/index.ts` (nouveau)
- `src/server/storage/s3.ts` (nouveau)
- `src/server/storage/core.ts` (nouveau)
- `src/server/storage/local.ts`
- `src/server/auth/scope.ts`
- `src/server/services/reports.ts`
- `src/app/api/documents/[attachmentId]/route.ts`
- `src/app/api/reports/[versionId]/route.ts`
- `src/server/actions/catalog.ts`
- `src/server/actions/execution.ts`
- `src/server/actions/procedures.ts`
- `src/server/actions/quality.ts`
- `src/lib/env.ts`
- `next.config.ts`
- `src/app/api/health/route.ts` (nouveau)
- `playwright.config.ts`
- `scripts/seed.ts`
- `scripts/migrate-storage.ts` (nouveau)
- `.env.example`
- `package.json` / `package-lock.json` (AWS SDK S3)
- tests : `document-access.test.ts`, `storage-driver.test.ts`, `storage-s3.test.ts`, `env.test.ts`, `next-config.test.ts`, `storage.test.ts`, `health.spec.ts`, `zz-anomaly-actions.spec.ts`

## 5. Tests exécutés et résultats

| Commande | Résultat |
|---|---|
| `npm run test:unit` | 11 fichiers, **65 tests réussis** |
| `npm run test:integration` | 7 fichiers, **42 tests réussis** |
| `npm run test:e2e` | **22 tests réussis** |
| `npm run test:e2e:neon` | **22 tests réussis** (Neon Postgres + S3) |
| `npm run build` | Compilation réussie |
| `npm run verify` | **Chaîne complète réussie** |
| `npm run db:seed` | Réussi |

Tests d'isolation :

- organisation différente → 404 ;
- site différent → 404 ;
- permission équipement absente → 404 ;
- pièce jointe de contrôle pour utilisateur non affecté → 404 ;
- permission d'exécution absente → 404.

### Validation réelle Neon Object Storage — 11 décembre 2026

- Projet : `uxello-field-control` (`misty-shape-56873146`), branche `br-ancient-haze-bgljb2wn`, région `aws-eu-central-1`.
- Bucket privé : `uxello-documents`.
- Variables Object Storage injectées par `neon env pull -s object-storage`.
- Migration réelle : **4 objets copiés, 0 échec**, clés identiques, originaux locaux conservés.
- Vérification distante `storage:check` : **4 objets, 0 échec**.
- Aller-retour réel `storeBuffer` → `readDocument` → `HeadObject` → `deleteDocument` : **OK**, empreinte SHA-256 cohérente.
- Suite E2E complète avec `STORAGE_DRIVER=s3` : **22 tests réussis**.

### Validation réelle Neon PostgreSQL — 11 décembre 2026

- Projet : `uxello-field-control`, branche `production` (`br-ancient-haze-bgljb2wn`), PostgreSQL **18.7**.
- Base : `neondb`, région `aws-eu-central-1`.
- Migrations Drizzle : **50 tables**, **8 triggers** d'immuabilité et de transition.
- Seed DEMO : **14 interventions, 6 anomalies**, comptes fictifs.
- Scripts dédiés : `npm run db:migrate:neon`, `npm run db:seed:neon`.
- Suite E2E complète `npm run test:e2e:neon` (Neon Postgres + Neon S3) : **22 tests réussis**.
- Avertissement `pg` sur `sslmode=require` : non bloquant, à traiter lors du passage à `pg` v9.

## 6. Risques résiduels

- Les anciens fichiers locaux n'ont pas été supprimés, ce qui constitue une sauvegarde de retour arrière.
- Les tests d'actions anomalies sont E2E ; ils ne couvrent pas l'échec de transaction ou la concurrence.
- La base Neon de production contient les données **DEMO fictives** ; elle devra être purgée avant toute donnée réelle.
- PostgreSQL 18.7 est validé par les tests, alors que le développement local utilise PostgreSQL 15 ; les migrations restent compatibles.
- Le déclenchement d'une erreur d'audit après mutation reste possible pour certaines actions non critiques.
- Les URLs signées ne sont pas utilisées : le téléchargement reste proxifié et authentifié par l'application.
- La sauvegarde et la restauration de la base ne sont pas testées.
- Le bucket contient des artefacts DEMO/E2E supplémentaires ; ils devront être purgés avant une production réelle.

## 7. Compatibilité Vercel

| Élément | État |
|---|---|
| Abstraction de stockage | **Prête** |
| Driver local | Développement/test ; refusé si `VERCEL=1` |
| Driver S3-compatible | **Testé contre le bucket Neon réel** (4 objets + aller-retour) |
| Validation d'environnement | **Prête** : `s3` exige bucket et identifiants |
| En-têtes de sécurité | **Prêts** : nosniff, frame, referrer, permissions, HSTS |
| Sonde de santé | **Prête** : `GET /api/health` |
| Génération PDF | Compatible objet via `storeBuffer` |
| Téléchargement | Route serveur authentifiée, pas d'URL publique |
| Variables | Documentées dans `.env.example` |

**Conclusion Vercel :** l'application n'est plus structurellement liée au disque local, mais le stockage externe doit être configuré et testé avant un déploiement réel.

### Comparaison R2 / Neon Object Storage

| Critère | Cloudflare R2 | Neon Object Storage |
|---|---|---|
| Compatibilité S3 | Oui | **Vérifiée** |
| Bucket privé | Oui | **Vérifié** |
| Egress | Avantage R2 | Selon offre |
| Intégration Neon/Postgres | Non | Avantage si disponible |
| Maturité | Élevée | Plus récente |
| Coût | À confirmer selon région/usage | À confirmer selon offre |
| Recommandation | Option par défaut historique | **Choix retenu : Neon Object Storage** |
| Budget | — | **20 $US/mois maximum** |

**Décision propriétaire :** Neon Object Storage, budget maximal 20 $US/mois, migration autorisée. Bucket privé créé le 11 décembre 2026.

### Prérequis Neon Object Storage

Le bucket a été créé avec succès sur le projet existant `uxello-field-control` (`misty-shape-56873146`), branche `br-ancient-haze-bgljb2wn`, région **`aws-eu-central-1`**. La disponibilité a donc été vérifiée sur cette région à cette date.

Déclaration reproductible possible dans `neon.ts` :

```typescript
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  preview: {
    buckets: {
      "uxello-documents": {},
    },
  },
});
```

Commandes utilisées :

```bash
neon buckets create uxello-documents --access-level private
neon env pull -s object-storage --file .env.local
```

Neon injecte `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3` et `AWS_REGION`. Le nom du bucket reste à fournir via `S3_BUCKET` (ou `NEON_BUCKET`). `forcePathStyle` est activé automatiquement pour un endpoint personnalisé.

## 8. Migration et retour arrière

### Migration préparée

Script : `scripts/migrate-storage.ts`

```powershell
npm run storage:verify    # dry-run local, aucune écriture
npm run storage:check     # vérifie le bucket déjà rempli, aucune écriture
npm run storage:migrate   # copie vers S3, conserve les fichiers locaux
```

Le script :

1. inventorie `attachments` et `report_versions` ;
2. lit les fichiers locaux ;
3. vérifie taille et SHA-256 ;
4. en mode `--apply`, copie avec la **même clé de stockage** ;
5. vérifie la taille et l'empreinte distantes ;
6. ne supprime jamais les fichiers locaux.

Résultat du dernier dry-run sur DEMO : **4 objets vérifiés, 0 échec** (dont artefacts E2E).

### Migration réelle exécutée

**11 décembre 2026** — bucket Neon `uxello-documents` :

1. Bucket privé créé sur la branche `br-ancient-haze-bgljb2wn`.
2. Variables Object Storage injectées par `neon env pull -s object-storage`.
3. `storage:verify` : 4 objets, 0 échec.
4. `storage:migrate` : **4 objets copiés, 0 échec**.
5. `storage:check` : **4 objets distants, 0 échec**.
6. Aller-retour réel upload/lecture/head/suppression : **OK**.
7. E2E complet avec `STORAGE_DRIVER=s3` : **22 tests réussis**.
8. Fichiers locaux conservés.

### Retour arrière

- Auto-hébergement : repasser `STORAGE_DRIVER=local`, les fichiers locaux n'ont pas été supprimés.
- Vercel : le stockage local est refusé ; redéployer la version précédente en conservant le bucket.
- Le bucket et ses objets restent intacts ; aucune suppression n'a été exécutée.
- Les objets de démonstration peuvent être supprimés du bucket après validation finale.

## 9. Décision GO / NO GO

### GO

- Isolation documentaire renforcée et testée.
- Permissions métier et périmètres vérifiés côté serveur.
- Abstraction de stockage en place, sans dépendance métier au fournisseur.
- Validation d'environnement stricte, en-têtes de sécurité, sonde de santé.
- Fournisseur choisi : **Neon Object Storage**, budget maximal **20 $US/mois**.
- Bucket privé créé et migration réelle exécutée : **4 objets, 0 échec**.
- PostgreSQL Neon 18.7 migré, seed DEMO chargé et E2E complet validé.
- Scripts dry-run/apply/check fournis et vérifiés.
- Runbook de production : `docs/PRODUCTION_READINESS.md`.
- Cycle de vie des anomalies couvert par un test E2E avec validation humaine.
- Seed DEMO fonctionnel après triggers.

### NO GO

- Déploiement Vercel réel sans variables de production, tests de fumée et sauvegarde validée.
- Tests de concurrence des actions anomalies non écrits.
- Suppression des fichiers locaux.
- Dépassement du budget de 20 $US/mois sans nouvelle autorisation.
- Élargissement des droits des agents ou automatisation d'une validation critique.

**Décision : GO pour le code P0, le choix Neon, la migration réelle, le stockage objet et la base PostgreSQL Neon. Le déploiement public reste conditionné aux variables Vercel, aux tests de fumée, à la sauvegarde/restauration et aux tests de concurrence.**
