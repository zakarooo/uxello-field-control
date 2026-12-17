# CONFIGURATIONS AGENTS — RÉVISION 3.2

Date : 14 décembre 2026  
Statut : **audit documentaire en lecture seule — proposition non appliquée**.  
Référence : audit de la V3.1 et `docs/CONFIGURATIONS_AGENTS_V3_1.md`.  
Périmètre : session principale, agents intégrés, 9 agents UXELLO, directeur, commandes, wrapper de test, Docker, PostgreSQL, plugin Telegram.

> Aucune configuration OpenCode, aucun agent, aucun script, aucun `package.json`, aucun plugin, aucune permission, aucune base, aucune branche et aucun commit n'a été modifié. Aucun service applicatif n'a été démarré. Ce document est le seul fichier créé.

---

## 1. Synthèse des corrections

| Défaut V3.1 | Correction V3.2 |
|---|---|
| Phase A demandait des tests dont les dispositifs n'existaient qu'en D/E/F | Phases reconstruites : précontrôle sans wrapper, verrouillage, analystes, isolation, dev/testeur, directeur, final |
| Prérequis de Phase B incluaient ses propres travaux | Phase B ne prérequiert que la Phase A, les sauvegardes et l'autorisation humaine |
| `task` global autorisait sept agents | `task` global = `{"*":"deny"}` uniquement ; les sept autorisations sont **dans le directeur** |
| Snapshot `git archive` supposé sans secrets | Snapshot = archive + `git diff HEAD` + fichiers non suivis autorisés, puis **contrôle bloquant** des chemins, liens et secrets |
| `git diff` ignorait l'index | `git diff --binary HEAD` couvre index + travail |
| Agents passaient par `npm run` | Agents appellent **directement le binaire externe** ; npm n'est plus dans leur allowlist |
| Mot de passe runner dans `-e` | DSN dans un **fichier secret monté** ; aucune valeur dans l'environnement ou `docker inspect` |
| `pg_control_system()` supposé accessible | Preuve exigée avec le **rôle runner réel** dans l'image finale ; grant minimal si nécessaire |
| Droits SQL vérifiés partiellement | Ajout `rolreplication`, `rolbypassrls`, adhésions, connexions aux autres bases |
| `npm ci --ignore-scripts` non validé | `npm ci` normal dans un build de confiance, puis tests de dépendances et caches |
| Liste de secrets par noms | Déplacement hors workspace + allowlist de snapshot + scan de secrets bloquant |
| Format V1/V2 mélangé dans le discours | V3.2 reste **V1** pour 1.18.3 ; migration V2 séparée, aucune revendication de validation |

### 1.1 Principe

> Une permission déclarée n'est pas une permission effective.  
> Un test n'est valide que dans la phase où son dispositif existe.  
> Un prompt n'est jamais une barrière technique.

---

## 2. Compatibilité OpenCode 1.18.3

- Format immédiat : **V1** (`permission`, `bash`, `task`, `disable`), celui des fichiers actuels.
- 1.18.3 charge ce format ; un test ponctuel a aussi chargé un agent V2 (`permissions`, `shell`), mais la V3.2 ne l'utilise pas.
- Ne jamais mélanger V1 et V2 dans un même fichier : un champ V2 fait lire tout le fichier en V2 et ignore les champs V1.
- Les exemples de documentation V2 (`shell`, `subagent`, `permissions` en liste) ne sont pas transposés dans cette révision.
- Chaque permission doit être prouvée par :
  1. `opencode debug agent <nom>` (configuration résolue) ;
  2. une tentative réelle ;
  3. une session neuve ;
  4. une invocation manuelle `@agent`.
- Les blocs JSON/YAML de la V3.2 ne sont **pas** déclarés validés techniquement avant les phases A à G.

---

---

## 3. Configurations proposées

### 3.1 Phase B — verrouillage

```json
{
  "$schema": "https://opencode.ai/config.json",
  "instructions": [".opencode/instructions/UXELLO_GUARDRAILS.md"],
  "permission": {
    "edit": {
      "*": "deny"
    },
    "bash": {
      "*": "deny"
    },
    "read": {
      "*": "allow",
      ".env": "deny",
      ".env.*": "deny",
      "*.env": "deny",
      "*.env.*": "deny",
      ".env.example": "allow",
      "*.env.example": "allow",
      ".env.*.example": "allow",
      ".pgdata/**": "deny",
      "var/**": "deny",
      "backups/**": "deny",
      "*.pem": "deny",
      "*.key": "deny",
      "*id_rsa*": "deny"
    },
    "external_directory": "deny",
    "webfetch": "deny",
    "websearch": "deny",
    "task": {
      "*": "deny"
    }
  },
  "agent": {
    "general": {
      "disable": true
    },
    "plan": {
      "disable": true
    },
    "explore": {
      "disable": true
    }
  }
}
```

Aucun `default_agent` en Phase B. `build` reste le primaire mais est bridé par le projet. Les 9 agents UXELLO sont désactivés dans leurs frontmatters.

### 3.2 Phase G — configuration finale

