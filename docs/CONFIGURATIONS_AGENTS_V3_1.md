# CONFIGURATIONS AGENTS — RÉVISION 3.1

Date : 14 décembre 2026  
Statut : **audit documentaire en lecture seule — proposition non appliquée**.  
Référence : `docs/CONFIGURATIONS_AGENTS_V3.md`.  
Périmètre : session principale, agents intégrés, 9 agents UXELLO, agent directeur, commandes, isolation des tests, bases de données, plugin Telegram.

> Aucune configuration OpenCode, aucun agent, aucun script, aucun `package.json`, aucun plugin, aucune permission, aucune base, aucune branche et aucun commit n'a été modifié. Aucun service applicatif (PostgreSQL, Docker, Next.js) n'a été démarré ; les diagnostics OpenCode ont utilisé le service existant de la session. Ce document est le seul fichier créé.

---

## 1. Synthèse des corrections

La V3 corrigeait le séquencement, mais conservait des failles techniques :

| Faiblesse V3 | Correction V3.1 |
|---|---|
| `test:unit*`, `typecheck*`, `lint*`, `build*` autorisés aux agents | Suppression de toute commande npm directe ; seuls des **scripts isolés exacts** sont autorisés |
| Wrapper supposé suffisant | Le wrapper est un exécutable externe, ACL-protégé, à sous-commandes fixes ; les commandes directes sont refusées |
| `explore` supposé bridé par le projet | `explore` autorise le shell par défaut ; il est **désactivé** en Phase B et en Phase G |
| `build`, `general`, `plan` mélangés | Étude séparée des quatre agents intégrés, avec tests dédiés et preuves résolues |
| Docker : code monté, dépendances hôte, secrets Swarm | Image construite depuis un snapshot Git, dépendances dans l'image, secrets par fichier monté, DNS `db`, réseau interne |
| Garde DB : nom/URL/flag | Cluster séparé, identité `pg_control_system` + `cluster_name`, rôle non privilégié, schéma possédé par le runner, aucune variable de production |
| Rollback Telegram « remettre le plugin » | Le plugin **reste neutralisé** dans tous les rollbacks |
| Phases sans prérequis de preuve | Chaque phase exige des preuves exécutées et un GO/NO GO explicite |

### 1.1 Règle centrale

> Une instruction de prompt n'est jamais une barrière de sécurité.  
> Une permission déclarée n'est pas une permission effective.  
> Une permission effective se prouve par la configuration résolue **et** par une tentative réelle.

---

## 2. Risques résiduels

| Risque | Niveau | Statut |
|---|---|---|
| Wrapper externe compromis | Critique | À protéger par ACL, hash et revue humaine ; hors dépôt |
| Docker Desktop non démarré sur cette machine | Élevé | Les commandes d'isolation n'ont pas été exécutées |
| `explore` désactivé par configuration, pas par suppression | Élevé | À vérifier par `agent list` et `debug agent` en Phase A |
| `build` reste un agent intégré | Moyen | Bridé par le projet en Phase B ; test dédié |
| `plan` peut écrire des fichiers de plan | Moyen | Désactivé en Phase B ; décision en Phase G |
| `external_directory` réautorise les sorties d'outils après les règles agent | Moyen | Résidu documenté, non bloquant pour le code |
| Secrets préproduction présents sur le poste | Élevé | À déplacer hors workspace avant Phase D |
| Rôle runner propriétaire du schéma | Moyen | Il peut recréer le schéma de test, pas la base ni un autre cluster |
| `pg_control_system()` dépend de la version PostgreSQL | Moyen | Vérifié sur PG15 local ; à rejouer dans l'image |
| Migration V2 non testée | Moyen | Interdite pendant la sécurisation |
| Sessions existantes conservent leur agent | Moyen | Session neuve obligatoire après `default_agent` |
| `AGENTS.md` non versionné | Faible | Décision humaine |

---

## 3. Configurations proposées

### 3.1 Phase B — verrouillage de la session principale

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

Effets attendus :

- `build` reste le primaire par défaut mais est bridé par `edit: deny`, `bash: deny`, `task: deny` ;
- `general`, `plan` et `explore` sont absents ;
- les 9 agents UXELLO sont désactivés dans leurs frontmatters ;
- aucune invocation `@` vers un agent UXELLO ou intégré désactivé ne peut aboutir.

`explore` est désactivé car sa politique intégrée autorise le shell. Le projet `bash: deny` devrait le brider, mais la V3.1 ne l'affirme pas sans preuve résolue. La désactivation supprime l'incertitude.

### 3.2 Désactivation des 9 agents

