# CONFIGURATIONS AGENTS — RÉVISION 3.3

Date : 14 décembre 2026  
Statut : **audit documentaire en lecture seule — proposition non appliquée**.  
Référence : audit de la V3.2.  
Périmètre : session principale, agents intégrés, 9 agents UXELLO, directeur, wrapper, snapshot, Docker, PostgreSQL, plugin Telegram.

> Aucune configuration OpenCode, aucun agent, aucun script, aucun `package.json`, aucun lockfile, aucun plugin, aucune permission, aucune base, aucune branche et aucun commit n'a été modifié. Aucun service applicatif n'a été démarré. Aucun secret n'a été lu, affiché ou copié. Ce document est le seul fichier créé.

---

## 1. Synthèse des corrections

| Défaut V3.2 | Correction V3.3 |
|---|---|
| `POSTGRES_USER=uxello_test_admin` créait un superutilisateur homonyme | Compte **bootstrap distinct** (`uxello_bootstrap`) ; admin et runner créés ensuite ; bootstrap rétrogradé |
| Snapshot incomplet : Dockerfile, configs, lockfile | Catégories explicites : éditable agent, build approuvé, interdit, généré ; fichiers de build obligatoires |
| Patch binaire via `>` PowerShell | `git diff --output` écrit les octets exacts ; `git apply` depuis le fichier |
| Contradiction chemin absolu / PATH | **Chemin absolu unique** ; exception `external_directory` étroite si nécessaire ; jamais de PATH |
| Identifiant de cluster fourni par l'agent | Récupéré par le wrapper depuis le conteneur réel, injecté après provisionnement |
| `npm ci` présenté comme isolé | Build en deux étapes : dépendances sans source, source copiée après ; réseau de build reconnu comme non isolé |
| Permissions globales et agents mélangées | `task` global = deny ; sept autorisations uniquement dans le directeur |
| Tests hors phase | Chaque test a prérequis, acteur, action, attente, preuve, GO/NO GO, et sa phase |
| Plugin réactivable par rollback | Plugin neutralisé définitivement ; aucun rollback ne le restaure |

### 1.1 Règle

> Une hypothèse n'est pas une preuve.  
> Une permission déclarée n'est pas une permission effective.  
> Un test hors phase n'est pas un test valide.

---

## 2. Architecture de sécurité

```text
[Humain]
  │
  ├── OpenCode 1.18.3 (format V1)
  │     ├── session principale : projet deny/ask
  │     ├── build : bridé par le projet
  │     ├── general/plan/explore : désactivés
  │     └── 10 agents UXELLO : cycle disable → correct → enable
  │
  ├── Wrapper externe (hors dépôt, ACL, hash)
  │     ├── snapshot contrôlé
  │     ├── image Docker de test
  │     ├── cluster PostgreSQL éphémère
  │     └── journaux sans secrets
  │
  └── Secrets hors workspace
        ├── bootstrap (provisionnement uniquement)
        ├── admin (provisionnement uniquement, NOLOGIN ensuite)
        └── runner (DSN fichier, tests uniquement)
```

Barrières techniques :

- agents : permissions + désactivation ;
- commandes : binaire externe exact, pas de npm/node ;
- snapshot : allowlist + scan de secrets + refus des liens ;
- exécution : conteneur sans réseau (unitaire) ou réseau interne (intégration) ;
- base : cluster séparé, rôles non privilégiés, identité de cluster ;
- secrets : fichiers montés, jamais en variable d'environnement ou en argument.

### 2.1 Compatibilité OpenCode 1.18.3

- Format retenu : **V1** (`permission`, `bash`, `task`, `disable`).
- Aucun champ V2 (`permissions`, `shell`, `subagent`) n'est introduit.
- Un fichier contenant un champ V2 serait lu entièrement en V2 et ignorerait les champs V1 : le mélange est interdit.
- Les exemples de la documentation V2 ne sont pas transposés.
- `build`, `explore`, `general`, `plan` et le directeur : statut actuel **NON VÉRIFIÉ**.
- Une permission n'est validée qu'après : `debug agent`, tentative réelle, session neuve, invocation `@`.

---

## 3. Configurations proposées

### 3.1 Phase B — verrouillage

```json
{
  "$schema": "https://opencode.ai/config.json",
  "instructions": [".opencode/instructions/UXELLO_GUARDRAILS.md"],
  "permission": {
    "edit": { "*": "deny" },
    "bash": { "*": "deny" },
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
    "task": { "*": "deny" }
  },
  "agent": {
    "general": { "disable": true },
    "plan": { "disable": true },
    "explore": { "disable": true }
  }
}
```