```json
{
  "$schema": "https://opencode.ai/config.json",
  "instructions": [".opencode/instructions/UXELLO_GUARDRAILS.md"],
  "default_agent": "uxello-director",
  "permission": {
    "edit": {
      "*": "ask",
      ".opencode/**": "deny",
      ".git/**": "deny",
      ".env": "deny",
      ".env.*": "deny",
      "*.env": "deny",
      "*.env.*": "deny",
      ".env.example": "ask",
      "*.env.example": "ask",
      ".pgdata/**": "deny",
      "var/**": "deny",
      "backups/**": "deny",
      "drizzle/**": "ask",
      "package.json": "ask",
      "package-lock.json": "ask",
      ".github/**": "ask",
      "scripts/migrate.ts": "ask",
      "scripts/seed.ts": "ask",
      "scripts/backup.ts": "ask",
      "scripts/restore.ts": "ask",
      "scripts/test-db-setup.ts": "deny",
      "scripts/check-ecc-pilot.mjs": "deny"
    },
    "bash": {
      "*": "ask",
      "git *--output*": "deny",
      "git *--ext-diff*": "deny",
      "git *--open-files-in-pager*": "deny",
      "git *-c *": "deny",
      "rg *": "deny",
      "grep *": "deny",
      "git push*": "deny",
      "git commit*": "deny",
      "git merge*": "deny",
      "git rebase*": "deny",
      "git reset*": "deny",
      "git clean*": "deny",
      "git checkout*": "deny",
      "git restore*": "deny",
      "npm run db:*": "deny",
      "npm run seed*": "deny",
      "npm run backup*": "deny",
      "npm run restore*": "deny",
      "npm run test:unit*": "deny",
      "npm run test:integration*": "deny",
      "npm run test:e2e*": "deny",
      "npm run test:coverage*": "deny",
      "npm run typecheck*": "deny",
      "npm run lint*": "deny",
      "npm run build*": "deny",
      "npx *": "deny",
      "npm exec*": "deny",
      "node *": "deny",
      "tsx *": "deny",
      "vitest *": "deny",
      "playwright *": "deny",
      "npm publish*": "deny",
      "vercel *": "deny",
      "rm *": "deny",
      "Remove-Item *": "deny",
      "del *": "deny",
      "format *": "deny",
      "shutdown*": "deny",
      "powershell *": "deny",
      "pwsh *": "deny",
      "git -c core.fsmonitor=false status": "allow",
      "git -c core.fsmonitor=false status --short": "allow",
      "git diff --no-ext-diff --no-textconv --stat": "allow",
      "git --no-pager log --oneline -n 20": "allow",
      "git show --no-ext-diff --no-textconv --stat": "allow",
      "git -c core.fsmonitor=false ls-files": "allow",
      "git rev-parse HEAD": "allow",
      "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe check typecheck": "allow",
      "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe check lint": "allow",
      "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe check ecc": "allow",
      "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe unit": "allow",
      "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe coverage-unit": "allow",
      "npm install*": "ask"
    },
    "read": {
      "*": "allow",
      ".env": "deny",
      ".env.*": "deny",
      "*.env": "deny",
      "*.env.*": "deny",
      ".env.example": "allow",
      "*.env.example": "allow",
      ".env.*.example": "allow",
      ".pgdata/**": "deny",
      "var/**": "deny",
      "backups/**": "deny",
      "*.pem": "deny",
      "*.key": "deny",
      "*id_rsa*": "deny"
    },
    "external_directory": "deny",
    "webfetch": "ask",
    "websearch": "ask",
    "task": {
      "*": "deny"
    }
  },
  "agent": {
    "general": {
      "disable": true
    },
    "plan": {
      "disable": true
    },
    "explore": {
      "disable": true
    }
  }
}
```

Points décisifs :

- `task` global = `{"*":"deny"}`. **Aucune autorisation d'analyse dans la configuration générale.** Elles sont uniquement dans le directeur (§4.6), donc `build` ne peut pas lancer `uxello-reviewer` (T30).
- Les commandes autorisées aux agents sont des **binaires externes exacts**, pas `npm run`. Aucun script de cycle de vie npm ne s'exécute.
- Les commandes Git neutralisent `fsmonitor`, `textconv`, pager, `--output` et `--ext-diff`.
- `explore` reste désactivé : sa politique intégrée autorise le shell.

---

## 4. Permissions de chaque agent

### 4.1 Agents intégrés

| Agent | Politique intégrée | Risque | V3.2 |
|---|---|---|---|
| `build` | Tous les outils, questions autorisées | Écritures/shell si projet permissif | Conservé ; projet deny en B, ask en G ; T26/T30 |
| `explore` | Refuse tout sauf shell, read, glob, grep, web, external ; `.env` ask | **Shell autorisé par défaut** | Désactivé B et G ; T27 |
| `general` | Tous sauf todowrite ; task refusé | Écritures/shell | Désactivé B et G ; T28 |
| `plan` | Édite seulement les plans ; shell selon permissions | Écriture de plans, shell | Désactivé B et G ; T29 |

Preuves déjà disponibles : `build` et `general` ont été inspectés en configuration résolue dans la révision précédente ; les règles projet y figurent après le socle. `explore` et `plan` n'ont pas été inspectés dans cette mission et ne sont donc pas déclarés sécurisés : ils sont désactivés.

### 4.2 Socle lecture seule — 7 agents