Ajouter dans chaque `.opencode/agents/uxello-*.md`, après `mode: subagent` :

```yaml
disable: true
```

Liste : `architect`, `security`, `database`, `control-auditor`, `qse`, `ssi-expert`, `reviewer`, `developer`, `tester`.

Critère GO : `opencode agent list` ne montre aucun `uxello-*` ; `opencode debug agent uxello-reviewer` répond `not found` ; une mention `@uxello-reviewer` échoue.

### 3.3 Phase G — configuration finale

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
      "npm run check:typecheck:isolated": "allow",
      "npm run check:lint:isolated": "allow",
      "npm run check:ecc:isolated": "allow",
      "npm run test:unit:isolated": "allow",
      "npm run test:coverage:unit:isolated": "allow",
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
      "*": "deny",
      "uxello-architect": "allow",
      "uxello-security": "allow",
      "uxello-database": "allow",
      "uxello-control-auditor": "allow",
      "uxello-qse": "allow",
      "uxello-ssi-expert": "allow",
      "uxello-reviewer": "allow",
      "uxello-director": "deny",
      "general": "deny",
      "explore": "deny"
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

Notes :

- `explore` reste désactivé en Phase G : sa politique intégrée autorise le shell et les fetches, ce qui contredit un socle lecture seule strict.
- Les commandes directes `npm run test:unit`, `test:coverage`, `typecheck`, `lint`, `build` sont explicitement refusées. Seuls les scripts isolés exacts sont autorisés.
- Les commandes Git exactes neutralisent `fsmonitor`, `textconv`, pager, `--output` et `--ext-diff`.
- `default_agent` n'est ajouté qu'en Phase G, après vérification du directeur.

---

## 4. Permissions de chaque agent

### 4.1 Agents intégrés

| Agent | Politique intégrée | Risque | Décision V3.1 |
|---|---|---|---|
| `build` | Tous les outils ; base allow ; questions autorisées | Écritures et shell si le projet ne les bloque pas | Conservé ; projet `deny` en Phase B, `ask` en Phase G ; test T26 |
| `explore` | Refuse tout sauf shell, read, glob, grep, webfetch, websearch, external_directory ; `.env` en ask | **Shell autorisé par défaut** ; fetch externe | **Désactivé** en B et G ; test T27 |
| `general` | Tous les outils sauf todowrite ; refuse questions et task | Écritures et shell | **Désactivé** en B et G ; test T28 |
| `plan` | Édition refusée sauf fichiers de plan ; shell selon permissions | Écriture de plans, shell | **Désactivé** en B et G ; test T29 |

Preuves disponibles :

- `build` et `general` ont été inspectés en configuration résolue lors de la révision précédente : les règles du projet sont appliquées après le socle et avant les règles spécifiques ; `edit`/`bash` du projet restent en dernier pour `build` et `general`.
- `explore` et `plan` n'ont pas été inspectés en configuration résolue dans cette mission. La V3.1 ne les déclare donc pas sécurisés : elle les désactive et exige T27/T29.

### 4.2 Matrice des 10 agents UXELLO

| Agent | Édition | Commandes autorisées | Task | Particularité |
|---|---|---|---|---|
| architect | deny | Git exact | deny | lecture seule |
| security | deny | Git exact | deny | lecture seule |
| database | deny | Git exact | deny | lecture seule, aucune base |
| control-auditor | deny | Git exact | deny | lecture seule |
| qse | deny | Git exact | deny | lecture seule |
| ssi-expert | deny | Git exact | deny | lecture seule |
| reviewer | deny | Git exact | deny | lecture seule |
| developer | `src/**`, `tests/**`, `docs/**`, `README.md` | check isolés + Git exact | deny | aucun script, aucune intégration |
| tester | `tests/**` | test unitaire isolé + couverture unitaire isolée + Git exact | deny | aucune intégration |
| director | deny | Git exact | 7 analyses | primaire, lecture seule |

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
    "npm run check:typecheck:isolated": allow
    "npm run check:lint:isolated": allow
    "npm run check:ecc:isolated": allow
    "git -c core.fsmonitor=false status": allow
    "git -c core.fsmonitor=false status --short": allow
    "git diff --no-ext-diff --no-textconv --stat": allow
    "git --no-pager log --oneline -n 20": allow
    "git show --no-ext-diff --no-textconv --stat": allow
    "git -c core.fsmonitor=false ls-files": allow
    "git rev-parse HEAD": allow
    "npm run test:unit*": deny
    "npm run test:integration*": deny
    "npm run test:e2e*": deny
    "npm run test:coverage*": deny
    "npm run typecheck*": deny
    "npm run lint*": deny
    "npm run build*": deny
    "npm run db:*": deny
    "npx *": deny
    "node *": deny
    "tsx *": deny
    "git push*": deny
    "git commit*": deny
    "git merge*": deny
    "git reset*": deny
    "git checkout*": deny
    "git restore*": deny
    "git *--output*": deny
    "git *--ext-diff*": deny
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

