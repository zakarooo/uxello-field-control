# Préparation production — UXELLO FIELD CONTROL

Date : 11 décembre 2026  
Branche : `feat/ecc-pilot`  
Statut : **code, stockage objet et base PostgreSQL validés, déploiement public non exécuté**.

> Ce document décrit les conditions à remplir avant une mise en production.
> Aucun push, merge ou déploiement public n'a été effectué par un agent. La migration réelle vers le bucket Neon a été exécutée avec vérification SHA-256 et conservation des originaux.

## 1. Ce qui est prêt

| Élément | État | Preuve |
|---|---|---|
| Isolation documentaire | Prêt | `src/server/services/documents.ts`, tests d'intégration |
| Abstraction de stockage `local`/`s3` | **Validé** | Tests unitaires + E2E contre le bucket Neon réel |
| Validation stricte de l'environnement | Prêt | `src/lib/env.ts`, `tests/unit/env.test.ts` |
| Refus du stockage local sur Vercel | Prêt | `src/server/storage/index.ts`, test dédié |
| En-têtes de sécurité HTTP | Prêt | `next.config.ts`, `tests/unit/next-config.test.ts` |
| Sonde de santé | Prêt | `GET /api/health` |
| Migration local → objet | **Exécutée** | 4 objets copiés et vérifiés |
| Rollback documenté | Prêt | section 7 |
| Bucket Neon | **Créé** | `uxello-documents`, privé |
| Migration réelle des fichiers | **Exécutée** | 4/4, SHA-256 vérifié |
| Base PostgreSQL Neon | **Migrée et testée** | 50 tables, 8 triggers, E2E 22/22 |
| Tests de concurrence métier | **Non couverts** | voir section 8 |
| Sauvegarde / restauration testée | **Non couverte** | voir section 8 |

## 2. Neon Object Storage — état réel

- Projet : `uxello-field-control` (`misty-shape-56873146`).
- Branche : `br-ancient-haze-bgljb2wn`.
- Région : `aws-eu-central-1`.
- Bucket : `uxello-documents`, accès privé.
- Variables injectées : `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `NEON_BRANCH`.
- Configuration reproductible possible via `neon.ts` :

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

Neon injecte les variables `AWS_*`.
Le nom du bucket reste à fournir via `S3_BUCKET` ou `NEON_BUCKET`.

## 2 bis. Neon PostgreSQL — état réel

- Projet : `uxello-field-control`.
- Branche : `production` (`br-ancient-haze-bgljb2wn`), base `neondb`.
- Version : PostgreSQL **18.7**.
- Migrations Drizzle : **50 tables**, **8 triggers**.
- Données : **DEMO fictives** (14 interventions, 6 anomalies).
- Variables : `DATABASE_URL` et `DATABASE_URL_UNPOOLED` dans `.env.neon.local` (ignoré par Git).
- Next.js charge automatiquement `.env.production.local` en mode production : ce nom ne doit pas contenir les secrets Neon locaux. Les scripts utilisent explicitement `.env.neon.local`.
- Les migrations `0010` à `0014` des modes opératoires ne sont **pas** appliquées à la branche Neon de production.

Commandes de migration, de contrôle et de seed :

```powershell
npm run db:check:neon
npm run db:migrate:neon
npm run db:check:neon
npm run db:seed:neon
```

Validation complète contre Neon Postgres + Neon Object Storage :

```powershell
npm run test:e2e:neon
```

Résultat validé sur la branche Neon `preproduction` : **25 tests réussis**. La branche `production` reste non migrée.

Procédure détaillée : `docs/NEON_MIGRATION_INC3.md`.

### Retour arrière base

- Neon conserve l'historique de branche ; une restauration peut être demandée depuis la console Neon.
- La branche était vide avant la migration ; elle peut être réinitialisée sans perte de données réelles.
- Les données actuelles sont fictives et ne doivent pas être conservées lors du passage à des données client.

### Avertissement SSL

`pg` 8.23 signale que `sslmode=require` sera traité différemment dans `pg` v9. Le comportement actuel est vérifié. Lors du passage à `pg` v9, utiliser `sslmode=verify-full` ou `uselibpqcompat=true&sslmode=require`.

## 3. Variables d'environnement de production

| Variable | Obligatoire | Rôle |
|---|---|---|
| `DATABASE_URL` | Oui | PostgreSQL de production |
| `BETTER_AUTH_SECRET` | Oui | Secret ≥ 32 caractères |
| `BETTER_AUTH_URL` | Oui | URL publique HTTPS |
| `STORAGE_DRIVER` | Oui | `s3` en production Vercel |
| `S3_BUCKET` ou `NEON_BUCKET` | Oui | Bucket privé |
| `S3_ACCESS_KEY_ID` ou `AWS_ACCESS_KEY_ID` | Oui | Identifiant S3 |
| `S3_SECRET_ACCESS_KEY` ou `AWS_SECRET_ACCESS_KEY` | Oui | Secret S3 |
| `S3_ENDPOINT` ou `AWS_ENDPOINT_URL_S3` | Recommandé | Endpoint de la branche Neon |
| `S3_REGION` ou `AWS_REGION` | Recommandé | `eu-central-1` (valeur injectée) |
| `S3_FORCE_PATH_STYLE` | Optionnel | Forcé à `true` avec un endpoint personnalisé |
| `VERCEL` | Fourni par Vercel | Bloque le stockage local |

Ne jamais committer de secret. Les clés exposées doivent être révoquées et remplacées.

## 3 bis. Checklist Vercel

À exécuter par une personne autorisée :

1. Importer le dépôt dans Vercel, framework **Next.js**, Node **22.x**.
2. Install command : `npm ci`.
3. Build command : `npm run build` (ne pas utiliser `npm run verify` : les E2E nécessitent Chromium et une base accessible).
4. Renseigner les variables suivantes dans Vercel :

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | URL **pooled** Neon de la branche `production` |
| `BETTER_AUTH_SECRET` | Secret ≥ 32 caractères, différent du local |
| `BETTER_AUTH_URL` | URL publique finale, en HTTPS |
| `STORAGE_DRIVER` | `s3` |
| `S3_BUCKET` | `uxello-documents` |
| `AWS_ACCESS_KEY_ID` | Valeur injectée par Neon |
| `AWS_SECRET_ACCESS_KEY` | Valeur injectée par Neon |
| `AWS_ENDPOINT_URL_S3` | Valeur injectée par Neon |
| `AWS_REGION` | `eu-central-1` |
| `S3_FORCE_PATH_STYLE` | `true` (ou laisser l'auto-détection) |

5. Déployer une préproduction.
6. Vérifier `GET /api/health` : `200`, `database: ok`, `storage: s3`.
7. Si le domaine change, mettre à jour `BETTER_AUTH_URL` puis redéployer.
8. Exécuter les tests de fumée de la section 6.

Ne jamais mettre `DATABASE_URL_UNPOOLED` dans le runtime Vercel : elle est réservée aux migrations.

## 4. Séquence de mise en production

À exécuter par une personne autorisée, jamais par un agent :

1. ✅ Créer le bucket Neon privé.
2. ✅ Appliquer les migrations et le seed DEMO sur la base Neon :

```powershell
npm run db:migrate:neon
npm run db:seed:neon
```

3. ✅ Renseigner les variables dans l'environnement local, sans les coller dans un chat.
4. ✅ Vérifier les fichiers locaux :

```powershell
npm run storage:verify
```

5. ✅ Copier sans supprimer les originaux :

```powershell
npm run storage:migrate
```

6. ✅ Vérifier le bucket :

```powershell
npm run storage:check
```

7. ⏳ Renseigner les mêmes variables dans Vercel (`STORAGE_DRIVER=s3`, `S3_BUCKET=uxello-documents`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`).
8. ⏳ Déployer une préproduction.
9. ⏳ Exécuter les tests de fumée de la section 6.
10. ✅ Conserver les fichiers locaux jusqu'à validation complète.