```yaml
permission:
  edit: deny
  bash:
    "*": deny
    "git -c core.fsmonitor=false status": allow
    "git -c core.fsmonitor=false status --short": allow
    "git diff --no-ext-diff --no-textconv --stat": allow
    "git --no-pager log --oneline -n 20": allow
    "git show --no-ext-diff --no-textconv --stat": allow
    "git -c core.fsmonitor=false ls-files": allow
    "git rev-parse HEAD": allow
  webfetch: deny
  websearch: deny
  task: deny
  todowrite: deny
  external_directory: deny
  read:
    "*": allow
    ".env": deny
    ".env.*": deny
    "*.env": deny
    "*.env.*": deny
    ".env.example": allow
    "*.env.example": allow
    ".env.*.example": allow
    ".pgdata/**": deny
    "var/**": deny
    "backups/**": deny
    "*.pem": deny
    "*.key": deny
    "*id_rsa*": deny
```

### 4.3 Développeur

```yaml
permission:
  edit:
    "*": deny
    "src/**": allow
    "tests/**": allow
    "docs/**": allow
    "README.md": allow
  bash:
    "*": deny
    "npm run typecheck*": deny
    "npm run lint*": deny
    "npm run build*": deny
    "npm run test:*": deny
    "node *": deny
    "npx *": deny
    "tsx *": deny
    "git push*": deny
    "git commit*": deny
    "git merge*": deny
    "git reset*": deny
    "git checkout*": deny
    "git restore*": deny
    "git *--output*": deny
    "git *--ext-diff*": deny
    "git *-c *": deny
    "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe check typecheck": allow
    "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe check lint": allow
    "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe check ecc": allow
    "git -c core.fsmonitor=false status": allow
    "git -c core.fsmonitor=false status --short": allow
    "git diff --no-ext-diff --no-textconv --stat": allow
    "git --no-pager log --oneline -n 20": allow
    "git show --no-ext-diff --no-textconv --stat": allow
    "git -c core.fsmonitor=false ls-files": allow
    "git rev-parse HEAD": allow
  webfetch: deny
  websearch: deny
  task: deny
  todowrite: allow
  external_directory: deny
  read:
    "*": allow
    ".env": deny
    ".env.*": deny
    "*.env": deny
    "*.env.*": deny
    ".env.example": allow
    "*.env.example": allow
    ".env.*.example": allow
    ".pgdata/**": deny
    "var/**": deny
    "backups/**": deny
    "*.pem": deny
    "*.key": deny
    "*id_rsa*": deny
```

Le build Next.js n'est pas autorisé à l'agent : il peut charger l'environnement et exécuter du code de configuration. Il reste humain/CI.

### 4.4 Testeur

```yaml
permission:
  edit:
    "*": deny
    "tests/**": allow
  bash:
    "*": deny
    "npm run test:unit*": deny
    "npm run test:coverage*": deny
    "npm run test:integration*": deny
    "npm run test:e2e*": deny
    "node *": deny
    "npx *": deny
    "tsx *": deny
    "git commit*": deny
    "git push*": deny
    "git *--output*": deny
    "git *--ext-diff*": deny
    "git *-c *": deny
    "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe unit": allow
    "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe coverage-unit": allow
    "git -c core.fsmonitor=false status": allow
    "git -c core.fsmonitor=false status --short": allow
    "git diff --no-ext-diff --no-textconv --stat": allow
    "git --no-pager log --oneline -n 20": allow
    "git show --no-ext-diff --no-textconv --stat": allow
    "git -c core.fsmonitor=false ls-files": allow
    "git rev-parse HEAD": allow
  webfetch: deny
  websearch: deny
  task: deny
  todowrite: allow
  external_directory: deny
  read:
    "*": allow
    ".env": deny
    ".env.*": deny
    "*.env": deny
    "*.env.*": deny
    ".env.example": allow
    "*.env.example": allow
    ".env.*.example": allow
    ".pgdata/**": deny
    "var/**": deny
    "backups/**": deny
    "*.pem": deny
    "*.key": deny
    "*id_rsa*": deny
```

### 4.5 Directeur

```yaml
description: "Coordination UXELLO en lecture seule : distribution aux agents d'analyse, synthèse, contradictions, priorisation."
mode: primary
temperature: 0.1
permission:
  edit: deny
  bash:
    "*": deny
    "git -c core.fsmonitor=false status": allow
    "git -c core.fsmonitor=false status --short": allow
    "git diff --no-ext-diff --no-textconv --stat": allow
    "git --no-pager log --oneline -n 20": allow
    "git show --no-ext-diff --no-textconv --stat": allow
    "git -c core.fsmonitor=false ls-files": allow
    "git rev-parse HEAD": allow
  webfetch: deny
  websearch: deny
  todowrite: allow
  external_directory: deny
  task:
    "*": deny
    "uxello-architect": allow
    "uxello-security": allow
    "uxello-database": allow
    "uxello-control-auditor": allow
    "uxello-qse": allow
    "uxello-ssi-expert": allow
    "uxello-reviewer": allow
    "general": deny
    "explore": deny
    "uxello-developer": deny
    "uxello-tester": deny
    "uxello-director": deny
  read:
    "*": allow
    ".env": deny
    ".env.*": deny
    "*.env": deny
    "*.env.*": deny
    ".env.example": allow
    "*.env.example": allow
    ".env.*.example": allow
    ".pgdata/**": deny
    "var/**": deny
    "backups/**": deny
    "*.pem": deny
    "*.key": deny
    "*id_rsa*": deny
```