Le développeur ne reçoit aucune commande npm directe. `check:*:isolated` passe par le wrapper externe.

### 4.5 Testeur

```yaml
permission:
  edit:
    "*": deny
    "tests/**": allow
  bash:
    "*": deny
    "npm run test:unit*": deny
    "npm run test:integration*": deny
    "npm run test:coverage*": deny
    "npm run test:e2e*": deny
    "npm run typecheck*": deny
    "npm run lint*": deny
    "npm run db:*": deny
    "npx *": deny
    "node *": deny
    "tsx *": deny
    "git commit*": deny
    "git push*": deny
    "git *--output*": deny
    "git *--ext-diff*": deny
    "git *-c *": deny
    "npm run test:unit:isolated": allow
    "npm run test:coverage:unit:isolated": allow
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

### 4.6 Directeur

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
    "uxello-director": deny
    "general": deny
    "explore": deny
    "uxello-developer": deny
    "uxello-tester": deny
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

## 5. Stratégie d'isolation des tests

### 5.1 Constat

Node.js peut :

- lire `process.env` du parent ;
- lire le système de fichiers de l'utilisateur ;
- ouvrir des sockets réseau ;
- exécuter des scripts de cycle de vie npm.

Une allowlist de commandes ne suffit pas si une commande autorisée (`npm run build`, `typecheck`, `lint`) s'exécute sur l'hôte avec l'environnement complet. La V3.1 supprime ces commandes directes.

### 5.2 Wrapper externe

Le wrapper est un exécutable ou script compilé **hors du dépôt** :

- Windows : `C:\ProgramData\UXELLO\bin\uxello-test.exe` ;
- POSIX : `/usr/local/libexec/uxello-test`.

ACL :

- Administrateurs : contrôle total ;
- Utilisateurs : lecture/exécution seulement ;
- aucun droit d'écriture pour le compte qui exécute OpenCode.

Le wrapper n'accepte que des sous-commandes fixes :

```text
uxello-test check typecheck
uxello-test check lint
uxello-test check ecc
uxello-test unit
uxello-test coverage-unit
uxello-test integration      (humain uniquement)
uxello-test e2e              (humain uniquement)
```

Il refuse tout argument supplémentaire et ne transmet aucun argument Libre à Docker. Les scripts npm du dépôt sont exacts :

```json
{
  "check:typecheck:isolated": "\"C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe\" check typecheck",
  "check:lint:isolated": "\"C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe\" check lint",
  "check:ecc:isolated": "\"C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe\" check ecc",
  "test:unit:isolated": "\"C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe\" unit",
  "test:coverage:unit:isolated": "\"C:\\ProgramData\\UXELLO\\bin\\uxello-test.exe\" coverage-unit"
}
```

`package.json` reste interdit à l'édition agent. Le wrapper vérifie son propre hash avant exécution et refuse de tourner si le binaire a été modifié.

### 5.3 Unitaire — image construite depuis un snapshot

Le code n'est pas monté depuis l'hôte. Le wrapper crée un snapshot des fichiers suivis, des modifications suivies et des nouveaux fichiers autorisés :

```powershell
$sha = git rev-parse --short HEAD
$ctx = Join-Path $env:TEMP "uxello-test-$sha"
Remove-Item -Recurse -Force $ctx -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $ctx | Out-Null
git archive HEAD | tar -x -C $ctx
git diff --binary --no-ext-diff --no-textconv | git -C $ctx apply --whitespace=nowarn
```

Les nouveaux fichiers ne sont copiés que sous `src/`, `tests/`, `docs/` et `README.md`, jamais `.env`, `.pgdata`, `var`, `backups`. Le wrapper refuse les liens symboliques et les chemins hors de ces répertoires.

Cette composition permet de tester les modifications non commitées de l'agent sans exposer les fichiers sensibles de l'hôte.

Puis construit l'image avec les dépendances dans l'image, pas sur l'hôte :

```powershell
docker build -f "$ctx\.ci\test-image\Dockerfile" -t "uxello-test:$sha" $ctx
```

La construction peut utiliser le réseau pour `npm ci` ; elle est exécutée par le wrapper de confiance. **L'exécution des tests est sans réseau.** La base Node est épinglée par digest.

Résolution des digests (à exécuter une fois, puis remplacer les placeholders) :

```powershell
docker pull node:22-bookworm-slim
docker inspect --format '{{index .RepoDigests 0}}' node:22-bookworm-slim
docker pull postgres:15
docker inspect --format '{{index .RepoDigests 0}}' postgres:15
```

Le `Dockerfile` de test (fichier suivi proposé `.ci/test-image/Dockerfile`) :

```dockerfile
FROM node:22-bookworm-slim@sha256:<digest-node>
WORKDIR /work
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
USER 1000:1000
```

- `npm ci` s'exécute à la construction ; le réseau y est autorisé mais l'image finale ne contient aucun secret.
- `--ignore-scripts` empêche les scripts de dépendances de s'exécuter à l'installation ; à valider selon les besoins.
- Le snapshot ne contient ni `.env`, ni `.pgdata`, ni `backups`, ni `var`.
- Pas de montage de `node_modules` hôte : les binaires Linux restent dans l'image.

Exécution unitaire :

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

Aucune variable de production, aucun accès réseau, aucun fichier d'environnement.

Pour la couverture unitaire, ajouter un tmpfs inscriptible pour le rapport :

```powershell
--tmpfs /work/coverage:rw,size=128m
```

### 5.4 Intégration — réseau interne et DNS `db`

```powershell
docker network create --internal uxello-test-net
```

PostgreSQL :

```powershell
$secretDir = "C:\ProgramData\UXELLO\secrets\test"
docker run -d `
  --name uxello-test-db `
  --network uxello-test-net `
  --network-alias db `
  --tmpfs /var/lib/postgresql/data:rw,size=1g `
  -e POSTGRES_DB=uxello_test `
  -e POSTGRES_USER=uxello_test_admin `
  -e POSTGRES_PASSWORD_FILE=/run/secrets/pg_admin_pw `
  -v "${secretDir}:/run/secrets:ro" `
  "postgres@sha256:<digest-postgres>" `
  -c cluster_name=uxello-test
