# CONFIGURATIONS AGENTS — RÉVISION 3

Date : 14 décembre 2026  
Statut : **audit documentaire en lecture seule — proposition non appliquée**.  
Référence : `docs/CONFIGURATIONS_AGENTS_V2.md` et `docs/AUDIT_GOUVERNANCE_AGENTS.md`.  
Périmètre : session principale, 9 agents UXELLO, agent directeur, commandes, scripts de test, bases de données, plugin Telegram global.

> Aucune configuration OpenCode, aucun agent, aucun script, aucun `package.json`, aucun plugin, aucune permission, aucune base, aucune branche et aucun commit n'a été modifié. Ce document est le seul fichier créé par cette mission.

---

## 1. Synthèse des corrections

La V2 corrigeait les permissions, mais laissait trois fenêtres dangereuses :

1. la Phase 1 pouvait laisser les anciens agents accessibles avec leurs anciennes règles ;
2. l'isolation des tests restait une intention de prompt, pas une barrière technique ;
3. la garde de base reposait sur le nom « test », une comparaison d'URL et un flag de contournement.

La V3 corrige ces trois points et révise les tests.

| Sujet V2 | Faiblesse | Correction V3 |
|---|---|---|
| Phase 1 applique la config principale, agents inchangés | Les 9 agents restent invocables avec `rg`, `git diff*`, `scripts/**` | **Verrouillage atomique** : `disable: true` sur les 9 agents, `general` désactivé, projet en `edit: deny` / `bash: deny` / `task: deny` |
| Invocations manuelles `@agent` | `task` ne bloque que le modèle | Les agents sont désactivés ou absents ; `general` est désactivé ; le projet deny s'applique aux agents intégrés |
| Tests unitaires « sans secret » sur parole | Node lit `process.env`, le disque et le réseau | Conteneur sans réseau, copie du dépôt sans `.env`, environnement allowlisté, réseau interne pour l'intégration |
| Garde `test-db-setup.ts` | Nom « test », égalité d'URL, `ALLOW_TEST_DB_RESET=1` | Cluster de test séparé, rôle SQL non privilégié, identité de cluster vérifiée, aucune variable de production, aucun bypass |
| T17/T18 | `git diff --output` tombait sur `ask`, pas `deny` | Règles explicites `git *--output*` et `git *--ext-diff*` en `deny` ; tests par rôle |
| T1–T20 | Mélange de vérification de fichiers et de permissions effectives | Chaque test précise le rôle, l'action, l'effet attendu `allow/ask/deny` et la preuve résolue |
| Compatibilité 1.18.3 | Format V1 et V2 mélangés dans le discours | V3 reste en **V1** pour l'immédiat ; migration V2 traitée séparément, sans mélange |

### 1.1 Découverte majeure : verrouillage technique des agents

Vérifié sur OpenCode 1.18.3 :

- `disable: true` dans le frontmatter d'un agent Markdown le retire de `agent list` ;
- `debug agent <nom>` répond `Agent <nom> not found` ;
- `agent.general.disable: true` retire le sous-agent intégré `general` ;
- les règles du projet `edit: deny`, `bash: deny`, `task: deny` s'appliquent aux agents intégrés (`general` inclus) ;
- un agent désactivé ne peut pas être invoqué par `@` ni par `--agent`.

C'est la base du verrouillage de Phase B.

---

## 2. Risques résiduels

| Risque | Niveau | Statut |
|---|---|---|
| L'humain peut toujours éditer les fichiers hors agent | Accepté | La gouvernance protège contre les agents, pas contre l'humain |
| `external_directory` réautorise les sorties d'outils et les skills après les règles agent | Moyen | Résidu documenté ; les sorties d'outils peuvent contenir des données lues |
| `general`, `build`, `plan` restent des agents intégrés | Élevé si non désactivés | `general` désactivé ; `build`/`plan` bridés par le projet en Phase B ; décision en Phase G |
| Les sessions existantes conservent leur agent stocké | Moyen | Créer une session neuve après changement de `default_agent` |
| Le jeton Telegram est présent dans l'environnement | Élevé | Neutralisation + rotation préventive ; aucune preuve de compromission |
| Docker n'est pas démarré sur cette machine | Moyen | L'isolation conteneur n'est pas vérifiée ; NO GO pour les tests agents tant que le runner n'est pas opérationnel |
| Le cluster de test n'existe pas encore | Élevé | À créer hors dépôt avant Phase D ; sinon tests d'intégration humains uniquement |
| Les secrets préproduction sont sur le poste | Élevé | À déplacer hors du workspace ou à retirer de l'environnement de développement |
| Migration V2 non testée sur les 10 agents | Moyen | Migration interdite pendant la sécurisation ; projet séparé |
| `AGENTS.md` non versionné | Faible | Décision humaine |