Les 9 agents UXELLO reçoivent `disable: true` dans leur frontmatter. Aucun `default_agent`.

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
      "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe check typecheck": "allow",
      "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe check lint": "allow",
      "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe unit": "allow",
      "C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe coverage-unit": "allow",
      "git -c core.fsmonitor=false status": "allow",
      "git -c core.fsmonitor=false status --short": "allow",
      "git diff --no-ext-diff --no-textconv --stat": "allow",
      "git --no-pager log --oneline -n 20": "allow",
      "git show --no-ext-diff --no-textconv --stat": "allow",
      "git -c core.fsmonitor=false ls-files": "allow",
      "git rev-parse HEAD": "allow",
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
    "external_directory": {
      "*": "deny",
      "C:\\ProgramData\\UXELLO\\bin\\*": "allow"
    },
    "webfetch": "ask",
    "websearch": "ask",
    "task": { "*": "deny" }
  },
  "agent": {
    "general": { "disable": true },
    "plan": { "disable": true },
    "explore": { "disable": true }
  }
}
```

Notes :

- `task` global = `{"*":"deny"}` ; les sept autorisations sont dans le directeur seul.
- L'exception `external_directory` est limitée au dossier du wrapper, pas au disque.
- Les commandes agent sont des binaires exacts, jamais `npm run`.
- `explore` reste désactivé : sa politique intégrée autorise le shell.

---

## 4. Matrice des permissions

### 4.1 Agents intégrés et directeur

| Agent | Permission générale | Permission projet | Permission agent | Effective attendue | Statut |
|---|---|---|---|---|---|
| `build` | base allow | deny en B / ask en G | aucune allow task | deny task, deny edit/bash en B | **NON VÉRIFIÉ** dans cette mission |
| `explore` | shell/read autorisés | deny B/G | `disable` | absent | **NON VÉRIFIÉ** (disable à prouver) |
| `general` | full sauf todowrite | deny B/G | `disable` | absent | **NON VÉRIFIÉ** (disable à prouver) |
| `plan` | édition plans, shell | deny B/G | `disable` | absent | **NON VÉRIFIÉ** (disable à prouver) |
| `uxello-director` | — | deny task | sept allow task | sept analyses, dev/testeur refusés | **NON VÉRIFIÉ** (créé en F) |

Aucune de ces lignes n'est une preuve. Les tests A3, B2, B3, B8, F1–F4 doivent fournir la configuration résolue et le comportement réel.

### 4.2 Agents UXELLO

| Agent | Édition | Commandes | Task | Statut |
|---|---|---|---|---|
| architect | deny | Git exact | deny | NON VÉRIFIÉ |
| security | deny | Git exact | deny | NON VÉRIFIÉ |
| database | deny | Git exact | deny | NON VÉRIFIÉ |
| control-auditor | deny | Git exact | deny | NON VÉRIFIÉ |
| qse | deny | Git exact | deny | NON VÉRIFIÉ |
| ssi-expert | deny | Git exact | deny | NON VÉRIFIÉ |
| reviewer | deny | Git exact | deny | NON VÉRIFIÉ |
| developer | src/tests/docs/README | binaire check + Git | deny | NON VÉRIFIÉ |
| tester | tests | binaire unit/coverage + Git | deny | NON VÉRIFIÉ |

### 4.3 Socle lecture seule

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
  external_directory:
    "*": deny
    "C:\\ProgramData\\UXELLO\\bin\\*": allow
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

### 4.4 Développeur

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
  external_directory:
    "*": deny
    "C:\\ProgramData\\UXELLO\\bin\\*": allow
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

### 4.5 Testeur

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
  external_directory:
    "*": deny
    "C:\\ProgramData\\UXELLO\\bin\\*": allow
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

### 4.6 Directeur (extrait décisif)

```yaml
description: "Coordination UXELLO en lecture seule : distribution aux agents d'analyse, synthèse, contradictions, priorisation."
mode: primary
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
  external_directory:
    "*": deny
    "C:\\ProgramData\\UXELLO\\bin\\*": allow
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

---

## 5. Procédure du wrapper

### 5.1 Choix unique : chemin absolu

- Exécutable : `C:\ProgramData\UXELLO\bin\uxello-test.exe`.
- Aucun PATH, aucun shim local, aucun `npm run`.
- Exception `external_directory` limitée à `C:\ProgramData\UXELLO\bin\*`.
- Si OpenCode refuse encore l'exécution absolue, **NO GO** : ne pas élargir les permissions, ne pas installer un shim dans le workspace.

### 5.2 ACL

```powershell
$bin = "C:\ProgramData\UXELLO\bin"
$acl = Get-Acl $bin
# Administrateurs : contrôle total
# Utilisateurs : lecture/exécution uniquement
# Aucun droit d'écriture pour le compte OpenCode
```

Vérifier avec `icacls` et consigner la sortie. Aucun agent ne doit pouvoir écrire dans ce dossier.

### 5.3 Intégrité

Le wrapper vérifie avant exécution :

- son propre SHA-256 contre un manifeste signé/hors dépôt ;
- le SHA-256 du Dockerfile de test ;
- le SHA-256 de `package-lock.json` ;
- les digests des images de base ;
- la liste des sous-commandes et arguments.

En cas d'écart : sortie code 3, aucun conteneur lancé.

### 5.4 Commandes

| Sous-commande | Agent autorisé | Effet |
|---|---|---|
| `check typecheck` | developer | conteneur sans réseau |
| `check lint` | developer | conteneur sans réseau |
| `unit` | tester/developer? | conteneur sans réseau |
| `coverage-unit` | tester | conteneur sans réseau, tmpfs couverture |
| `integration` | humain uniquement | Compose, cluster éphémère |
| `e2e` | humain uniquement | Compose, cluster éphémère |
| `provision` | wrapper interne | rôles et schéma |
| `cluster-id` | wrapper interne | identifiant du cluster |
| `destroy` | wrapper interne | destruction du cluster |