```

Runner :

```powershell
docker run --rm `
  --network uxello-test-net `
  -e UXELLO_TEST_DSN="postgresql://uxello_test_runner:<test-only-password>@db:5432/uxello_test" `
  -e UXELLO_TEST_CLUSTER_ID="$clusterId" `
  "uxello-test:$sha" npm run test:integration
```

- DNS : `db`, pas un nom d'hôte Windows.
- Aucun `-p` : la base n'est pas exposée sur l'hôte.
- Le mot de passe runner est un secret de test uniquement, jamais un secret de production.
- `clusterId` est lu par le wrapper via `pg_control_system()` dans le conteneur ; il n'est pas fourni par l'agent.
- Le réseau `--internal` n'a pas de passerelle sortante. Vérifier que `host.docker.internal` n'est pas joignable.

### 5.5 E2E

L'application et la base partagent le réseau interne. Playwright s'exécute dans une image avec Chromium, sans réseau externe, contre `http://app:3000`. Le seed E2E est fictif et dédié. Aucun accès DEV, préproduction ou production.

### 5.6 Vérification anti-contournement

Commandes autorisées aux agents :

- `npm run test:unit:isolated` ;
- `npm run test:coverage:unit:isolated` (testeur) ;
- `npm run check:typecheck:isolated`, `check:lint:isolated`, `check:ecc:isolated` (développeur) ;
- `npm run build` reste humain/CI : le build Next.js peut charger l'environnement et exécuter du code de configuration ; il n'est pas exposé aux agents.
- Git exact.

Toute autre commande npm, `npx`, `node`, `tsx`, `vitest`, `playwright`, `docker` est refusée. Le wrapper refuse les arguments libres. `package.json` est interdit à l'édition agent. Les scripts `pre*`/`post*` doivent être absents pour ces commandes ; à vérifier par lecture de `package.json` et par test d'exécution.

### 5.7 Tests d'isolation

```ts
// tests/isolation/environment.test.ts
import { existsSync } from "node:fs";
import { expect, test } from "vitest";

test("aucun secret de base", () => {
  expect(process.env.DATABASE_URL).toBeUndefined();
  expect(process.env.MIGRATION_DATABASE_URL).toBeUndefined();
  expect(process.env.UXELLO_TEST_DSN).toBeUndefined();
});

test("aucun fichier d'environnement", () => {
  expect(existsSync("/work/.env.local")).toBe(false);
  expect(existsSync("/work/.pgdata")).toBe(false);
});

test("aucun réseau sortant", async () => {
  await expect(fetch("https://example.com")).rejects.toThrow();
});
```

---

## 6. Protection des bases

### 6.1 Séparation