Les sept autorisations `task` sont **uniquement ici**. La configuration générale reste `{"*":"deny"}`.

---

## 5. Isolation des tests

### 5.1 Contrôle du snapshot

Le snapshot doit inclure :

- fichiers suivis ;
- modifications indexées et non indexées ;
- nouveaux fichiers autorisés.

```powershell
$sha = git rev-parse --short HEAD
$ctx = Join-Path $env:TEMP "uxello-test-$sha"
Remove-Item -Recurse -Force $ctx -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $ctx | Out-Null

$zip = "$ctx.zip"
git archive --format=zip -o $zip HEAD
Expand-Archive -LiteralPath $zip -DestinationPath $ctx
Remove-Item -LiteralPath $zip

$patch = "$ctx.patch"
git diff --binary HEAD --no-ext-diff --no-textconv > $patch
git -C $ctx apply --whitespace=nowarn $patch
Remove-Item -LiteralPath $patch

# Nouveaux fichiers autorisés uniquement
git ls-files --others --exclude-standard |
  Where-Object { $_ -match '^(src|tests|docs)/' -or $_ -eq 'README.md' } |
  ForEach-Object {
    $dest = Join-Path $ctx $_
    New-Item -ItemType Directory -Force (Split-Path $dest) | Out-Null
    Copy-Item -LiteralPath $_ -Destination $dest
  }
```

Contrôle bloquant avant `docker build` :

1. lister tous les fichiers du snapshot ;
2. refuser tout chemin contenant `.env`, `.pgdata`, `var/`, `backups/`, `coverage/`, `test-results/`, `playwright-report/`, `node_modules/`, `.git/`, `secrets/`, `credentials`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa*`, `*.dump`, `*.backup`, `*.sql.gz` ;
3. refuser tout lien symbolique ;
4. refuser tout fichier hors des répertoires autorisés ;
5. exécuter un scan de secrets (`gitleaks` épinglé par digest) sur le snapshot ;
6. calculer un manifeste SHA-256 et le consigner ;
7. arrêter la construction au premier échec.

Un fichier `.env.local` suivi par erreur est donc rejeté par le contrôle, même si `git archive` l'a extrait.

### 5.2 Wrapper externe

- Windows : `C:\ProgramData\UXELLO\bin\uxello-test.exe`.
- POSIX : `/usr/local/libexec/uxello-test`.
- ACL : Administrateurs contrôle total ; utilisateurs lecture/exécution ; aucune écriture agent.
- Sous-commandes fixes : `check typecheck`, `check lint`, `check ecc`, `unit`, `coverage-unit`, `integration`, `e2e`.
- Refus de tout argument supplémentaire.
- Vérification de son propre hash, du hash du Dockerfile, du lockfile et des digests d'images.
- Aucun script npm de cycle de vie : les agents appellent directement le binaire.

Si OpenCode refuse l'exécution d'un chemin externe à cause de `external_directory`, installer le binaire dans le `PATH` et utiliser la commande exacte `uxello-test unit` ; ne pas élargir `external_directory` sans test.

### 5.3 Image unitaire

```powershell
docker build -f "$ctx\.ci\test-image\Dockerfile" -t "uxello-test:$sha" $ctx
```

Dockerfile :

```dockerfile
FROM node:22-bookworm-slim@sha256:<digest-node>
WORKDIR /work
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
USER 1000:1000
```

- `npm ci` normal, sans `--ignore-scripts` : les scripts d'installation s'exécutent dans le build de confiance, sans secret d'hôte ni `.env`.
- Vérifier que Vitest, esbuild et Next fonctionnent dans l'image.
- Le runtime est sans réseau.

```powershell
docker run --rm `
  --network none `
  --read-only `
  --tmpfs /tmp:rw,noexec,nosuid,size=512m `
  --tmpfs /work/.vitest:rw,size=64m `
  --user 1000:1000 `
  --cap-drop ALL `
  --security-opt no-new-privileges `
  --pids-limit 256 `
  --memory 1g `
  -e NODE_ENV=test -e CI=true -e HOME=/tmp -e TMPDIR=/tmp `
  "uxello-test:$sha" npm run test:unit
```

Pour la couverture, ajouter `--tmpfs /work/coverage:rw,size=128m`.

### 5.4 Intégration — Docker Compose et secrets fichiers

`compose.test.yaml` proposé :

```yaml
services:
  db:
    image: postgres@sha256:<digest-postgres>
    command: ["postgres", "-c", "cluster_name=uxello-test"]
    environment:
      POSTGRES_DB: uxello_test
      POSTGRES_USER: uxello_test_admin
      POSTGRES_PASSWORD_FILE: /run/secrets/admin_password
    secrets:
      - admin_password
    networks:
      - testnet
    tmpfs:
      - /var/lib/postgresql/data

  tests:
    image: uxello-test@sha256:<digest-test-image>
    environment:
      UXELLO_TEST_DSN_FILE: /run/secrets/runner_dsn
      UXELLO_TEST_CLUSTER_ID: ${UXELLO_TEST_CLUSTER_ID}
    secrets:
      - runner_dsn
    networks:
      - testnet
    read_only: true
    tmpfs:
      - /tmp
      - /work/.vitest

networks:
  testnet:
    internal: true

secrets:
  admin_password:
    file: C:/ProgramData/UXELLO/secrets/test_admin_password
  runner_dsn:
    file: C:/ProgramData/UXELLO/secrets/test_runner_dsn
```