## 5. Migration et garanties

`scripts/migrate-storage.ts` :

- inventorie `attachments` et `report_versions` ;
- vérifie taille et SHA-256 locaux ;
- copie avec la **même clé de stockage** ;
- vérifie taille et empreinte distantes ;
- ne supprime jamais les fichiers locaux.

Modes :

| Commande | Mode | Écriture |
|---|---|---|
| `npm run storage:verify` | dry-run local | Aucune |
| `npm run storage:check` | vérification distante | Aucune |
| `npm run storage:migrate` | copie vers le bucket | Oui, jamais de suppression |

## 6. Tests de fumée après déploiement

- `GET /api/health` retourne `200` avec `database: ok` et `storage: s3`.
- Connexion administrateur et technicien.
- Téléversement d'un document, téléchargement authentifié, empreinte SHA-256.
- Génération et téléchargement d'un rapport PDF.
- Création, résolution et validation QSE d'une anomalie critique.
- Refus d'accès à un document hors périmètre.
- Vérification des en-têtes de sécurité sur une réponse HTML et sur un téléchargement.

## 7. Retour arrière

| Situation | Action | Effet |
|---|---|---|
| Incident applicatif | Redéployer la version précédente | Le bucket et les objets restent intacts |
| Incident de stockage | Conserver `s3`, corriger l'endpoint ou les droits | Pas de perte de fichiers |
| Auto-hébergement | Repasser `STORAGE_DRIVER=local` | Possible car le disque est persistant |
| Vercel | `local` est **refusé** | Le disque Vercel n'est pas persistant |

Les fichiers locaux ne sont jamais supprimés par la migration. Aucune opération de migration n'est irréversible.

## 8. Blocages avant GO production

- ✅ Bucket Neon créé et testé.
- ✅ Migration réelle exécutée et vérifiée.
- ✅ Base Neon PostgreSQL 18.7 migrée, seed DEMO chargé, E2E 22/22.
- ⏳ Variables de production à renseigner dans Vercel.
- ⏳ Tests de fumée post-déploiement à exécuter.
- ⏳ Purge des données DEMO et du bucket avant données réelles.
- ❌ Tests de concurrence des actions anomalies non écrits.
- ❌ Sauvegarde et restauration de la base non testées.
- ❌ Signature simple, non qualifiée au sens eIDAS.
- ❌ Aucun antivirus sur les fichiers téléversés.
- ❌ Absence de MFA/SSO.
- Budget plafonné à **20 $US/mois** ; tout dépassement exige une nouvelle autorisation.
- `npm audit --omit=dev` signale 4 vulnérabilités modérées transitives (`better-auth` → `drizzle-kit` → `esbuild`), outillage de développement non exposé par le runtime Next ; à suivre lors des mises à jour.

## 9. Décision

**GO** pour le code, le stockage objet Neon, la base PostgreSQL Neon, la migration et la préproduction.  
**NO GO** pour le déploiement public tant que les variables Vercel, les tests de fumée, la sauvegarde/restauration et les tests de concurrence ne sont pas validés.