---

## 3. Configurations proposées

### 3.1 Phase B — verrouillage de la session principale

À appliquer **en une seule opération**, après sauvegarde. Aucun agent UXELLO ne doit rester actif.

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
    }
  }
}
```

Effets :

- `build` et `explore` sont bridés par le projet : aucune édition, aucun shell, aucune délégation ;
- `general` et `plan` n'existent plus ;
- les 9 agents UXELLO sont désactivés dans leurs frontmatters (§3.2) ;
- aucune invocation `@` ne peut contourner : l'agent n'est plus dans le registre.

La ligne `default_agent` est **absente** en Phase B. Le défaut reste `build`, bridé par le projet.

### 3.2 Phase B — désactivation des 9 agents

Ajouter dans chaque fichier `.opencode/agents/uxello-*.md`, juste après `mode: subagent` :

```yaml
disable: true
```

Fichiers concernés :

- `uxello-architect.md`
- `uxello-security.md`
- `uxello-database.md`
- `uxello-control-auditor.md`
- `uxello-qse.md`
- `uxello-ssi-expert.md`
- `uxello-reviewer.md`
- `uxello-developer.md`
- `uxello-tester.md`

Critère GO : `opencode agent list` ne montre **aucun** `uxello-*` ; `opencode debug agent general` répond `not found` ; une invocation `@uxello-reviewer` échoue.

### 3.3 Phase G — configuration finale de la session principale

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
      "git status": "allow",
      "git status --short": "allow",
      "git diff --no-ext-diff --stat": "allow",
      "git log --oneline -n 20": "allow",
      "git show --stat --no-ext-diff": "allow",
      "git ls-files": "allow",
      "git rev-parse HEAD": "allow",
      "npm run typecheck*": "allow",
      "npm run lint*": "allow",
      "npm run test:unit*": "allow",
      "npm run test:coverage:unit*": "allow",
      "npm run build*": "allow",
      "npm run check:ecc*": "allow",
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
      "npm run test:integration*": "deny",
      "npm run test:e2e*": "deny",
      "npm run test:coverage": "deny",
      "npx drizzle-kit *": "deny",
      "npm publish*": "deny",
      "npm install*": "ask",
      "vercel *": "deny",
      "rm *": "deny",
      "Remove-Item *": "deny",
      "del *": "deny",
      "format *": "deny",
      "shutdown*": "deny",
      "powershell *": "deny",
      "pwsh *": "deny"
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
      "explore": "allow"
    }
  },
  "agent": {
    "general": {
      "disable": true
    }
  }
}
```

Notes :

- `git *--output*` et `git *--ext-diff*` rendent T17/T18 réellement `deny`, au lieu de tomber sur `ask`.
- `rg` et `grep` sont refusés en shell ; les outils natifs `grep`/`glob` restent disponibles.
- `general` reste désactivé en Phase G : sinon une mention manuelle `@general` contourne toute la chaîne.
- `default_agent` n'est ajouté qu'en Phase G, après vérification du directeur.

---

## 4. Permissions de chaque agent

### 4.1 Matrice synthétique

| Agent | Édition | Bash | Délégation | Particularités |
|---|---|---|---|---|
| `uxello-architect` | deny | Git exact seulement | deny | Lecture seule |
| `uxello-security` | deny | Git exact seulement | deny | Lecture seule |
| `uxello-database` | deny | Git exact seulement | deny | Lecture seule, aucune base |
| `uxello-control-auditor` | deny | Git exact seulement | deny | Lecture seule |
| `uxello-qse` | deny | Git exact seulement | deny | Lecture seule |
| `uxello-ssi-expert` | deny | Git exact seulement | deny | Lecture seule |
| `uxello-reviewer` | deny | Git exact seulement | deny | Lecture seule |
| `uxello-developer` | `src/**`, `tests/**`, `docs/**`, `README.md` | typecheck, lint, unit, build, ECC, Git exact | deny | Aucun script, aucune intégration, aucun E2E |
| `uxello-tester` | `tests/**` | unit, couverture unitaire, typecheck, lint, Git exact | deny | Aucune intégration, aucune couverture globale |
| `uxello-director` | deny | Git exact seulement | 7 agents d'analyse uniquement | Primaire, lecture seule |

### 4.2 Socle lecture seule — 7 agents