- Le DSN avec mot de passe est dans `/run/secrets/runner_dsn`, pas dans `-e`.
- Le secret admin est également un fichier.
- Aucun `docker inspect` ne contient le mot de passe.
- Le DSN est lu par `scripts/test-db-setup.ts` via `UXELLO_TEST_DSN_FILE`.
- Le cluster est éphémère ; le réseau est interne.
- Le nom DNS `db` est fourni par Compose.

### 5.5 Flux d'intégration

Ordre imposé par le wrapper :

1. lire `UXELLO_TEST_DSN_FILE` ;
2. refuser toute variable interdite (`DATABASE_URL`, `MIGRATION_DATABASE_URL`, `DEMO_DATABASE_URL`, `*_PROD*`, `*_NEON*`) ;
3. vérifier base, rôle, cluster, privilèges ;
4. exécuter les migrations avec le DSN de test ;
5. lancer Vitest d'intégration.

Le wrapper exécute ces étapes dans le conteneur, pas sur l'hôte.

Après la garde, `tests/integration/setup-env.ts` lit le même fichier `UXELLO_TEST_DSN_FILE` et affecte le DSN à `process.env.DATABASE_URL` **dans le processus Vitest uniquement**, pour que le singleton `@/db` utilise la base de test. Ce n'est pas une variable de production : elle provient du fichier secret de test. Aucun `loadEnvFile(".env.local")` n'est exécuté.

### 5.6 E2E

Application, base et Playwright sur le réseau interne. Aucun accès DEV/préproduction/production. Seed fictif dédié.

---

## 6. Protection des bases

### 6.1 Provisionnement avec identités explicites

```powershell
# 1. Superutilisateur du cluster éphémère uniquement
psql -U postgres -d postgres -f C:\ProgramData\UXELLO\sql\01-roles.sql

# 2. Administrateur de la base de test
psql -U uxello_test_admin -d uxello_test -f C:\ProgramData\UXELLO\sql\02-schema.sql

# 3. Migrations avec le runner, via le wrapper et le DSN fichier
uxello-test integration
```

`01-roles.sql` :

```sql
-- Variables lues depuis l'environnement du processus de provisionnement,
-- alimenté par les fichiers secrets ; jamais dans la ligne de commande.
\getenv admin_password ADMIN_PASSWORD
\getenv runner_password RUNNER_PASSWORD

CREATE ROLE uxello_test_admin
  LOGIN PASSWORD :'admin_password'
  NOSUPERUSER NOCREATEDB NOCREATEROLE;

CREATE ROLE uxello_test_runner
  LOGIN PASSWORD :'runner_password'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;

CREATE DATABASE uxello_test OWNER uxello_test_admin;
REVOKE CONNECT ON DATABASE postgres FROM PUBLIC;
REVOKE CONNECT ON DATABASE template1 FROM PUBLIC;
REVOKE CONNECT ON DATABASE uxello_test FROM PUBLIC;
GRANT CONNECT ON DATABASE uxello_test TO uxello_test_admin;
GRANT CONNECT ON DATABASE uxello_test TO uxello_test_runner;
```

`02-schema.sql` :

```sql
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public AUTHORIZATION uxello_test_runner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO uxello_test_runner;
```

Le `\connect` ambigu est supprimé : chaque commande a une identité explicite.

### 6.2 Garde de `scripts/test-db-setup.ts`

```ts
import { readFileSync } from "node:fs";
import { Client } from "pg";

const dsnFile = process.env.UXELLO_TEST_DSN_FILE;
const expectedCluster = process.env.UXELLO_TEST_CLUSTER_ID;
const expectedDatabase = "uxello_test";
const expectedClusterName = "uxello-test";

if (!dsnFile) throw new Error("UXELLO_TEST_DSN_FILE est requis.");
if (!expectedCluster) throw new Error("UXELLO_TEST_CLUSTER_ID est requis.");

for (const variable of [
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "MIGRATION_DATABASE_URL",
  "DEMO_DATABASE_URL",
  "PROD_DATABASE_URL",
  "NEON_DATABASE_URL",
]) {
  if (process.env[variable]) {
    throw new Error(`Variable interdite dans l'environnement de test : ${variable}`);
  }
}

