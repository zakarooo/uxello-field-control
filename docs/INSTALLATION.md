# Installation

## Prérequis

- Node.js **≥ 22.12** (testé avec 22.19.0)
- npm 10+
- Binaires PostgreSQL 15 (`initdb`, `pg_ctl`, `psql`, `createdb`)
- Chromium Playwright pour les tests E2E (`npx playwright install chromium`)

Le projet n'utilise ni Docker ni dépendance native compilée. Le disque et la RAM restent les principaux facteurs limitants sur un poste modeste.

## 1. Installer les dépendances

```powershell
npm install
```

## 2. Créer le cluster PostgreSQL isolé

```powershell
npm run db:bootstrap
```

Le script :

- initialise un cluster dédié dans `.pgdata/` (ignoré par Git) ;
- l'écoute sur `localhost:55432`, sans toucher au service PostgreSQL existant sur 5432 ;
- crée `uxello_migrator` (DDL et seeds) et `uxello_app` (runtime) ;
- crée `uxello_field_dev`, `uxello_field_test` et `uxello_field_demo` ;
- écrit les identifiants dans `.env.local` ;
- conserve le mot de passe administrateur du cluster dans `.pgdata/admin.pw`.

Aucun secret n'est affiché ni commité. `.env.local` et `.pgdata/` sont ignorés par Git.

### Si un cluster existe déjà

`npm run db:bootstrap` réutilise les secrets présents dans `.env.local` et complète les rôles ou bases manquants.

### Redémarrer plus tard

```powershell
npm run db:start
npm run db:stop
```

## 3. Appliquer les migrations et les données de démonstration

```powershell
npm run db:migrate
npm run db:seed
```

Le seed réinitialise l'organisation de démonstration `demo-protect` et crée :

- 3 clients fictifs, 4 sites, 5 bâtiments, 5 zones ;
- 14 équipements couvrant SSI, sprinkler, désenfumage, portes coupe-feu, RIA, BAES, gaz ;
- 3 procédures fictives avec étapes ;
- 14 interventions, 6 anomalies, 4 actions correctives ;
- des autorisations, points d'arrêt, validations et signatures simples ;
- 10 utilisateurs correspondant aux 10 rôles.

> Le seed refuse de s'exécuter si `APP_ENV=production`. Il tronque le journal d'audit de la base ciblée pour permettre une remise à zéro DEMO. Cette opération est réservée au rôle de migration et ne doit jamais être exposée à l'interface.

## 4. Démarrer l'application

```powershell
npm run dev
```

Ouvrir <http://localhost:3000>.

Mot de passe commun des comptes de démonstration : `Demo!2026`.

## Variables d'environnement

Voir `.env.example`.

| Variable | Usage |
|---|---|
| `APP_ENV` | `dev`, `test` ou `demo` |
| `BETTER_AUTH_URL` | URL de base de l'application |
| `BETTER_AUTH_SECRET` | Secret de signature des sessions, ≥ 32 caractères |
| `DATABASE_URL` | Connexion du rôle applicatif `uxello_app` |
| `MIGRATION_DATABASE_URL` | Connexion du rôle de migration |
| `TEST_DATABASE_URL` | Base de test (migrateur) |
| `TEST_APP_DATABASE_URL` | Base de test (rôle applicatif, utilisé pour vérifier les privilèges) |
| `DEMO_DATABASE_URL` | Base de démonstration (migrateur) |
| `DB_PORT` | Port du cluster isolé (55432 par défaut) |

Ne jamais commiter `.env.local`. Ne jamais réutiliser les secrets de démonstration hors prototype.

## Environnements DEV / TEST / DEMO

- **DEV** : `uxello_field_dev`, données de démonstration, serveur de développement.
- **TEST** : `uxello_field_test`, réinitialisée et migrée avant chaque campagne d'intégration.
- **DEMO** : `uxello_field_demo`, destinée aux présentations, avec les mêmes données fictives et `APP_ENV=demo`.

Pour basculer l'application sur la base DEMO, remplacer dans `.env.local` :

```env
APP_ENV=demo
DATABASE_URL=postgresql://uxello_app:...@localhost:55432/uxello_field_demo
MIGRATION_DATABASE_URL=postgresql://uxello_migrator:...@localhost:55432/uxello_field_demo
```

Puis exécuter `npm run db:migrate` et `npm run db:seed`.

## Vérifications

```powershell
npm run typecheck
npm run lint
npm run test:unit
npm run test:integration
npm run build
npx playwright install chromium   # une seule fois
npm run test:e2e
npm run verify                    # chaîne complète
```

`npm run test:integration` réinitialise la base TEST et rejoue toutes les migrations depuis zéro. C'est le test de reproductibilité des migrations.

## Dépannage

- **Port 55432 occupé** : arrêter l'instance avec `npm run db:stop`, ou modifier `Port` dans les scripts et `DB_PORT` / URLs dans `.env.local`.
- **`initdb` refuse le dossier** : `.pgdata` doit être vide ou déjà initialisé. Ne pas y placer d'autres fichiers avant `initdb`.
- **Connexion refusée** : vérifier `npm run db:start` et le fichier `.pgdata/server.log`.
- **Migrations non rejouées en TEST** : le script de test supprime les schémas `public` **et** `drizzle`, sinon l'historique Drizzle empêche la recréation.
- **Playwright demande un navigateur** : exécuter `npx playwright install chromium`.
- **Audit non modifiable** : c'est volontaire. Le seed DEMO utilise `TRUNCATE` via le rôle migrateur pour la remise à zéro.