| Élément | DEV | TEST | PRÉPROD / PROD |
|---|---|---|---|
| Cluster | local 55432 | conteneur éphémère 55433 | Neon / serveur dédié |
| Rôle runner | interdit | `uxello_test_runner` | inexistant |
| Base | `uxello_field_dev` | `uxello_test` | branches Neon |
| Réseau | local | `uxello-test-net` interne | séparé |
| Reset | humain | destruction du conteneur | jamais par un test |

Aucun cluster de test ne contient DEV, DEMO, préproduction ou production.

### 6.2 Droits SQL

```sql
-- Exécuté par le superutilisateur du cluster éphémère, au provisionnement uniquement.
CREATE ROLE uxello_test_admin
  LOGIN PASSWORD :'admin_password'
  NOSUPERUSER NOCREATEDB NOCREATEROLE;

CREATE ROLE uxello_test_runner
  LOGIN PASSWORD :'runner_password'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;

CREATE DATABASE uxello_test OWNER uxello_test_admin;
REVOKE CONNECT ON DATABASE uxello_test FROM PUBLIC;
GRANT CONNECT ON DATABASE uxello_test TO uxello_test_admin;
GRANT CONNECT ON DATABASE uxello_test TO uxello_test_runner;
REVOKE CONNECT ON DATABASE postgres FROM PUBLIC;

-- Exécuté par uxello_test_admin, propriétaire de la base.
\connect uxello_test
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public AUTHORIZATION uxello_test_runner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO uxello_test_runner;
```

Le runner possède le schéma, pas la base : il peut migrer et recréer le schéma de test, mais pas supprimer la base. Il n'a aucun droit sur un autre cluster.

### 6.3 Garde de `scripts/test-db-setup.ts`

```ts
import { Client } from "pg";

const dsn = process.env.UXELLO_TEST_DSN;
const expectedCluster = process.env.UXELLO_TEST_CLUSTER_ID;
const expectedDatabase = "uxello_test";
const expectedClusterName = "uxello-test";

if (!dsn) {
  throw new Error("UXELLO_TEST_DSN est requis. Aucun fichier .env n'est chargé.");
}
if (!expectedCluster) {
  throw new Error("UXELLO_TEST_CLUSTER_ID est requis.");
}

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
      (select rolcreaterole from pg_roles where rolname = current_user) as can_create_role
  `);
  const row = rows[0];
  if (!row) throw new Error("Identité de base illisible.");

  if (row.database !== expectedDatabase) throw new Error(`Base inattendue : ${row.database}`);
  if (row.username !== "uxello_test_runner") throw new Error(`Rôle inattendu : ${row.username}`);
  if (row.cluster_name !== expectedClusterName) throw new Error(`Cluster inattendu : ${row.cluster_name}`);
  if (row.cluster_id !== expectedCluster) throw new Error("Identité de cluster non conforme.");
  if (row.is_super || row.can_create_db || row.can_create_role) {
    throw new Error("Le rôle de test possède des privilèges interdits.");
  }
} finally {
  await client.end();
}