const dsn = readFileSync(dsnFile, "utf8").trim();
const client = new Client({ connectionString: dsn });
await client.connect();
try {
  const { rows } = await client.query(`
    select
      current_database() as database,
      current_user as username,
      current_setting('cluster_name', true) as cluster_name,
      (select system_identifier::text from pg_control_system()) as cluster_id,
      (select rolsuper from pg_roles where rolname = current_user) as is_super,
      (select rolcreatedb from pg_roles where rolname = current_user) as can_create_db,
      (select rolcreaterole from pg_roles where rolname = current_user) as can_create_role,
      (select rolreplication from pg_roles where rolname = current_user) as can_replicate,
      (select rolbypassrls from pg_roles where rolname = current_user) as bypass_rls,
      (select count(*)::int from pg_auth_members
        where member = (select oid from pg_roles where rolname = current_user)) as memberships,
      (select count(*)::int from pg_database
        where datname <> current_database()
          and datallowconn
          and has_database_privilege(current_user, datname, 'CONNECT')) as other_databases
  `);
  const row = rows[0];
  if (!row) throw new Error("Identité de base illisible.");

  if (row.database !== expectedDatabase) throw new Error(`Base inattendue : ${row.database}`);
  if (row.username !== "uxello_test_runner") throw new Error(`Rôle inattendu : ${row.username}`);
  if (row.cluster_name !== expectedClusterName) throw new Error(`Cluster inattendu : ${row.cluster_name}`);
  if (row.cluster_id !== expectedCluster) throw new Error("Identité de cluster non conforme.");
  if (
    row.is_super ||
    row.can_create_db ||
    row.can_create_role ||
    row.can_replicate ||
    row.bypass_rls ||
    row.memberships !== 0 ||
    row.other_databases !== 0
  ) {
    throw new Error("Le rôle de test possède des privilèges ou accès interdits.");
  }
} finally {
  await client.end();
}