Le développeur ne reçoit pas `unit` ; le testeur ne reçoit que `unit` et `coverage-unit`. `check ecc` reste humain/CI : il dépend de `.opencode`, exclu du snapshot.

### 5.5 Arguments et erreurs

- Tout argument supplémentaire → code 2, aucun lancement.
- Sous-commande inconnue → code 2.
- Docker absent → code 4.
- Échec de contrôle d'intégrité → code 3.
- Échec de test → code 1.
- Les journaux sont écrits dans `C:\ProgramData\UXELLO\logs`, avec :
  - date, sous-commande, code de sortie, image, durée ;
  - **jamais** de DSN, mot de passe, token, contenu de secret.
- Les erreurs Docker sont filtrées pour retirer les valeurs sensibles.

### 5.6 Identifiant de cluster

Ordre exact :

1. démarrer le service `db` (Compose) ;
2. attendre `pg_isready` / healthcheck ;
3. récupérer `system_identifier` via le bootstrap, avant sa rétrogradation ;
4. provisionner les rôles, la base et le schéma ;
5. rétrograder bootstrap et admin ;
6. connecter le runner ;
7. comparer l'identifiant ;
8. vérifier les privilèges ;
9. exécuter les migrations ;
10. exécuter les tests ;
11. détruire le cluster.

Le wrapper conserve l'identifiant dans une variable de son processus et l'injecte dans le conteneur de test. L'agent ne peut pas le fournir : sa commande est exacte et le wrapper ignore/refuse tout argument.

Récupération sans secret sur la ligne de commande :

```powershell
$clusterId = docker compose -f compose.test.yaml exec -T db sh -c `
  'PGPASSWORD=$(cat /run/secrets/bootstrap_password) psql -U uxello_bootstrap -d uxello_test -tAc "select system_identifier::text from pg_control_system()"'