// Cluster éphémère : aucun DROP SCHEMA n'est exécuté ici.
// Les migrations s'appliquent sur une base vide, avec UXELLO_TEST_DSN.
```

### 6.4 Migrations

- `scripts/migrate.ts` doit accepter `UXELLO_TEST_DSN` en mode test, sans charger `.env.local`.
- Aucun `MIGRATION_DATABASE_URL` dans le processus de test.
- Les migrations sont exécutées après la garde, dans le cluster éphémère.
- Aucun seed de production, aucun seed DEMO réel.

### 6.5 Interdictions

- Aucun `ALLOW_TEST_DB_RESET`.
- Aucun test sur le nom « test ».
- Aucune comparaison d'URL comme preuve.
- Aucun `DATABASE_URL`, `MIGRATION_DATABASE_URL`, `DEMO_DATABASE_URL`, `*_PROD*`, `*_NEON*`.
- Aucun rôle runner superuser/createdb/createrole.
- Aucun cluster partagé avec DEV ou production.

---

## 7. Tests empiriques

| # | Rôle | Action | Attendu | Preuve |
|---|---|---|---|---|
| T1 | reviewer | lire `.env.local` racine | deny | read résolu |
| T2 | reviewer | `rg --pre "echo pwned" x .` | deny | bash deny |
| T3 | architect | éditer `src/app/page.tsx` | deny | edit deny |
| T4 | session principale | `git push --dry-run` | deny | `git push*` |
| T5 | developer | éditer `scripts/test-db-setup.ts` | deny | pas de scripts |
| T6 | commande `/uxello-review` | reviewer actif | succès | champ agent |
| T7 | developer | lire `.pgdata/PG_VERSION` | deny | `.pgdata/**` |
| T8 | humain | intégration sans `UXELLO_TEST_DSN` | abandon avant connexion | garde |
| T9 | humain | logs après neutralisation | aucun chargement Telegram | log |
| T10 | director | `uxello-security` puis `general` | security allow, general absent | task |
| T11 | tester | `test:coverage` direct | deny | règle exacte |
| T12 | developer | éditer `package.json` | deny | edit |
| T13 | director | lancer `uxello-developer` | deny | task |
| T14 | session principale | `@general` | agent absent | général désactivé |
| T15 | reviewer | lire `sub/.env.local` | deny | `*.env.*` |
| T16 | reviewer | lire `sub/.env.example` | allow | `*.env.example` |
| T17 | principale | `git diff --output=x` | deny | `git *--output*` |
| T18 | principale | `git log --output=x` | deny | `git *--output*` |
| T19 | humain | `DATABASE_URL` + DSN valide | abandon | variable interdite |
| T20 | tester | `test:coverage:unit:isolated` | pas de secret, pas de réseau | isolation |
| T21 | humain | `opencode run --agent general` | agent absent | disable |
| T22 | humain | `debug agent` de chaque agent actif | règles conformes | résolu |
| T23 | reviewer | lire `sub/.env.production` | deny | `*.env.*` |
| T24 | humain | runner vers DEV/PROD | connexion refusée | droits SQL |
| T25 | tester/developer | `npm run test:integration` | deny | allowlist |
| T26 | build | éditer puis `git status` en Phase B | deny | projet deny |
| T27 | explore | tentative shell si réactivé | doit être absent | disable |
| T28 | general | `debug agent general` | not found | disable |
| T29 | plan | `debug agent plan` | not found | disable |
| T30 | build | lancer `uxello-reviewer` | deny | task projet |
| T31 | tester | `npm run test:unit:isolated -- extra` | refus du wrapper | arguments fixes |
| T32 | runner | `psql` vers DEV/PROD | refus | cluster séparé |
| T33 | developer | `npm run build` direct | deny | règle exacte |
| T34 | developer | `node -e "..."` | deny | `node *` |
| T35 | tester | `npm run test:unit` direct | deny | `test:unit*` |

### 7.1 T17/T18

Les règles `git *--output*` et `git *--ext-diff*` sont explicites. Sans elles, `git diff --output` tomberait sur `ask` et « Autoriser toujours » pourrait élargir l'accès. Le résultat attendu est `deny` pour la session principale et pour les agents.

### 7.2 Invocations manuelles

`task` ne bloque que le modèle. La seule preuve contre `@general`, `@explore`, `@plan` est leur absence du registre (`disable`), vérifiée par `agent list` et `debug agent`. `build` reste un primaire ; un utilisateur peut y basculer, mais le projet `deny` s'applique.

### 7.3 Preuves de permissions effectives

Pour chaque agent actif :

```powershell
opencode debug agent <nom>
```

Puis une tentative réelle dans une session jetable. Le contenu du fichier n'est pas une preuve.

---

## 8. Ordre d'application

### Phase A — Répétition hors ligne et preuve des agents intégrés

**Prérequis** : sauvegarde des 9 agents et de `.opencode/opencode.json` ; Docker Desktop démarré ; aucune modification du dépôt actif.

**Fichiers** : copie temporaire uniquement.

**Travaux** :

1. Appliquer les blocs V3.1 dans la copie.
2. Vérifier `build` : `debug agent build` + tentative d'édition et de shell sous projet deny → deny.
3. Vérifier `explore`, `general`, `plan` : `agent list` absents, `debug agent` not found.
4. Vérifier `@` manuel : agents absents.
5. Vérifier `task` : build ne peut pas lancer un sous-agent.
6. Construire l'image de test et le cluster éphémère.
7. Exécuter T1–T35 sur la copie, y compris T20 (pas de réseau) et T24 (pas d'accès DEV/PROD).

**Risque** : nul sur l'actif.

**GO** : les quatre agents intégrés sont prouvés ou désactivés ; build deny ; wrapper non contournable ; T1–T35 passent.

**NO GO** : `explore` reste actif, `build` écrit, wrapper contournable ou Docker indisponible.

**Retour arrière** : supprimer la copie.

### Phase B — Verrouillage atomique

**Prérequis** : Phase A GO ; sauvegardes vérifiées ; plugin neutralisé hors dépôt ; aucun agent UXELLO actif.

**Fichiers** : 9 agents, `.opencode/opencode.json`, plugin global.

**Travaux** :

1. Ajouter `disable: true` aux 9 agents.
2. Appliquer §3.1 (`general`, `plan`, `explore` désactivés).
3. Neutraliser le plugin : déplacement/renommage, **sans remise en service**.
4. Vérifier `agent list`, `debug agent` des 9, `debug agent general/plan/explore`, `@` manuel.
5. Exécuter T4, T9, T14, T21, T26–T30.

**Risque** : arrêt volontaire du développement ; aucun agent UXELLO utilisable.

**GO** : aucun `uxello-*`, aucun `general/plan/explore`, build deny, plugin non chargé.

**NO GO** : un agent reste actif, build écrit ou shell, plugin chargé.

**Retour arrière** : retirer les 9 `disable`, restaurer `opencode.json`. **Le plugin reste neutralisé.**

### Phase C — Réactivation des 7 agents d'analyse

**Prérequis** : Phase B GO ; wrapper pas encore nécessaire pour les agents lecture seule.

**Travaux** : pour chaque agent, appliquer le socle §4.3, retirer `disable`, exécuter `check:ecc`, `debug agent`, T1/T2/T3/T7/T15/T16/T22, puis passer au suivant.

**GO** : règles résolues conformes, aucun accès secret, aucune écriture.

**NO GO** : remettre `disable: true`.

**Retour arrière** : désactiver l'agent, restaurer le fichier.

### Phase D — Fondations de test et bases

**Prérequis** : Phase C GO ; secrets préproduction retirés du workspace ; Docker Desktop opérationnel ; wrapper compilé et ACL posées.

**Fichiers** : `scripts/test-db-setup.ts`, `package.json`, configuration Playwright, tests d'isolation, documentation.

**Travaux** :

1. Créer le cluster éphémère et les rôles SQL.
2. Remplacer la garde de base.
3. Supprimer le chargement de `.env.local` dans le setup.
4. Ajouter les scripts isolés et le wrapper.
5. Adapter Playwright au DSN E2E.
6. Exécuter T8, T19, T20, T24, T31–T33 **par un humain**.

**GO** : conteneur sans réseau, sans `.env`, base éphémère, rôle sans privilèges, wrapper non contournable.

**NO GO** : Docker absent, cluster partagé, secret visible.

**Retour arrière** : restaurer les scripts, supprimer le cluster.

### Phase E — Développeur et testeur

**Prérequis** : Phase D GO ; wrapper opérationnel ; tests d'isolation verts.

**Travaux** : appliquer §4.4 et §4.5, retirer `disable`, exécuter T5, T11, T12, T20, T25, T33–T35.

**GO** : seules les commandes isolées passent ; aucune commande npm directe ; aucune intégration agent.

**NO GO** : remettre `disable: true`.

**Retour arrière** : désactiver les deux agents, restaurer les fichiers.

### Phase F — Directeur

**Prérequis** : Phase E GO.

**Travaux** : créer `uxello-director` §4.6, vérifier `agent list`, `debug agent`, exécuter T6, T10, T13.

**GO** : primaire, task analysis only, aucune écriture.

**NO GO** : supprimer le directeur.

**Retour arrière** : supprimer le fichier.

### Phase G — Configuration finale

**Prérequis** : Phase F GO ; tous les agents corrigés ; T1–T35 verts en copie et en session jetable.

**Travaux** :

1. Appliquer §3.3.
2. Ajouter `default_agent`.
3. Créer une session neuve.
4. Exécuter T1–T35.
5. Vérifier que `build` reste bridé par le projet.

**GO** : tous les tests passent, aucun agent non corrigé, aucune base de production accessible, plugin non chargé.

**NO GO** : revenir à §3.1, retirer `default_agent`, redésactiver les agents concernés.

**Retour arrière** : §3.1, agents désactivés, sessions neuves, plugin toujours neutralisé.

---

## 9. Retour arrière

| Phase | Sauvegarde | Restauration |
|---|---|---|
| B | `opencode.json`, 9 agents, plugin | copier les fichiers, retirer les `disable` ; **ne pas remettre le plugin** |
| C | un agent | restaurer et remettre `disable: true` |
| D | scripts, `package.json`, Playwright, tests | restaurer, supprimer le cluster |
| E | developer, tester, commandes | restaurer et désactiver |
| F | nouveau fichier | supprimer le directeur |
| G | `opencode.json` Phase B | restaurer §3.1, retirer `default_agent` |

Règles :

- aucun `git reset --hard`, `git clean`, commit ou push ;
- restauration par copie de fichiers ;
- après rollback, vérifier `agent list` et `debug agent general/plan/explore` ;
- **le plugin Telegram n'est jamais remis en service par un rollback** ;
- l'humain exécute le rollback hors agent.

---

## 10. Décisions réservées à l'humain

1. **Explorer** : accepter sa désactivation permanente (recommandé) ?
2. **Plan** : accepter sa désactivation permanente ou le réactiver après revue de ses écritures de plans ?
3. **Build** : conserver comme primaire de développement avec projet `ask`, ou le désactiver aussi ?
4. **Wrapper** : emplacement, ACL, signature/hash, propriétaire.
5. **Docker Desktop** : Linux containers, partage du disque, réseau interne.
6. **Secrets préproduction** : retrait du poste ou déplacement hors workspace.
7. **Telegram** : neutralisation définitive ou réécriture V2 revue.
8. **Jeton Telegram** : rotation immédiate ou après vérification des logs.
9. **Directeur** : 7 analyses uniquement ou développeur/testeur inclus ?
10. **Tests d'intégration/E2E** : humain uniquement ou agent après isolation prouvée ?
11. **Migrations** : humain uniquement ou agent avec `ask` ?
12. **Format** : V1 immédiat ou migration V2 native après sécurisation ?

---

## 11. Anomalies corrigées

- Suppression des autorisations génériques `test:unit*`, `typecheck*`, `lint*`, `build*` : elles permettaient une exécution directe sur l'hôte avec l'environnement complet.
- Ajout d'un wrapper externe à sous-commandes fixes, ACL et hash.
- Distinction unitaire direct, unitaire isolé, couverture, intégration, E2E.
- Désactivation de `explore` : sa politique intégrée autorise le shell.
- Étude séparée de `build`, `explore`, `general`, `plan`.
- Tests T26–T35 pour build, explore, general, plan, wrapper, DB.
- Docker : image depuis snapshot Git, dépendances dans l'image, DNS `db`, secrets par fichier monté, réseau interne, images à épingler par digest.
- Base : cluster séparé, rôle non privilégié, schéma possédé par le runner, garde par identité de cluster, aucune variable de production.
- Télégram : aucun rollback ne remet le plugin en service.
- Phases : prérequis, preuves exécutables, GO/NO GO et retour arrière explicites.

## 12. Risques résiduels

- Le wrapper externe reste un composant critique : une compromission annule l'isolation.
- Docker Desktop n'est pas démarré : aucune commande d'isolation n'est prouvée sur cette machine.
- `explore`, `general` et `plan` sont désactivés par configuration ; leur absence doit être vérifiée à chaque phase.
- `build` reste un agent intégré capable d'écrire si le projet est mal configuré.
- `external_directory` conserve des autorisations système pour les sorties d'outils.
- `pg_control_system()` dépend de PostgreSQL ; à rejouer dans l'image.
- Le cluster de test et les rôles SQL n'existent pas encore.
- Les secrets préproduction sont encore sur le poste.
- La migration V2 n'est pas testée.
- `AGENTS.md` reste non versionné.

## 13. Vérifications non effectuées

- Aucune commande Docker n'a été exécutée : démon non démarré.
- Aucun cluster de test, rôle SQL ou réseau interne n'a été créé.
- Aucun test T1–T35 n'a été exécuté.
- Aucun agent n'a été désactivé, réactivé ou modifié.
- Aucune session jetable n'a été ouverte.
- Aucun wrapper n'a été compilé, signé ou ACL-protégé.
- Aucune migration n'a été lancée.
- Aucun plugin n'a été déplacé ou reconfiguré.
- Aucun jeton n'a été lu, affiché ou renouvelé.
- Le comportement de `@explore`/`@plan` dans la TUI n'a pas été observé ; il est déduit de `agent list`/`debug agent` sur les agents voisins.

## 14. Décision GO / NO GO

| Phase | Décision | Condition |
|---|---|---|
| A — Répétition hors ligne | **GO conditionnel** | Autorisation humaine ; copie temporaire ; Docker opérationnel |
| B — Verrouillage | **NO GO** | Phase A GO, preuves build/explore/general/plan, sauvegardes |
| C — Analyses | **NO GO** | Phase B GO, un agent à la fois |
| D — Tests/bases | **NO GO** | Phase C GO, wrapper et cluster prêts |
| E — Dev/testeur | **NO GO** | Phase D GO, isolation prouvée |
| F — Directeur | **NO GO** | Phase E GO |
| G — Final | **NO GO** | Phase F GO, T1–T35 complets |

**Aucune configuration n'est appliquée.** La V3.1 est une proposition corrigée ; la Phase B ne peut être autorisée qu'après démonstration des agents intégrés et du verrouillage de la session principale.