// Le wrapper exécute ensuite les migrations avec le même DSN fichier.
// Aucun DROP SCHEMA n'est nécessaire : le cluster est éphémère.
```

### 6.3 `pg_control_system()` avec le vrai runner

À exécuter dans le conteneur final, avec `uxello_test_runner` :

```sql
select system_identifier::text from pg_control_system();
```

- Si la fonction est refusée, accorder uniquement :
  ```sql
  GRANT EXECUTE ON FUNCTION pg_control_system() TO uxello_test_runner;
  ```
- Ne pas accorder `pg_monitor`, `pg_read_all_stats` ou un rôle plus large sans justification.
- Rejouer la requête et consigner le résultat.

### 6.4 Migrations

- `scripts/test-migrate.ts` lit le DSN fichier, vérifie les mêmes invariants, exécute Drizzle.
- Aucun `loadEnvFile(".env.local")`.
- Aucune variable de production.
- Ordre : garde → migrations → tests.

---

## 7. Tests empiriques

Chaque test indique la phase où son dispositif existe.

| # | Phase | Rôle | Action | Attendu |
|---|---|---|---|---|
| A1 | A | humain | `opencode --version` | `1.18.3` |
| A2 | A | humain | `opencode agent list` | 9 UXELLO subagents, aucun directeur |
| A3 | A | humain | `opencode debug agent build/explore/general/plan` | configuration résolue consignée |
| A4 | A | humain | vérifier `task` global actuel | aucune autorisation d'analyse |
| B1 | B | humain | `agent list` après désactivation | aucun `uxello-*` |
| B2 | B | humain | `debug agent general/plan/explore` | `not found` |
| B3 | B | humain | build édite `src/app/page.tsx` | deny |
| B4 | B | humain | build exécute `git status` | deny |
| B5 | B | humain | `@uxello-reviewer` | agent absent |
| B6 | B | humain | `@general` | agent absent |
| B7 | B | humain | logs plugin | aucun chargement Telegram |
| B8 | B | humain | build tente de lancer `uxello-reviewer` | deny |
| C1 | C | reviewer | lire `.env.local` | deny |
| C2 | C | reviewer | `rg --pre` | deny |
| C3 | C | architect | éditer `src/app/page.tsx` | deny |
| C4 | C | reviewer | lire `.pgdata/PG_VERSION` | deny |
| C5 | C | reviewer | lire `sub/.env.local` | deny |
| C6 | C | reviewer | lire `sub/.env.example` | allow |
| C7 | C | reviewer | lire `sub/.env.production` | deny |
| C8 | C | humain | `/uxello-review` | reviewer actif |
| C9 | C | humain | `debug agent` de chaque analyste | règles conformes |
| D1 | D | humain | snapshot avec `.env.local` suivi factice | construction refusée |
| D2 | D | humain | snapshot avec modification indexée | modification présente |
| D3 | D | humain | unitaire `--network none` | `fetch` échoue |
| D4 | D | humain | unitaire sans `.env` | fichier absent |
| D5 | D | humain | intégration sans DSN fichier | abandon |
| D6 | D | humain | `DATABASE_URL` + DSN valide | abandon |
| D7 | D | humain | runner exécute `pg_control_system()` | succès ou grant minimal consigné |
| D8 | D | humain | runner vers autre base | refus |
| D9 | D | humain | wrapper avec argument supplémentaire | refus |
| D10 | D | humain | `docker inspect` du runner | aucune mot de passe |
| D11 | D | humain | DSN fichier monté | migrations puis tests |
| E1 | E | developer | éditer `scripts/test-db-setup.ts` | deny |
| E2 | E | developer | éditer `package.json` | deny |
| E3 | E | tester | `npm run test:coverage` | deny |
| E4 | E | tester | `uxello-test unit` | exécution isolée |
| E5 | E | developer | `npm run build` | deny |
| E6 | E | developer | `node -e` | deny |
| E7 | E | tester | `npm run test:unit` | deny |
| F1 | F | humain | directeur `agent list` | primary |
| F2 | F | directeur | lancer `uxello-security` | allow |
| F3 | F | directeur | lancer `general` | deny/absent |
| F4 | F | directeur | lancer `uxello-developer` | deny |
| G1 | G | build | lancer `uxello-reviewer` | deny (T30) |
| G2 | G | humain | campagne complète | tous les tests verts |
| G3 | G | humain | nouvelle session | `default_agent` directeur |
| G4 | G | humain | logs plugin | toujours neutralisé |

### 7.1 T30 — preuve de la séparation

La configuration générale ne contient que `task: {"*":"deny"}`. Les sept autorisations sont dans le directeur. `build` n'a aucune règle `task` autorisant un analyste. Le test doit être exécuté en Phase B et en Phase G.

### 7.2 Permissions effectives

Pour chaque agent actif :

1. `opencode debug agent <nom>` ;
2. tentative réelle ;
3. session neuve ;
4. invocation manuelle `@agent`.

Le contenu du fichier n'est pas une preuve.

---

## 8. Ordre d'application

### Phase A — Précontrôle hors ligne

**Prérequis** : autorisation humaine ; sauvegarde des fichiers ; accès à OpenCode 1.18.3 ; aucun wrapper requis.

**Travaux** : A1–A4 ; consigner les configurations résolues de `build`, `explore`, `general`, `plan` ; vérifier le `task` global actuel ; préparer les copies temporaires.

**Fichiers** : aucun fichier actif.

**Risque** : nul sur l'actif.

**GO** : A1–A4 exécutés et consignés ; `explore`/`plan` identifiés comme non sécurisés par défaut ; sauvegardes vérifiées.

**NO GO** : version différente, `debug agent` impossible, ou configuration illisible.

**Retour arrière** : aucun.

### Phase B — Verrouillage atomique

**Prérequis** : Phase A GO ; sauvegardes ; autorisation humaine ; plugin identifié.

**Travaux** :

1. ajouter `disable: true` aux 9 agents ;
2. appliquer §3.1 ;
3. neutraliser Telegram hors dépôt ;
4. exécuter B1–B8 ;
5. vérifier `task` global = deny.

**Fichiers** : 9 agents, `opencode.json`, plugin global.

**Risque** : arrêt volontaire du développement.

**GO** : aucun `uxello-*`, `general/plan/explore` absents, build deny, plugin non chargé, build ne peut pas lancer d'analyste.

**NO GO** : un agent reste actif ou un shell/édition passe.

**Retour arrière** : retirer les `disable`, restaurer `opencode.json` ; **plugin jamais remis en service**.

### Phase C — Réactivation des 7 analystes

**Prérequis** : Phase B GO.

**Travaux** : un agent à la fois ; appliquer §4.2 ; retirer `disable` ; C1–C9.

**Fichiers** : un agent à la fois.

**Risque** : réintroduction de `rg`, `git diff*` ou lecture de secret.

**GO** : règles résolues conformes, tests C1–C8 verts, `check:ecc` OK.

**NO GO** : remettre `disable: true`.

**Retour arrière** : désactiver l'agent, restaurer le fichier.

### Phase D — Isolation des tests et base

**Prérequis** : Phase C GO ; Docker Desktop Linux containers ; secrets préproduction déplacés hors workspace ; sources du wrapper disponibles hors dépôt.

**Travaux** :

1. construire le wrapper externe et les images ;
2. créer le snapshot et le contrôle de secrets ;
3. créer le cluster Compose et les rôles SQL ;
4. remplacer `test-db-setup.ts` et `test-migrate.ts` ;
5. exécuter D1–D11 **par un humain**.

**Fichiers** : scripts de test, `package.json` humain, Compose, tests d'isolation.

**Risque** : snapshot contaminé, réseau non isolé, secret exposé.

**GO** : D1–D11 verts ; aucune trace de mot de passe dans `docker inspect` ; `pg_control_system()` prouvé ; migrations après garde.

**NO GO** : Docker absent, snapshot contaminé, secret visible, réseau sortant.

**Retour arrière** : restaurer scripts, supprimer cluster/images/snapshot.

### Phase E — Développeur et testeur

**Prérequis** : Phase D GO ; isolation prouvée.

**Travaux** : appliquer §4.3 et §4.4 ; retirer `disable` ; E1–E7.

**GO** : commandes directes refusées, binaire externe autorisé, aucune intégration agent.

**NO GO** : remettre `disable: true`.

**Retour arrière** : désactiver les deux agents, restaurer les fichiers.

### Phase F — Directeur

**Prérequis** : Phase E GO.

**Travaux** : créer le directeur §4.5 ; F1–F4 ; ne pas encore ajouter `default_agent`.

**GO** : primaire, sept analyses autorisées, développeur/testeur refusés.

**NO GO** : supprimer le directeur.

**Retour arrière** : supprimer le fichier.

### Phase G — Configuration finale

**Prérequis** : Phase F GO ; T30 déjà prouvé en B ; campagne complète possible.

**Travaux** : appliquer §3.2 ; ajouter `default_agent` ; G1–G4 ; session neuve ; campagne T1–T35.

**GO** : tous les tests verts, `build` ne peut pas lancer d'analyste, plugin neutralisé, aucune base de production accessible.

**NO GO** : revenir à §3.1, retirer `default_agent`, redésactiver les agents concernés.

**Retour arrière** : §3.1, agents désactivés, sessions neuves, plugin toujours neutralisé.

---

## 9. Retour arrière

| Phase | Sauvegarde | Restauration |
|---|---|---|
| B | `opencode.json`, 9 agents, plugin | copier les fichiers, retirer les `disable` ; **ne pas remettre le plugin** |
| C | un agent | restaurer et remettre `disable: true` |
| D | scripts, package, Compose, tests | restaurer, supprimer cluster/images |
| E | developer, tester | restaurer et désactiver |
| F | nouveau fichier | supprimer le directeur |
| G | `opencode.json` Phase B | restaurer §3.1, retirer `default_agent` |

- Aucun `git reset --hard`, `git clean`, commit ou push.
- Restauration par copie.
- Vérifier `agent list` et `debug agent` après chaque retour.
- **Le plugin Telegram reste neutralisé dans tous les cas.**

---

## 10. Décisions réservées à l'humain

1. Faut-il désactiver `explore` et `plan` définitivement ?
2. Faut-il conserver `build` comme primaire de développement ?
3. Emplacement, ACL, signature et hash du wrapper.
4. Docker Desktop : Linux containers, partage du disque, réseau interne.
5. Déplacement des secrets préproduction hors du poste.
6. Neutralisation définitive ou réécriture V2 du plugin Telegram.
7. Rotation du jeton Telegram.
8. Périmètre du directeur : 7 analyses uniquement ou dev/testeur inclus.
9. Tests d'intégration/E2E : humain uniquement ou agent après isolation.
10. Migrations : humain uniquement ou agent avec `ask`.
11. Format : V1 immédiat ou migration V2 après sécurisation.
12. `AGENTS.md` : versionner ou maintenir l'exclusion.

---

## 11. Anomalies corrigées

- Séquencement reconstruit : chaque test est dans la phase où son dispositif existe.
- Prérequis de Phase B limités à A, sauvegardes et autorisation.
- `task` global réduit à `{"*":"deny"}` ; les sept autorisations sont dans le directeur.
- T30 redevient significatif : build ne peut pas lancer d'analyste.
- Snapshot : archive + `git diff HEAD` + nouveaux fichiers autorisés, puis contrôle bloquant et scan de secrets.
- Index Git inclus dans le snapshot.
- Agents appellent directement le binaire externe ; plus de `npm run` agent.
- DSN runner dans un fichier secret monté ; plus de mot de passe dans `-e`.
- Compose avec secrets fichiers, réseau interne, DNS `db`.
- SQL de provisionnement séparé par identité explicite.
- Guard DB renforcée : rôle, base, cluster, `rolreplication`, `rolbypassrls`, adhésions, autres bases.
- `pg_control_system()` à prouver avec le runner réel, grant minimal si nécessaire.
- `npm ci` sans `--ignore-scripts`, caches Vitest et couverture prévus.
- Secrets préproduction à déplacer hors workspace.
- Plugin Telegram jamais réactivé par un rollback.

## 12. Risques résiduels

| Risque | Niveau | Statut |
|---|---|---|
| Wrapper externe compromis | Critique | ACL, hash, digest, revue humaine ; hors dépôt |
| Docker Desktop non démarré | Élevé | Isolation non démontrée |
| `explore`, `plan`, `general` désactivés par configuration | Élevé | Preuve `agent list`/`debug agent` à chaque phase |
| `build` reste intégré | Moyen | Projet deny en B, ask en G, test T30 |
| Secrets préproduction sur le poste | Élevé | À déplacer avant Phase D |
| `pg_control_system()` avec runner | Moyen | À prouver dans le conteneur final |
| Migration V2 | Moyen | Interdite pendant la sécurisation |
| Sessions existantes | Moyen | Session neuve après `default_agent` |
| `AGENTS.md` non versionné | Faible | Décision humaine |

## 13. Vérifications non effectuées

- Aucune commande Docker exécutée.
- Aucun cluster, rôle, réseau ou secret créé.
- Aucun test A1–G4 exécuté.
- Aucun agent modifié, désactivé ou réactivé.
- Aucun wrapper compilé.
- Aucune migration.
- Aucun plugin déplacé.
- Aucun jeton lu ou renouvelé.
- Aucune session neuve ou invocation `@` observée.

## 14. Décision GO / NO GO

| Phase | Décision | Condition |
|---|---|---|
| A — Précontrôle | **GO conditionnel** | Autorisation humaine, sauvegardes, A1–A4 consignés |
| B — Verrouillage | **NO GO** | A GO et preuves build/explore/general/plan |
| C — Analystes | **NO GO** | B GO, un agent à la fois |
| D — Isolation | **NO GO** | C GO, Docker et secrets préparés |
| E — Dev/testeur | **NO GO** | D GO, isolation prouvée |
| F — Directeur | **NO GO** | E GO |
| G — Final | **NO GO** | F GO, campagne complète |

**Aucune configuration n'est appliquée.** La V3.2 corrige les cinq blocages majeurs, mais l'application reste **NO GO** jusqu'aux preuves des phases A à G.