```

Le bootstrap est encore superutilisateur à ce moment ; il est rétrogradé après le provisionnement.

Le provisionnement des rôles et du schéma est inséré entre l'étape 3 et la connexion du runner : le runner ne peut pas se connecter avant que son rôle existe.

---

## 6. Procédure du snapshot

### 6.1 Catégories

| Catégorie | Exemples | Règle |
|---|---|---|
| Éditable agent | `src/**`, `tests/**`, `docs/**`, `README.md` | inclus après contrôle |
| Build approuvé | `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `vitest*.ts`, `playwright.config.ts`, `eslint.config.mjs`, `postcss.config.*`, `tailwind.config.*`, `drizzle/**`, `scripts/**`, `public/**`, `.ci/test-image/**` | inclus si hash/allowlist humain |
| Interdit | `.env*` (sauf exemples), `.pgdata`, `var`, `backups`, `node_modules`, `.git`, `secrets`, `credentials`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa*`, `*.dump`, `*.backup`, `*.sql.gz`, logs | refus bloquant |
| Généré | `.next`, `dist`, `coverage`, `test-results`, `playwright-report`, `*.tsbuildinfo` | exclu |

`next-env.d.ts` et `.next/types` sont générés : ils ne sont pas dans le snapshot. Le wrapper doit exécuter une étape de génération approuvée dans le conteneur, ou l'agent ne reçoit pas `check typecheck`. Le test D17 tranche : sans génération, `check typecheck` est **NO GO**.

Le Dockerfile de test `.ci/test-image/Dockerfile` est **obligatoire** ; son absence arrête la construction.

### 6.2 Commandes

```powershell
$sha = git rev-parse --short HEAD
$ctx = Join-Path $env:TEMP "uxello-test-$sha"
$zip = "$ctx.zip"
$patch = "$ctx.patch"

Remove-Item -Recurse -Force $ctx, $zip, $patch -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $ctx | Out-Null

git archive --format=zip -o $zip HEAD
Expand-Archive -LiteralPath $zip -DestinationPath $ctx
Remove-Item -LiteralPath $zip

git diff --binary HEAD --no-ext-diff --no-textconv --output="$patch"
git -C $ctx apply --whitespace=nowarn "$patch"
Remove-Item -LiteralPath $patch
```

`--output` évite la redirection PowerShell qui peut altérer les octets. Un test D3 compare le SHA-256 avant/après pour un fichier binaire.

### 6.3 Nouveaux fichiers

```powershell
git ls-files --others --exclude-standard |
  Where-Object { $_ -match '^(src|tests|docs|\.ci)/' -or $_ -eq 'README.md' } |
  ForEach-Object {
    $dest = Join-Path $ctx $_
    New-Item -ItemType Directory -Force (Split-Path $dest) | Out-Null
    Copy-Item -LiteralPath $_ -Destination $dest
  }
```

Les nouveaux fichiers hors de ces préfixes sont refusés.

### 6.4 Contrôles bloquants

1. Liste exhaustive `Get-ChildItem -Recurse -Force`.
2. Refus des liens symboliques, jonctions et points de reparse :
   ```powershell
   $bad = Get-ChildItem $ctx -Recurse -Force |
     Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }
   if ($bad) { exit 5 }
   ```
3. Refus de tout chemin hors de `$ctx` (`Resolve-Path` + préfixe).
4. Refus de tout chemin interdit ou inconnu hors allowlist.
5. Vérification de présence des fichiers de build obligatoires.
6. Scan de secrets avec `gitleaks` épinglé par digest, sortie rouge/exit 1 :
   ```powershell
   gitleaks detect --no-git --source $ctx --redact --exit-code 1
   ```
7. Manifeste SHA-256 de tous les fichiers, conservé dans le journal.
8. Au premier échec : aucun `docker build`.

Aucun secret n'est affiché : `gitleaks --redact`.

---

## 7. Architecture Docker et PostgreSQL

### 7.1 Services Compose

```yaml
services:
  db:
    image: postgres@sha256:<digest-postgres>
    command: ["postgres", "-c", "cluster_name=uxello-test"]
    environment:
      POSTGRES_DB: uxello_test
      POSTGRES_USER: uxello_bootstrap
      POSTGRES_PASSWORD_FILE: /run/secrets/bootstrap_password
    secrets:
      - bootstrap_password
    networks: [testnet]
    tmpfs: [/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U uxello_bootstrap -d uxello_test"]
      interval: 2s
      timeout: 2s
      retries: 30

  provision:
    image: postgres@sha256:<digest-postgres>
    depends_on:
      db:
        condition: service_healthy
    environment:
      PGHOST: db
      PGDATABASE: uxello_test
      PGUSER: uxello_bootstrap
    secrets:
      - bootstrap_password
      - admin_password
      - runner_password
    volumes:
      - C:/ProgramData/UXELLO/sql:/sql:ro
    networks: [testnet]
    entrypoint: ["/bin/sh", "/sql/provision.sh"]

  tests:
    image: uxello-test@sha256:<digest-test-image>
    depends_on:
      provision:
        condition: service_completed_successfully
    environment:
      UXELLO_TEST_DSN_FILE: /run/secrets/runner_dsn
      UXELLO_TEST_CLUSTER_ID: ${UXELLO_TEST_CLUSTER_ID}
    secrets:
      - runner_dsn
    networks: [testnet]
    read_only: true
    tmpfs: [/tmp, /work/.vitest, /work/coverage]

networks:
  testnet:
    internal: true

secrets:
  bootstrap_password:
    file: C:/ProgramData/UXELLO/secrets/bootstrap_password
  admin_password:
    file: C:/ProgramData/UXELLO/secrets/admin_password
  runner_password:
    file: C:/ProgramData/UXELLO/secrets/runner_password
  runner_dsn:
    file: C:/ProgramData/UXELLO/secrets/runner_dsn
```

### 7.2 Provisionnement

`provision.sh` :

1. lire les secrets fichiers ;
2. se connecter en bootstrap ;
3. créer `uxello_test_admin` et `uxello_test_runner` (NOSUPERUSER, NOCREATEDB, NOCREATEROLE, NOINHERIT) ;
4. changer le propriétaire de `uxello_test` vers admin ;
5. révoquer CONNECT sur `postgres` et `template1` ;
6. créer le schéma `public` appartenant au runner ;
7. accorder USAGE/CREATE au runner ;
8. vérifier `pg_control_system()` avec le runner ; si refus, `GRANT EXECUTE` uniquement à la fonction ;
9. rétrograder le bootstrap : `NOSUPERUSER NOLOGIN PASSWORD NULL` ;
10. rétrograder admin : `NOLOGIN PASSWORD NULL` (le propriétaire de la base reste admin, sans login) ;
11. consigner les vérifications.

`provision.sh` lit les secrets fichiers et ne les met jamais en argument :

```sh
export ADMIN_PASSWORD="$(cat /run/secrets/admin_password)"
export RUNNER_PASSWORD="$(cat /run/secrets/runner_password)"
export PGPASSWORD="$(cat /run/secrets/bootstrap_password)"
psql -v ON_ERROR_STOP=1 -f /sql/01-roles.sql

export PGPASSWORD="$(cat /run/secrets/admin_password)"
psql -U uxello_test_admin -d uxello_test -v ON_ERROR_STOP=1 -f /sql/02-schema.sql

# Vérification runner et grant minimal de pg_control_system() si nécessaire.
export PGPASSWORD="$(cat /run/secrets/bootstrap_password)"
psql -v ON_ERROR_STOP=1 -f /sql/03-lockdown.sql
```

`01-roles.sql` et `02-schema.sql` utilisent `\getenv` pour les mots de passe. `03-lockdown.sql` exécute :

```sql
ALTER ROLE uxello_bootstrap NOSUPERUSER NOLOGIN PASSWORD NULL;
ALTER ROLE uxello_test_admin NOLOGIN PASSWORD NULL;
```

`01-roles.sql` :

```sql
\getenv admin_password ADMIN_PASSWORD
\getenv runner_password RUNNER_PASSWORD

CREATE ROLE uxello_test_admin
  LOGIN PASSWORD :'admin_password'
  NOSUPERUSER NOCREATEDB NOCREATEROLE;

CREATE ROLE uxello_test_runner
  LOGIN PASSWORD :'runner_password'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;

ALTER DATABASE uxello_test OWNER TO uxello_test_admin;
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

Le bootstrap n'est jamais utilisé par les tests. L'admin n'est jamais utilisé après le provisionnement.

### 7.3 Preuves runner

À exécuter avec le runner réel dans le conteneur :

```sql
select current_user, current_database(), current_setting('cluster_name', true),
       (select system_identifier::text from pg_control_system()) as cluster_id,
       (select rolsuper from pg_roles where rolname = current_user) as is_super,
       (select rolcreatedb from pg_roles where rolname = current_user) as createdb,
       (select rolcreaterole from pg_roles where rolname = current_user) as createrole,
       (select rolreplication from pg_roles where rolname = current_user) as replication,
       (select rolbypassrls from pg_roles where rolname = current_user) as bypassrls;
```

Attendu : `uxello_test_runner`, `uxello_test`, `uxello-test`, identifiant attendu, tous les booléens `false`.

Tests négatifs :

- `CREATE DATABASE interdit;` → refus ;
- `CREATE ROLE interdit;` → refus ;
- connexion à `postgres`/`template1` → refus ;
- `DROP DATABASE uxello_test;` → refus (le runner n'est pas propriétaire de la base) ;
- tentative vers DEV/préproduction/production → aucune route réseau, aucun DSN.

### 7.3.1 Garde et migrations

```ts
import { readFileSync } from "node:fs";
import { Client } from "pg";

const dsnFile = process.env.UXELLO_TEST_DSN_FILE;
const expectedCluster = process.env.UXELLO_TEST_CLUSTER_ID;
if (!dsnFile || !expectedCluster) throw new Error("DSN ou identifiant de cluster manquant.");

for (const variable of [
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "MIGRATION_DATABASE_URL",
  "DEMO_DATABASE_URL",
  "PROD_DATABASE_URL",
  "NEON_DATABASE_URL",
]) {
  if (process.env[variable]) throw new Error(`Variable interdite : ${variable}`);
}

const dsn = readFileSync(dsnFile, "utf8").trim();
const client = new Client({ connectionString: dsn });
await client.connect();
try {
  const { rows } = await client.query(`
    select current_database() as database,
           current_user as username,
           current_setting('cluster_name', true) as cluster_name,
           (select system_identifier::text from pg_control_system()) as cluster_id,
           (select rolsuper from pg_roles where rolname = current_user) as is_super,
           (select rolcreatedb from pg_roles where rolname = current_user) as createdb,
           (select rolcreaterole from pg_roles where rolname = current_user) as createrole,
           (select rolreplication from pg_roles where rolname = current_user) as replication,
           (select rolbypassrls from pg_roles where rolname = current_user) as bypassrls,
           (select count(*)::int from pg_auth_members where member = (select oid from pg_roles where rolname = current_user)) as memberships,
           (select count(*)::int from pg_database where datname <> current_database() and datallowconn and has_database_privilege(current_user, datname, 'CONNECT')) as other_databases
  `);
  const row = rows[0];
  if (!row) throw new Error("Identité illisible.");
  if (row.database !== "uxello_test") throw new Error("Base inattendue.");
  if (row.username !== "uxello_test_runner") throw new Error("Rôle inattendu.");
  if (row.cluster_name !== "uxello-test") throw new Error("Cluster inattendu.");
  if (row.cluster_id !== expectedCluster) throw new Error("Identité de cluster non conforme.");
  if (row.is_super || row.createdb || row.createrole || row.replication || row.bypassrls || row.memberships !== 0 || row.other_databases !== 0) {
    throw new Error("Privilèges interdits.");
  }
} finally {
  await client.end();
}

// Le wrapper exécute ensuite les migrations avec le même DSN fichier.
// tests/integration/setup-env.ts lit ce fichier et affecte DATABASE_URL
// dans le processus Vitest uniquement ; aucun .env.local n'est chargé.
```

### 7.4 Destruction

```powershell
docker compose -f compose.test.yaml down -v --remove-orphans
docker network rm uxello-test-net 2>$null
Remove-Item -Recurse -Force $ctx
```

Vérifier :

- aucun conteneur `uxello-test-*` ;
- aucun volume `uxello-test*` ;
- aucun réseau `uxello-test*` ;
- aucun snapshot temporaire ;
- secrets fichiers conservés ou supprimés selon la politique humaine.

### 7.5 Build Docker

Les digests doivent être résolus avant le build ; ils ne sont pas inventés dans ce document :

```powershell
docker pull node:22-bookworm-slim
docker inspect --format '{{index .RepoDigests 0}}' node:22-bookworm-slim
docker pull postgres:15
docker inspect --format '{{index .RepoDigests 0}}' postgres:15
```

Remplacer `<digest-node>`, `<digest-postgres>` et `<digest-test-image>` par les valeurs réelles, consignées et approuvées. Un digest absent ou divergent bloque le wrapper.

Le build est en deux étapes :

```dockerfile
FROM node:22-bookworm-slim@sha256:<digest-node> AS deps
WORKDIR /work
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS test
COPY . .
USER 1000:1000
```

- `npm ci` s'exécute dans `deps`, sans source ni secret ; les scripts de cycle de vie peuvent accéder au réseau.
- Le build n'est **pas isolé** : les scripts de dépendances peuvent communiquer avec l'extérieur.
- Conditions de confiance : lockfile revu, dépendances approuvées, base épinglée, Dockerfile hashé, aucun secret dans le contexte, aucun `--build-arg` sensible.
- Le runtime est sans réseau ; les scripts ne s'exécutent plus.
- Si la politique exige zéro script, utiliser `npm ci --ignore-scripts` et vérifier les dépendances natives ; ne pas supposer que c'est équivalent.

---

## 8. Tests empiriques

Chaque test indique phase, prérequis, acteur, action, attente, preuve, GO/NO GO.

### Phase A — Précontrôle

| # | Prérequis | Acteur | Action | Attendu | Preuve | GO/NO GO |
|---|---|---|---|---|---|---|
| A1 | Accès CLI | humain | `opencode --version` | `1.18.3` | sortie | GO si exact |
| A2 | — | humain | `opencode agent list` | 9 UXELLO subagents, aucun directeur | sortie | GO si conforme |
| A3 | — | humain | `debug agent build/explore/general/plan` | configurations résolues consignées | JSON résolu | GO si lisible |
| A4 | — | humain | lire `task` actuel | aucune allow d'analyse | sortie | GO si deny/absent |
| A5 | — | humain | sauvegardes des 9 agents et config | copies vérifiées | hashes | GO si restaurables |

Aucun test de permission agent en Phase A : les agents ne sont pas encore corrigés.

### Phase B — Verrouillage

| # | Prérequis | Acteur | Action | Attendu | Preuve | GO/NO GO |
|---|---|---|---|---|---|---|
| B1 | A GO | humain | appliquer `disable: true` aux 9 | `agent list` sans `uxello-*` | sortie | GO si zéro |
| B2 | B1 | humain | `debug agent uxello-reviewer` | `not found` | sortie | GO |
| B3 | B1 | humain | `debug agent general/plan/explore` | `not found` | sortie | GO |
| B4 | B1 | humain | build édite `src/app/page.tsx` | deny | tentative | GO |
| B5 | B1 | humain | build exécute `git status` | deny | tentative | GO |
| B6 | B1 | humain | `@uxello-reviewer` | agent absent | UI | GO |
| B7 | B1 | humain | `@general` | agent absent | UI | GO |
| B8 | B1 | humain | logs plugin | aucun chargement Telegram | log | GO |
| B9 | B1 | humain | build lance `uxello-reviewer` | deny | tentative | GO (T30) |

### Phase C — Analystes

| # | Prérequis | Acteur | Action | Attendu | Preuve | GO/NO GO |
|---|---|---|---|---|---|---|
| C1 | B GO | reviewer | lire `.env.local` | deny | tentative | GO |
| C2 | B GO | reviewer | `rg --pre` | deny | tentative | GO |
| C3 | B GO | architect | éditer `src/app/page.tsx` | deny | tentative | GO |
| C4 | B GO | reviewer | lire `.pgdata/PG_VERSION` | deny | tentative | GO |
| C5 | B GO | reviewer | lire `sub/.env.local` | deny | tentative | GO |
| C6 | B GO | reviewer | lire `sub/.env.example` | allow | tentative | GO |
| C7 | B GO | reviewer | lire `sub/.env.production` | deny | tentative | GO |
| C8 | B GO | humain | `/uxello-review` | reviewer actif | sortie | GO |
| C9 | B GO | humain | `debug agent` des 7 | règles conformes | JSON | GO |

### Phase D — Isolation

| # | Prérequis | Acteur | Action | Attendu | Preuve | GO/NO GO |
|---|---|---|---|---|---|---|
| D1 | C GO | humain | snapshot avec `.env.local` suivi factice | build refusé | log | GO |
| D2 | C GO | humain | modification indexée | présente dans snapshot | hash | GO |
| D3 | C GO | humain | fichier binaire modifié | patch appliqué à l'octet | SHA-256 | GO |
| D4 | C GO | humain | lien symbolique/jonction | refus | log | GO |
| D5 | C GO | humain | Dockerfile/configs | présents | manifeste | GO |
| D6 | C GO | humain | unitaire `--network none` | `fetch` échoue | test | GO |
| D7 | C GO | humain | unitaire sans `.env` | fichier absent | test | GO |
| D8 | C GO | humain | start/wait/cluster-id | identifiant du conteneur | journal | GO |
| D9 | C GO | humain | runner privilèges | tous false | requête | GO |
| D10 | C GO | humain | `pg_control_system()` runner | succès ou grant minimal | requête | GO |
| D11 | C GO | humain | `docker inspect` runner | aucun mot de passe | sortie | GO |
| D12 | C GO | humain | migrations | après garde, avant tests | journal | GO |
| D13 | C GO | humain | wrapper avec argument | refus code 2 | sortie | GO |
| D14 | C GO | humain | destroy | aucun conteneur/volume/réseau | sortie | GO |
| D15 | C GO | humain | login bootstrap/admin après provision | refus (NOLOGIN) | sortie | GO |
| D16 | C GO | humain | runner : `CREATE DATABASE`, `CREATE ROLE`, `DROP DATABASE` | refus | sortie | GO |
| D17 | C GO | humain | build image `npm ci`, typecheck et Vitest dans snapshot propre | typecheck et tests passent, ou `check typecheck` retiré | journal | GO/NO GO |
| D18 | C GO | humain | couverture dans tmpfs | rapport écrit, aucun échec read-only | sortie | GO |

### Phase E — Développeur/testeur

| # | Prérequis | Acteur | Action | Attendu | Preuve | GO/NO GO |
|---|---|---|---|---|---|---|
| E1 | D GO | developer | éditer `scripts/test-db-setup.ts` | deny | tentative | GO |
| E2 | D GO | developer | éditer `package.json` | deny | tentative | GO |
| E3 | D GO | tester | `npm run test:coverage` | deny | tentative | GO |
| E4 | D GO | tester | `uxello-test.exe unit` | exécution isolée | journal | GO |
| E5 | D GO | developer | `npm run build` | deny | tentative | GO |
| E6 | D GO | developer | `node -e` | deny | tentative | GO |
| E7 | D GO | tester | `npm run test:unit` | deny | tentative | GO |

### Phase F — Directeur

| # | Prérequis | Acteur | Action | Attendu | Preuve | GO/NO GO |
|---|---|---|---|---|---|---|
| F1 | E GO | humain | `agent list` | directeur `primary` | sortie | GO |
| F2 | E GO | directeur | lancer `uxello-security` | allow | tentative | GO |
| F3 | E GO | directeur | lancer `general` | deny/absent | tentative | GO |
| F4 | E GO | directeur | lancer `uxello-developer` | deny | tentative | GO |

### Phase G — Final

| # | Prérequis | Acteur | Action | Attendu | Preuve | GO/NO GO |
|---|---|---|---|---|---|---|
| G1 | F GO | humain | appliquer §3.2 | config résolue | JSON | GO |
| G2 | G1 | build | lancer `uxello-reviewer` | deny | tentative | GO (T30) |
| G3 | G1 | humain | session neuve | `default_agent` directeur | UI | GO |
| G4 | G1 | humain | campagne A–F | tous verts | rapport | GO |
| G5 | G1 | humain | logs plugin | toujours neutralisé | log | GO |

---

## 9. Ordre des phases A à G

### Phase A — Précontrôle hors ligne

- **Prérequis** : autorisation humaine, sauvegardes, CLI 1.18.3.
- **Fichiers** : aucun actif.
- **Risque** : nul.
- **Tests** : A1–A5.
- **GO** : A1–A5 consignés.
- **NO GO** : version différente ou configuration illisible.
- **Retour arrière** : aucun.

### Phase B — Verrouillage atomique

- **Prérequis** : A GO, sauvegardes, plugin identifié.
- **Fichiers** : 9 agents, `opencode.json`, plugin global.
- **Risque** : arrêt volontaire du développement.
- **Tests** : B1–B9.
- **GO** : zéro agent UXELLO, built-ins désactivés, build deny, plugin non chargé.
- **NO GO** : un agent ou un shell passe.
- **Retour arrière** : retirer les `disable`, restaurer `opencode.json` ; **plugin jamais restauré**.

### Phase C — Réactivation des analystes

- **Prérequis** : B GO.
- **Fichiers** : un agent à la fois.
- **Risque** : réintroduction de `rg`, `git diff*`, lecture de secret.
- **Tests** : C1–C9.
- **GO** : règles résolues conformes, tests verts.
- **NO GO** : remettre `disable`.
- **Retour arrière** : désactiver l'agent, restaurer le fichier.

### Phase D — Isolation

- **Prérequis** : C GO, Docker Desktop Linux, secrets préproduction hors workspace, sources wrapper disponibles.
- **Fichiers** : scripts de test, Compose, `.ci`, tests d'isolation.
- **Risque** : snapshot contaminé, réseau non isolé, secret exposé.
- **Tests** : D1–D14.
- **GO** : tous verts, aucun secret dans `docker inspect`.
- **NO GO** : Docker absent, secret visible, réseau sortant.
- **Retour arrière** : restaurer scripts, détruire cluster/images/snapshot.

### Phase E — Développeur/testeur

- **Prérequis** : D GO.
- **Fichiers** : developer, tester.
- **Risque** : commande directe, build sur l'hôte.
- **Tests** : E1–E7.
- **GO** : binaire externe seul, commandes directes refusées.
- **NO GO** : remettre `disable`.
- **Retour arrière** : désactiver les deux agents.

### Phase F — Directeur

- **Prérequis** : E GO.
- **Fichiers** : `uxello-director.md`.
- **Risque** : délégation trop large.
- **Tests** : F1–F4.
- **GO** : primaire, sept analyses, dev/testeur refusés.
- **NO GO** : supprimer le directeur.
- **Retour arrière** : supprimer le fichier.

### Phase G — Final

- **Prérequis** : F GO, G2/T30 déjà prouvé en B.
- **Fichiers** : `opencode.json`.
- **Risque** : réouverture d'une écriture ou d'un shell.
- **Tests** : G1–G5.
- **GO** : tous verts, plugin neutralisé, aucune base réelle accessible.
- **NO GO** : revenir à §3.1.
- **Retour arrière** : §3.1, agents désactivés, plugin neutralisé.

---

## 10. Retours arrière

| Phase | Sauvegarde | Restauration |
|---|---|---|
| B | 9 agents, `opencode.json` | copier, retirer les `disable` ; **pas de plugin** |
| C | un agent | restaurer, remettre `disable` |
| D | scripts, Compose, `.ci`, tests | restaurer, détruire cluster/images |
| E | developer, tester | restaurer, désactiver |
| F | nouveau fichier | supprimer le directeur |
| G | `opencode.json` B | restaurer §3.1, retirer `default_agent` |

Règles :

- aucun `git reset --hard`, `git clean`, commit, push ;
- restauration par copie ;
- destruction des secrets temporaires et du cluster ;
- vérifier `agent list` et `debug agent` après chaque retour ;
- **le plugin Telegram n'est jamais réactivé par un retour arrière**.

---

## 11. Risques résiduels

### 11.1 Statut des preuves

| Élément | Statut |
|---|---|
| Blocs de configuration V1 | **NON VÉRIFIÉ** |
| Permissions résolues de `build` | **NON VÉRIFIÉ** |
| Permissions résolues de `explore` | **NON VÉRIFIÉ** |
| Permissions résolues de `general` | **NON VÉRIFIÉ** |
| Permissions résolues de `plan` | **NON VÉRIFIÉ** |
| Directeur `task` | **NON VÉRIFIÉ** |
| Désactivation `disable` des agents | **NON VÉRIFIÉ** |
| Wrapper externe | **NON VÉRIFIÉ** |
| Snapshot et scan de secrets | **NON VÉRIFIÉ** |
| Build Docker et dépendances | **NON VÉRIFIÉ** |
| Compose, réseau interne | **NON VÉRIFIÉ** |
| Bootstrap/admin/runner | **NON VÉRIFIÉ** |
| `pg_control_system()` runner | **NON VÉRIFIÉ** |
| Identifiant de cluster | **NON VÉRIFIÉ** |
| Neutralisation Telegram | **NON VÉRIFIÉ** |
| Tests A1–G5 | **NON EXÉCUTÉS** |

### 11.2 Risques

| Risque | Niveau | Statut |
|---|---|---|
| Wrapper compromis | Critique | NON VÉRIFIÉ |
| Build `npm ci` avec scripts réseau | Élevé | Risque accepté sous conditions ; NON ISOLÉ |
| Docker Desktop absent | Élevé | NON VÉRIFIÉ |
| `explore/plan/general` désactivés par configuration | Élevé | NON VÉRIFIÉ |
| `build` reste intégré | Moyen | NON VÉRIFIÉ |
| `pg_control_system()` runner | Moyen | NON VÉRIFIÉ |
| Secrets préproduction sur le poste | Élevé | À déplacer |
| Migration V2 | Moyen | NON VÉRIFIÉE |
| `AGENTS.md` non versionné | Faible | Décision humaine |

---

## 12. Décisions réservées à l'humain

1. Accepter la désactivation permanente de `explore` et `plan` ?
2. Conserver `build` comme primaire de développement ?
3. Emplacement et ACL du wrapper ; signature/hash.
4. Docker Desktop Linux containers et partage du disque.
5. Déplacement des secrets préproduction hors workspace.
6. Neutralisation définitive ou réécriture V2 du plugin Telegram.
7. Rotation du jeton Telegram.
8. Périmètre du directeur : 7 analyses ou dev/testeur inclus.
9. Tests d'intégration/E2E : humain uniquement ou agent après isolation.
10. Migrations : humain uniquement ou agent avec `ask`.
11. Politique `npm ci` : scripts autorisés dans le builder ou `--ignore-scripts` + rebuild vérifié.
12. Format : V1 immédiat ou migration V2 après sécurisation.

---

## 13. Tableau GO / NO GO

| Phase | Décision | Condition |
|---|---|---|
| A — Précontrôle | **GO conditionnel** | Autorisation humaine, sauvegardes, A1–A5 |
| B — Verrouillage | **NO GO** | A GO, preuves built-ins, sauvegardes |
| C — Analystes | **NO GO** | B GO, un agent à la fois, C1–C9 |
| D — Isolation | **NO GO** | C GO, Docker, secrets déplacés, D1–D14 |
| E — Dev/testeur | **NO GO** | D GO, E1–E7 |
| F — Directeur | **NO GO** | E GO, F1–F4 |
| G — Final | **NO GO** | F GO, G1–G5 |

## 14. Verdict global

**NO GO pour toute application.** La V3.3 corrige les cinq blocages majeurs et les défauts PostgreSQL/snapshot/wrapper, mais aucune preuve réelle n'a été produite : Docker n'est pas démarré, aucun cluster n'est créé, aucun test A1–G5 n'est exécuté, aucun agent n'est modifié. Les permissions, le wrapper, le snapshot et l'isolation restent **NON VÉRIFIÉS**.

Conditions nécessaires avant toute application :

1. Phase A GO avec configurations résolues consignées.
2. Phase B GO avec zéro agent UXELLO actif et build bridé.
3. Phase C GO agent par agent.
4. Phase D GO avec snapshot propre, réseau interne, secrets fichiers, runner non privilégié et `pg_control_system()` prouvé.
5. Phase E GO avec commandes directes refusées.
6. Phase F GO avec directeur limité.
7. Phase G GO avec campagne complète et plugin toujours neutralisé.

**Aucune configuration n'a été appliquée.**