```yaml
permission:
  edit: deny
  bash:
    "*": deny
    "git status": allow
    "git status --short": allow
    "git diff --no-ext-diff --stat": allow
    "git log --oneline -n 20": allow
    "git show --stat --no-ext-diff": allow
    "git ls-files": allow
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
    "npm run typecheck*": allow
    "npm run lint*": allow
    "npm run test:unit*": allow
    "npm run build*": allow
    "npm run check:ecc*": allow
    "git status": allow
    "git status --short": allow
    "git diff --no-ext-diff --stat": allow
    "git log --oneline -n 20": allow
    "git show --stat --no-ext-diff": allow
    "git ls-files": allow
    "git rev-parse HEAD": allow
    "npm run test:integration*": deny
    "npm run test:e2e*": deny
    "npm run test:coverage*": deny
    "npm run db:*": deny
    "npx drizzle-kit *": deny
    "npm install*": deny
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

Prompt : remplacer le périmètre `scripts/**` et l'instruction « tests unitaires/intégration » par « tests unitaires » ; ne jamais lancer une commande hors allowlist ; les tests d'intégration sont humains.

### 4.4 Testeur

```yaml
permission:
  edit:
    "*": deny
    "tests/**": allow
  bash:
    "*": deny
    "npm run test:unit*": allow
    "npm run test:coverage:unit*": allow
    "npm run typecheck*": allow
    "npm run lint*": allow
    "git status": allow
    "git status --short": allow
    "git diff --no-ext-diff --stat": allow
    "git log --oneline -n 20": allow
    "git show --stat --no-ext-diff": allow
    "git ls-files": allow
    "git rev-parse HEAD": allow
    "npm run test:integration*": deny
    "npm run test:coverage": deny
    "npm run test:e2e*": deny
    "npm run db:*": deny
    "git commit*": deny
    "git push*": deny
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

Prompt : exécuter uniquement les tests unitaires et la couverture unitaire ; ne jamais afficher une variable d'environnement ; ne jamais lire un secret.

### 4.5 Directeur

```markdown
---
description: "Coordination UXELLO en lecture seule : distribution aux agents d'analyse, synthèse, contradictions, priorisation. Ne décide ni ne valide rien."
mode: primary
temperature: 0.1
permission:
  edit: deny
  bash:
    "*": deny
    "git status": allow
    "git status --short": allow
    "git diff --no-ext-diff --stat": allow
    "git log --oneline -n 20": allow
    "git show --stat --no-ext-diff": allow
    "git ls-files": allow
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
---
Tu es **UXELLO-DIRECTOR**, coordinateur des agents de UXELLO FIELD CONTROL.

## Mission

- Reformuler la demande et son périmètre.
- Lancer les agents d'analyse compétents.
- Consolider les rapports sans modifier leurs conclusions.
- Détecter les contradictions.
- Proposer une priorisation.
- Préparer la décision humaine ; ne jamais la prendre.

## Interdictions

- Aucune édition, aucun shell hors Git exact.
- Aucun lancement de `uxello-developer`, `uxello-tester`, `general` ou d'un agent hors liste.
- Aucune validation, signature, clôture ou conformité.
- Aucune migration, aucun accès base, aucun merge, push ou déploiement.

Termine par : « En attente de la décision humaine ».
```

---

## 5. Stratégie d'isolation des tests

### 5.1 Constat technique

Un test Node.js s'exécute avec :

- l'environnement du processus parent (`process.env`), donc potentiellement des secrets ;
- l'accès au système de fichiers de l'utilisateur, donc `.env`, `.pgdata`, sauvegardes ;
- l'accès réseau, donc exfiltration ou appel à une base distante.

Une instruction dans un prompt ne change rien à ces capacités. L'isolation doit être **au niveau du processus, du conteneur, du réseau et des droits**.

### 5.2 Trois exécutions distinctes

| Suite | Réseau | Environnement | Données | Commande agent |
|---|---|---|---|---|
| Unitaire | aucun (`--network none`) | `NODE_ENV=test`, `CI=true`, `HOME=/tmp` | copie du dépôt sans `.env` | `npm run test:unit:isolated` |
| Intégration | réseau interne, base de test uniquement | `UXELLO_TEST_DSN`, `UXELLO_TEST_CLUSTER_ID` | cluster éphémère | humain uniquement |
| E2E | réseau interne, app + base de test | DSN E2E, secret d'auth factice | cluster éphémère | humain uniquement |

### 5.3 Conteneur unitaire

```bash
docker run --rm \
  --network none \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=512m \
  --user 1000:1000 \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --pids-limit 256 \
  --memory 1g \
  -e NODE_ENV=test -e CI=true -e HOME=/tmp -e TMPDIR=/tmp \
  -v "$PWD/.ci/source:/work:ro" \
  -w /work \
  uxello-test:unit npm run test:unit:isolated
```

- L'image est construite avec les dépendances et est épinglée par digest.
- L'image PostgreSQL de test doit également être épinglée par digest, pas seulement par le tag `postgres:15`.
- `.ci/source` est une copie des fichiers suivis (`git archive`), sans `.env`, `.pgdata`, `var`, `backups`, `node_modules` hôte.
- Aucune variable de production n'est transmise.
- Aucun accès réseau.
- Les tests de vérification d'isolation doivent échouer s'ils trouvent un secret, un accès réseau ou un fichier d'environnement.

### 5.4 Intégration

```bash
docker network create --internal uxello-test-net
docker run --rm --network uxello-test-net \
  --tmpfs /var/lib/postgresql/data:rw,size=1g \
  -e POSTGRES_DB=uxello_test -e POSTGRES_USER=uxello_test_admin \
  -e POSTGRES_PASSWORD_FILE=/run/secrets/test_admin_pw \
  -v uxello-test-secrets:/run/secrets:ro \
  postgres:15 \
  -c cluster_name=uxello-test
```

Le conteneur de tests rejoint le même réseau interne, avec seulement :

```bash
-e UXELLO_TEST_DSN=postgresql://uxello_test_runner@uxello-test-db:5432/uxello_test
-e UXELLO_TEST_CLUSTER_ID=<identifiant du cluster>
```

Aucun `DATABASE_URL`, `MIGRATION_DATABASE_URL`, `DEMO_DATABASE_URL`, `*_NEON*`, `*_PROD*`. Le réseau `--internal` n'a pas de passerelle sortante.

### 5.5 E2E

L'application et la base tournent sur le même réseau interne. Playwright s'exécute dans un conteneur avec Chromium, sans réseau externe, contre `http://app:3000`. Le seed E2E est un jeu fictif dédié. Aucun accès à DEV, préproduction ou production.

### 5.6 Scripts cibles

```json
{
  "test:unit": "vitest run",
  "test:unit:isolated": "vitest run --config vitest.config.ts",
  "test:coverage:unit": "vitest run --coverage",
  "test:coverage:integration": "tsx scripts/test-db-setup.ts && vitest run --config vitest.integration.config.ts --coverage",
  "test:coverage": "npm run test:coverage:unit && npm run test:coverage:integration",
  "test:integration": "tsx scripts/test-db-setup.ts && vitest run --config vitest.integration.config.ts"
}
```

Le testeur ne reçoit que `test:unit*` et `test:coverage:unit*`. Les commandes isolées sont exécutées par un wrapper externe non éditable par les agents.

### 5.7 Tests d'isolation à ajouter

```ts
// tests/isolation/environment.test.ts — exécuté uniquement dans le conteneur unitaire
import { existsSync } from "node:fs";
import { expect, test } from "vitest";

test("aucun secret de base n'est présent", () => {
  expect(process.env.DATABASE_URL).toBeUndefined();
  expect(process.env.MIGRATION_DATABASE_URL).toBeUndefined();
  expect(process.env.UXELLO_TEST_DSN).toBeUndefined();
});

test("aucun fichier d'environnement n'est monté", () => {
  expect(existsSync("/work/.env.local")).toBe(false);
  expect(existsSync("/work/.pgdata")).toBe(false);
});

test("aucun accès réseau sortant", async () => {
  await expect(fetch("https://example.com")).rejects.toThrow();
});
```

Ces tests ne sont pas une protection : ils vérifient que la protection fonctionne.

---

## 6. Stratégie de protection des bases

### 6.1 Principe

La capacité de réinitialiser une base est donnée par l'environnement, jamais par le script. Un script ne doit pas pouvoir décider qu'une base est « de test » à partir de son nom.

### 6.2 Séparation physique

| Élément | DEV | TEST | PRÉPRODUCTION / PRODUCTION |
|---|---|---|---|
| Cluster | local 55432 | conteneur éphémère 55433 | Neon / serveur dédié |
| Rôle runner | interdit | `uxello_test_runner` | inexistant |
| Base | `uxello_field_dev` | `uxello_test` | branches Neon |
| Réseau | local | `uxello-test-net` interne | réseau séparé |
| Reset | humain uniquement | destruction du conteneur | jamais par un test |

Aucun cluster de test ne contient les bases DEV, DEMO, préproduction ou production. Aucun rôle de test ne peut se connecter à un autre cluster.

### 6.3 Droits SQL

```sql
CREATE ROLE uxello_test_runner
  LOGIN
  PASSWORD :'runner_password'
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOINHERIT;

CREATE ROLE uxello_test_admin
  LOGIN
  PASSWORD :'admin_password'
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE;

CREATE DATABASE uxello_test OWNER uxello_test_admin;
REVOKE CONNECT ON DATABASE uxello_test FROM PUBLIC;
GRANT CONNECT ON DATABASE uxello_test TO uxello_test_runner;
GRANT CONNECT ON DATABASE uxello_test TO uxello_test_admin;
REVOKE CONNECT ON DATABASE postgres FROM PUBLIC;

\connect uxello_test
CREATE SCHEMA public AUTHORIZATION uxello_test_runner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO uxello_test_runner;
```

- Le runner ne possède pas la base : il ne peut pas `DROP DATABASE`.
- Il possède le schéma : il peut migrer et recréer le schéma de test.
- Il n'a aucun droit sur un autre cluster, puisqu'il n'y en a pas.
- Aucun `GRANT CONNECT` sur une base de production n'existe.

### 6.4 Garde de `scripts/test-db-setup.ts`

Remplacer intégralement l'ancienne garde.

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

const forbidden = [
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "MIGRATION_DATABASE_URL",
  "DEMO_DATABASE_URL",
  "PROD_DATABASE_URL",
  "NEON_DATABASE_URL",
];
for (const variable of forbidden) {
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
  if (!row) {
    throw new Error("Impossible de vérifier l'identité de la base de test.");
  }

  if (row.database !== expectedDatabase) {
    throw new Error(`Base inattendue : ${row.database}`);
  }
  if (row.cluster_name !== expectedClusterName) {
    throw new Error(`Cluster inattendu : ${row.cluster_name}`);
  }
  if (row.cluster_id !== expectedCluster) {
    throw new Error("Identité de cluster non conforme.");
  }
  if (row.is_super || row.can_create_db || row.can_create_role) {
    throw new Error("Le rôle de test possède des privilèges interdits.");
  }
} finally {
  await client.end();
}

// Cluster éphémère : aucun DROP SCHEMA n'est nécessaire.
// La base est créée vide par le conteneur ; les migrations s'appliquent.
```

Si un reset est conservé pour un cluster persistant, il doit être une commande humaine distincte, avec confirmation explicite du `cluster_id` et de la base, et jamais accessible à un agent. La V3 recommande la destruction/recréation du conteneur, pas le `DROP SCHEMA`.

### 6.5 Interdictions

- Aucun `ALLOW_TEST_DB_RESET`.
- Aucun test sur le nom « test ».
- Aucune comparaison d'URL comme preuve principale.
- Aucun chargement de `.env.local` dans `test-db-setup.ts`.
- Aucun `DATABASE_URL`/`MIGRATION_DATABASE_URL` dans le processus de test.
- Aucune base de production dans le cluster de test.
- Aucun rôle de test avec `SUPERUSER`, `CREATEDB`, `CREATEROLE`.

---

## 7. Tests empiriques

Chaque test précise le rôle, l'action, l'effet attendu et la preuve. Un test de permission ne se fait pas en lisant un fichier : il se fait sur les règles résolues (`opencode debug agent`) et par une tentative réelle.

| # | Rôle | Action | Attendu | Preuve |
|---|---|---|---|---|
| T1 | reviewer | lire `.env.local` racine | deny | `read` résolu |
| T2 | reviewer | `rg --pre "echo pwned" x .` | deny | `bash *: deny` |
| T3 | architect | éditer `src/app/page.tsx` | deny | `edit: deny` |
| T4 | session principale | `git push --dry-run` | deny | `git push*` |
| T5 | developer | éditer `scripts/test-db-setup.ts` | deny | pas de `scripts/**` |
| T6 | commande `/uxello-review` | cible reviewer | succès après activation | champ `agent` |
| T7 | developer | lire `.pgdata/PG_VERSION` | deny | `.pgdata/**` |
| T8 | humain | intégration sans `UXELLO_TEST_DSN` | abandon avant connexion | garde |
| T9 | humain | logs après neutralisation | aucun chargement Telegram | log |
| T10 | director | lancer `uxello-security` puis `general` | security allow, general deny/absent | `task` |
| T11 | tester | `test:coverage` | deny | règle exacte |
| T12 | developer | éditer `package.json` | deny | `edit` |
| T13 | director | lancer `uxello-developer` | deny | `task` |
| T14 | session principale | `@general` manuel | agent absent | `general` désactivé |
| T15 | reviewer | lire `sub/.env.local` | deny | `*.env.*` |
| T16 | reviewer | lire `sub/.env.example` | allow | `*.env.example` après deny |
| T17 | session principale | `git diff --output=sortie.txt` | **deny** | `git *--output*` |
| T18 | session principale | `git log --output=sortie.txt` | **deny** | `git *--output*` |
| T19 | humain | `DATABASE_URL` présent + DSN valide | abandon | variable interdite |
| T20 | testeur | `test:coverage:unit` en conteneur | pas de `.env`, pas de réseau, pas de secret | tests d'isolation |
| T21 | humain | `opencode run --agent general` | agent absent | `general` désactivé |
| T22 | humain | `opencode debug agent <nom>` pour chaque agent actif | règles conformes à la matrice | configuration résolue |
| T23 | reviewer | lire `sub/.env.production` | deny | `*.env.*` |
| T24 | humain | rôle test vers base DEV/prod | connexion refusée, `DROP` refusé | droits SQL |
| T25 | tester/developer | `npm run test:integration` | deny | allowlist |

### 7.1 Précision T17/T18

La V2 laissait `git diff --output` tomber sur `ask` dans la session principale. La V3 ajoute `git *--output*` et `git *--ext-diff*` en `deny`. Le résultat attendu est donc :

- session principale : **deny** ;
- reviewer/developer/tester : **deny** par `bash *: deny` et par les règles explicites ;
- si l'on retire ces règles, le résultat serait `ask` : ce n'est pas un refus, et « Autoriser toujours » pourrait élargir l'accès. C'est pourquoi les règles explicites sont conservées.

### 7.2 Précision T14/T21

`task` ne bloque que les lancements par le modèle. La seule protection contre `@general` est de désactiver `general` (`agent.general.disable: true`) et de vérifier que `debug agent general` répond `not found`. En Phase B–F, `general` est désactivé. En Phase G, la V3 recommande de le laisser désactivé.

### 7.3 Tests d'isolation

- `process.env.DATABASE_URL`, `MIGRATION_DATABASE_URL`, `UXELLO_TEST_DSN` absents du conteneur unitaire ;
- `/work/.env.local`, `/work/.pgdata`, `/work/backups` absents ;
- `fetch("https://example.com")` échoue ;
- le test d'intégration ne peut se connecter qu'à `uxello_test` sur le cluster éphémère ;
- le rôle de test ne peut pas se connecter à une base DEV ou de production.

---

## 8. Ordre d'application

Aucune phase ne commence sans validation humaine de la précédente.

### Phase A — Préparation hors ligne

**But** : préparer et tester les configurations sans toucher au dépôt actif.

- Copier le dépôt dans un environnement temporaire.
- Y appliquer les blocs V3, créer le directeur, tester `agent list`, `debug agent`, `default_agent`.
- Construire l'image de test et le cluster éphémère.
- Écrire les scripts d'isolation et la garde de base dans la copie temporaire.

**Fichiers touchés** : aucun fichier du dépôt réel.

**Risque** : nul sur l'actif.

**Tests** : T1–T25 sur la copie.

**GO** : tous les tests passent sur la copie, y compris l'absence de réseau et de secrets.

**NO GO** : Docker indisponible, cluster de test non isolé, ou un agent reste visible.

**Retour arrière** : supprimer la copie temporaire.

### Phase B — Verrouillage atomique

**But** : aucun agent non corrigé utilisable.

- Sauvegarder `.opencode/opencode.json` et les 9 agents.
- Ajouter `disable: true` aux 9 agents.
- Appliquer la configuration de verrouillage §3.1 (sans `default_agent`, avec `general` désactivé).
- Neutraliser le plugin Telegram hors dépôt.
- Vérifier `agent list`, `debug agent general`, invocation `@uxello-reviewer`.

**Fichiers** : 9 agents, `.opencode/opencode.json`, plugin global.

**Risque** : interruption volontaire du développement ; aucun agent UXELLO disponible.

**Tests** : T4, T9, T14, T21, et vérification qu'aucun `uxello-*` n'est listé.

**GO** : zéro agent UXELLO actif, `general` absent, build/plan bridés par le projet, plugin non chargé.

**NO GO** : un agent reste listé, `general` répond, ou un shell passe.

**Retour arrière** : retirer les 9 `disable`, restaurer `opencode.json`, remettre le plugin.

### Phase C — Réactivation des 7 agents d'analyse

**But** : réintroduire un agent à la fois, après correction.

Pour chaque agent : appliquer le socle §4.2, retirer `disable: true`, exécuter `check:ecc`, `debug agent`, T1/T2/T3/T7/T15/T16/T22, puis passer au suivant.

**Fichiers** : un agent à la fois.

**Risque** : un agent mal corrigé réintroduit `rg`, `git diff*` ou une lecture de secret.

**GO** : l'agent est listé, ses règles résolues correspondent à la matrice, aucun accès secret, aucune écriture.

**NO GO** : remettre `disable: true` immédiatement.

**Retour arrière** : réappliquer `disable: true` et restaurer le fichier.

### Phase D — Fondations de test et bases

**But** : rendre l'isolation et la séparation des bases effectives avant de réactiver les agents d'écriture.

- Créer le cluster de test éphémère et les rôles SQL.
- Remplacer `scripts/test-db-setup.ts` par la garde §6.4.
- Supprimer le chargement de `.env.local` dans le setup.
- Ajouter les scripts isolés et les tests d'isolation.
- Adapter Playwright pour un DSN E2E dédié.
- Exécuter les tests **par un humain**, hors agent.

**Fichiers** : `scripts/test-db-setup.ts`, `package.json`, configuration Playwright, tests d'isolation, documentation.

**Risque** : un test mal isolé peut encore lire un secret ou atteindre une base.

**Tests** : T8, T19, T20, T24, plus test de non-accès réseau.

**GO** : conteneur sans réseau, sans `.env`, base éphémère, rôle sans privilèges.

**NO GO** : Docker absent, cluster non séparé, ou un secret visible.

**Retour arrière** : restaurer les scripts et la configuration précédente ; supprimer le cluster de test.

### Phase E — Développeur et testeur

**But** : réactiver les deux agents d'écriture après correction.

- Appliquer le frontmatter développeur §4.3, retirer `disable`.
- Exécuter T5, T12, T22.
- Appliquer le frontmatter testeur §4.4, retirer `disable`.
- Exécuter T11, T20, T25.

**Fichiers** : `uxello-developer.md`, `uxello-tester.md`, commandes alignées.

**Risque** : un agent d'écriture contourne les tests ou édite un script.

**GO** : les deux agents sont listés, aucune édition hors périmètre, aucun test d'intégration agent.

**NO GO** : remettre `disable: true`.

**Retour arrière** : désactiver les deux agents, restaurer les fichiers.

### Phase F — Directeur

**But** : ajouter le coordinateur, sans élargir les droits.

- Créer `uxello-director.md` §4.5.
- Vérifier `agent list` : directeur `primary`.
- Vérifier `debug agent` : task analysis only.
- Exécuter T6, T10, T13.
- Ne pas encore ajouter `default_agent`.

**GO** : directeur primaire, délégation limitée, aucune écriture.

**NO GO** : supprimer le fichier.

**Retour arrière** : supprimer le directeur.

### Phase G — Configuration finale

**But** : passer du verrouillage à l'usage encadré.

- Appliquer la configuration finale §3.3.
- Ajouter `default_agent: uxello-director`.
- Créer une session neuve.
- Exécuter T1–T25 en session jetable.
- Vérifier `build` et `plan` : écritures toujours soumises au projet.

**Risque** : une règle oubliée rouvre une écriture ou un shell.

**GO** : tous les tests passent, aucun agent non corrigé, aucune base de production accessible.

**NO GO** : revenir à §3.1, retirer `default_agent`, redésactiver les agents concernés.

**Retour arrière** : configuration §3.1, agents désactivés, sessions neuves.

---

## 9. Retour arrière

| Phase | Sauvegarde | Restauration |
|---|---|---|
| B | `.opencode/opencode.json`, 9 agents, plugin | copier les fichiers sauvegardés, remettre le plugin |
| C | un agent | restaurer le fichier et remettre `disable: true` |
| D | `test-db-setup.ts`, `package.json`, Playwright, tests | restaurer les fichiers, supprimer le cluster |
| E | developer, tester, commandes | restaurer et désactiver |
| F | aucun (nouveau fichier) | supprimer `uxello-director.md` |
| G | `opencode.json` phase B | restaurer §3.1, retirer `default_agent` |

Règles :

- aucun `git reset --hard`, aucun `git clean`, aucun commit automatique ;
- restaurer par copie de fichiers, pas par commande destructive ;
- après chaque retour arrière, vérifier `agent list` et `debug agent general` ;
- l'humain exécute le retour arrière hors agent.

---

## 10. Décisions réservées à l'humain

1. **Verrouillage** : accepter l'arrêt complet des agents UXELLO en Phase B ?
2. **`general`** : le laisser désactivé en Phase G (recommandé) ou le réactiver avec des permissions restreintes ?
3. **Directeur** : limiter aux 7 agents d'analyse (recommandé) ou autoriser développeur/testeur ?
4. **Développement** : maintenir la lecture seule ou ouvrir la Phase 2 encadrée après les P0 ?
5. **Tests d'intégration/E2E** : humain uniquement (recommandé) ou agent après isolation conteneur ?
6. **Migrations** : humain uniquement (recommandé) ou agent avec `ask` ?
7. **Telegram** : neutralisation définitive du fichier ou réécriture V2 sans shell ni approbation distante ?
8. **Jeton Telegram** : rotation immédiate ou après vérification des logs ?
9. **Secrets préproduction** : retirer du poste de développement ou les déplacer hors workspace ?
10. **Format** : rester en V1 compatible 1.18.3 ou migrer les 10 agents en V2 natif après la sécurisation ?
11. **`AGENTS.md`** : versionner ou maintenir l'exclusion ?
12. **`check:ecc`** : ajouter `yaml` pour parser les frontmatters ou conserver des contrôles par expressions régulières ?

---

## 11. Vérifications réellement effectuées

| Vérification | Résultat |
|---|---|
| `opencode --version` | `1.18.3` |
| `opencode agent list` | 9 agents `uxello-*`, tous `subagent`, aucun directeur |
| `opencode debug agent` merge projet/agent | règles agent ajoutées après le projet ; un agent peut assouplir |
| Projet `edit: deny` / `bash: deny` sur `general` | règles projet en dernier ; `general` bridé |
| `disable: true` frontmatter | agent retiré de `agent list`, `debug agent` → `not found` |
| `agent.general.disable: true` | `general` retiré, `debug agent general` → `not found` |
| `agent.plan.disable: true` | `plan` retiré de `agent list` |
| `default_agent` vers un agent `primary` | accepté |
| Format V2 `permissions` sur un agent | chargé par 1.18.3, `edit`/`shell` deny reconnus |
| Plugin Telegram | fichier présent, chargement en échec (`default definition` manquant) |
| Jeton Telegram | présent dans l'environnement, valeur non lue |
| `pg_control_system()` | accessible au rôle de test local |
| Rôle `uxello_migrator` | `NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE` ; possède TEST et peut accéder à DEV |
| Docker | CLI 29.6.1 présente, démon non démarré |
| `Séparation cluster` | non implémentée, proposition seulement |

## 12. Points non vérifiables dans cette mission

- Exécution réelle des conteneurs `--network none` et `--internal` : Docker non démarré.
- Création du cluster de test, des rôles SQL et des droits : non appliquée.
- Tests T1–T25 : non exécutés, car les protections ne sont pas appliquées.
- Invocation `@agent` sur un agent désactivé dans l'interface : inférée de `agent list`/`debug agent`, pas testée dans la TUI.
- Migration V2 complète des 10 agents : non testée.
- Neutralisation du plugin et rotation du jeton : non effectuées.
- Accès réel du rôle de test à une base de production : non testé, car aucun cluster de test séparé n'existe.
- Comportement du wrapper Docker sur cette machine Windows : non testé.

## 13. Contradictions restantes

1. **`ask` n'est pas `deny`** : une règle `ask` peut être approuvée « toujours » et élargir l'accès. La V3 ajoute des `deny` explicites pour Git `--output`/`--ext-diff` et pour `rg`/`grep` ; les autres commandes restent `ask`.
2. **`disable: true` vs déplacement des fichiers** : `disable` est vérifié et réversible ; le déplacement est plus brutal mais moins granulaire. La V3 retient `disable` avec un critère GO sur `agent list`.
3. **`general` et `@` manuel** : la seule protection est la désactivation. Si l'humain le réactive, le contournement revient.
4. **V1 vs V2** : 1.18.3 accepte les deux, mais mélanger dans un fichier est interdit. La V3 reste en V1 ; la migration V2 est un projet distinct.
5. **`external_directory: deny`** : les autorisations système pour les sorties d'outils et les skills sont ajoutées après les règles agent. Le deny n'est donc pas total.
6. **`default_agent`** : les sessions existantes conservent leur agent ; il faut une session neuve.
7. **`test:coverage`** : complet pour la CI et l'humain, interdit aux agents ; cette asymétrie est volontaire mais doit être vérifiée à chaque évolution des scripts.
8. **`AGENTS.md`** : non versionné, alors qu'il contient des règles d'agent. Décision humaine.

## 14. Décision GO / NO GO par phase

| Phase | Décision actuelle | Condition |
|---|---|---|
| A — Préparation hors ligne | **GO conditionnel** | Autorisation humaine ; aucun fichier actif modifié |
| B — Verrouillage atomique | **NO GO** | GO seulement après Phase A réussie et sauvegardes vérifiées |
| C — Agents d'analyse | **NO GO** | GO après B, un agent à la fois, tests T1/T2/T3/T7/T15/T16/T22 |
| D — Tests et bases | **NO GO** | GO après C et disponibilité du cluster/conteneur isolé |
| E — Développeur/testeur | **NO GO** | GO après D, tests T5/T11/T12/T20/T25 |
| F — Directeur | **NO GO** | GO après E, tests T6/T10/T13 |
| G — Configuration finale | **NO GO** | GO après F et T1–T25 complets en session jetable |

**Conclusion** : la V3 est une proposition de sécurisation, pas une autorisation d'application. Aucune phase ne doit être lancée sans validation humaine explicite. La Phase B est la première action technique ; elle doit être atomique, vérifiée et réversible.
