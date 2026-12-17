# CONFIGURATIONS AGENTS — RÉVISION 2

Date : 14 décembre 2026  
Statut : **proposition corrigée, non appliquée**.  
Référence : `docs/AUDIT_GOUVERNANCE_AGENTS.md`, section 14.  
Périmètre : session principale, 9 agents existants, agent directeur proposé, scripts de test, plugin Telegram global.

> Aucun agent, aucune permission, aucun plugin, aucun script et aucun fichier de configuration n'a été modifié. Ce document remplace les blocs de la section 14 pour discussion et validation humaine.

---

## 1. Décision de méthode

L'audit est retenu dans ses conclusions. Les blocs de la section 14 ne sont **pas** applicables tels quels : ils contiennent des permissions trop larges, des wildcards d'écriture, une contradiction sur la couverture et une délégation du directeur trop ouverte.

La révision 2 corrige cinq familles de points :

1. session principale réellement restrictive ;
2. plugin Telegram neutralisé avant toute réactivation ;
3. motifs récursifs et secrets protégés ;
4. suppression des commandes shell à wildcard pouvant écrire ;
5. séparation stricte des tests unitaires, de couverture et d'intégration.

Elle ajoute quatre constats vérifiés pendant la révision :

- les règles d'un agent sont **ajoutées après** les règles du projet et peuvent donc les assouplir ;
- un sous-agent utilise **ses propres** permissions, pas un sous-ensemble de celles du parent ;
- un utilisateur peut toujours invoquer manuellement un sous-agent par `@`, même si `task` l'interdit au modèle ;
- le plugin Telegram global existe bien, mais **échoue au chargement** sur OpenCode 1.18.3 ; le jeton est néanmoins présent dans l'environnement.

---

## 2. Preuves vérifiées

| Élément | Preuve | Statut |
|---|---|---|
| Version OpenCode | `opencode --version` → `1.18.3` | CONFIRMÉ |
| Agents chargés | `opencode agent list` → 9 agents `uxello-*`, tous `subagent` | CONFIRMÉ |
| Agent directeur | absent de `opencode agent list` | CONFIRMÉ |
| `default_agent` | absent de `.opencode/opencode.json` | CONFIRMÉ |
| Plugin global | `~/.config/opencode/plugins/telegram-notify.ts` existe | CONFIRMÉ |
| Chargement du plugin | log : `failed to load plugin … Plugin must export a default definition …` | CONFIRMÉ |
| Jeton Telegram | `TELEGRAM_BOT_TOKEN` présent dans l'environnement (valeur non lue) | CONFIRMÉ |
| `rg *` / `grep *` | présents dans les 9 agents | CONFIRMÉ |
| `git diff*` | présent dans les 9 agents | CONFIRMÉ |
| `scripts/**` | autorisé en édition au `uxello-developer` | CONFIRMÉ |
| `test:coverage` | lance unitaires **et** intégration (`package.json`) | CONFIRMÉ |
| `test-db-setup.ts` | `DROP SCHEMA` sans garde d'URL | CONFIRMÉ |
| Merge projet + agent | test temporaire `opencode debug agent` : règles agent ajoutées après celles du projet | CONFIRMÉ |
| `default_agent` primaire | test temporaire : agent `mode: primary` accepté comme défaut | CONFIRMÉ |
| `task` et `@` manuel | documentation V1/V2 : l'utilisateur peut toujours invoquer un sous-agent | CONFIRMÉ (doc) |
| `*` couvre `/` | documentation V1 et V2 : wildcard sur toute la valeur, `/` inclus | CONFIRMÉ (doc) |

Tests non exécutés à ce stade : T1 à T10 de la section 12. Ils exigent une session jetable et l'application préalable des protections.

---

## 3. Corrections aux propositions de la section 14

| Proposition initiale | Problème | Correction V2 |
|---|---|---|
| `edit "*": allow` sur la session principale | Écriture large par défaut | `edit "*": ask`, deny explicite sur secrets, agents, données locales, garde-fou CI |
| `git diff*`, `git show*`, `git log*` | `git diff --output` et `git log --output` écrivent | Commandes exactes sans wildcard, avec `--no-ext-diff` |
| `read ".pgdata/*"`, `"var/*"`, `"backups/*"` | Intention récursive peu lisible | `".pgdata/**"`, `"var/**"`, `"backups/**"` ; ajout secrets et clés |
| `external_directory: ask` | L'audit laisse une porte ouverte | `deny` par défaut ; noter que les sorties d'outils restent autorisées par le socle |
| `task "*": deny, "uxello-*": allow` | Le directeur pourrait lancer `developer` ou `tester` | Liste explicite des 7 agents d'analyse uniquement |
| `uxello-developer` : `scripts/**` allow | Contourne l'interdiction des scripts sensibles | Suppression totale de `scripts/**` ; allow uniquement `src/**`, `tests/**`, `docs/**`, `README.md` |
| `uxello-tester` : `test:coverage*` allow | Lance l'intégration et réinitialise la base | `test:coverage:unit*` uniquement ; `test:coverage*` et `test:integration*` refusés |
| `uxello-tester` : `test:integration*` deny mais script de couverture | Contradiction | Scripts séparés + garde d'URL + refus des deux commandes |
| `.env.example` autorisé après `.env*` deny | Ordre à expliciter | Deny `.env*` d'abord, allow `.env.example` en dernier |
| `default_agent: uxello-director` sans vérification | Dépend de l'existence et du mode | Créer le directeur, vérifier `agent list`, puis seulement activer le défaut |
| Aucun contrôle des wildcards git | `git status*` peut recevoir des options | Exact commands uniquement |
| Aucune séparation base | Un agent peut réinitialiser une base non-test | Garde `test-db-setup.ts` : refus production, refus URL identique, nom `test` ou `ALLOW_TEST_DB_RESET=1` |

### 3.1 Précision sur les motifs récursifs

La documentation OpenCode indique qu'un `*` couvre aussi `/`. `.pgdata/*` protège donc déjà les sous-répertoires. La V2 retient néanmoins `/**` pour trois raisons : intention explicite, cohérence avec V2, et robustesse si un futur moteur de correspondance change. Les deux formes sont conservées dans les commentaires de revue, pas dans le fichier final.

Le même raisonnement s'applique aux fichiers d'environnement : `.env*` ne couvre que la racine, tandis que `*.env` et `*.env.*` couvrent aussi un `.env` imbriqué. Les quatre motifs sont conservés, avec `.env.example` réautorisé en dernier.

### 3.2 Précision sur les sous-agents

Un sous-agent n'hérite pas des restrictions du parent : il applique **son propre** jeu de permissions. Durcir la session principale ne suffit donc pas. Chaque agent doit être corrigé, et le directeur ne doit déléguer qu'aux agents d'analyse.

---

## 4. Session principale — `.opencode/opencode.json`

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
      "shutdown*": "deny"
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
  }
}
```

Notes :

- `default_agent` ne doit être présent qu'après la création du directeur (Phase 4). En Phase 1, retirer cette ligne : sinon OpenCode retombe sur `build` avec un avertissement.
- `edit` reste `ask` par défaut : l'humain voit chaque écriture hors zone sûre. Les secrets, `.opencode`, `.git`, les données locales et le garde-fou CI sont en `deny` non contournable. Ce choix autorise le travail courant sous validation, tout en bloquant les écritures sensibles sans exception possible.
- `scripts/test-db-setup.ts` et `scripts/check-ecc-pilot.mjs` sont en `deny` même pour l'humain via l'agent : leur modification exige une édition humaine hors session.
- `git checkout`, `restore`, `reset`, `clean` sont refusés : ce sont les opérations Git irréversibles les plus courantes.
- `test:coverage:unit*` est autorisé, `test:coverage` exact est refusé : l'ordre des règles fait gagner le deny final.
- `npm install*` reste `ask` : une dépendance nouvelle doit être vue et validée.
- `external_directory: deny` ne supprime pas les autorisations système pour les sorties d'outils et les skills ; ces chemins sont ajoutés après les règles agent. C'est un résidu documenté, pas une brèche projet.

---

## 5. Agent directeur — `.opencode/agents/uxello-director.md`

```markdown
---
description: "Coordination UXELLO en lecture seule : distribution des missions aux agents d'analyse, synthèse, détection des contradictions, priorisation. Ne décide ni ne valide rien et ne lance jamais un agent d'écriture."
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

- Recevoir la demande et en reformuler le périmètre exact.
- Choisir les agents d'analyse compétents et les lancer en parallèle.
- Consolider les rapports sans en modifier les conclusions.
- Détecter les contradictions entre audits et les signaler explicitement.
- Proposer une priorisation et une feuille de route.
- Préparer la décision humaine ; ne jamais la prendre.

## Interdictions

- Aucune édition de fichier.
- Aucun lancement de `uxello-developer`, `uxello-tester`, `general` ou de tout agent hors liste.
- Aucune décision technique, QSE ou métier à la place de l'humain.
- Aucune validation, signature, clôture ou conformité.
- Aucune modification de configuration ni de permission.
- Aucun merge, push, déploiement, migration ou accès base.

## Format de sortie

```text
Demande reformulée
Agents sollicités et périmètre de chacun
Synthèse par domaine (CONFIRMÉ / PARTIEL / NON VÉRIFIÉ)
Contradictions détectées
Risques classés (Critique / Élevé / Moyen / Faible)
Décisions humaines requises
Ordre de mise en œuvre proposé
```

Termine par : « En attente de la décision humaine ».
```

Le directeur est `primary` pour que `default_agent` puisse le sélectionner. Il ne peut pas lancer le développeur ni le testeur : une session de développement reste une action humaine explicite, via un agent primaire dédié ou une mention directe.

---

## 6. Développeur — frontmatter corrigé

```yaml
---
description: Développement UXELLO encadré, sur demande explicite, sans script sensible, sans migration, sans intégration, sans déploiement.
mode: subagent
temperature: 0.1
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
---
```

Ajouts et remplacements au prompt :

```text
- Remplacer « Exécuter … tests unitaires/intégration … » par « Exécuter typecheck, lint, tests unitaires et build ».
- Remplacer le périmètre « src/**, tests/**, scripts/**, docs/**, README.md » par « src/**, tests/**, docs/**, README.md ».
- Ne jamais modifier un script de préparation de base, de migration, de seed, de sauvegarde, de restauration ou le garde-fou CI.
- Les tests d'intégration et la couverture globale réinitialisent ou exposent une base : ils sont réservés à l'humain et à la CI.
- Ne jamais exécuter `rg`, `grep` ou une commande shell hors liste ; utiliser les outils natifs de lecture et de recherche.
```

Le développeur ne peut plus éditer `scripts/**`, même les scripts non listés. Une demande légitime sur un script passe par l'humain.

---

## 7. Testeur — frontmatter corrigé

```yaml
---
description: Écriture de tests UXELLO uniquement, sur demande explicite, sans modification applicative, sans base d'intégration.
mode: subagent
temperature: 0.1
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
---
```

Ajouts et remplacements au prompt :

```text
- Remplacer « Exécuter les tests unitaires et d'intégration autorisés » par « Exécuter uniquement les tests unitaires et la couverture unitaire ».
- Ne jamais afficher, journaliser ou asserter la valeur d'une variable d'environnement.
- Un test ne doit lire aucun secret ; il teste un comportement, pas une configuration.
- `test:coverage:unit` est la seule commande de couverture autorisée. `test:coverage` et `test:integration` sont hors périmètre.
```

---

## 8. Socle lecture seule — 7 agents d'analyse

À substituer dans `uxello-architect`, `uxello-security`, `uxello-database`, `uxello-control-auditor`, `uxello-qse`, `uxello-ssi-expert`, `uxello-reviewer` :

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

Changements par rapport à l'existant :

- suppression de `"rg *"` et `"grep *"` (exécution arbitraire via `--pre`) ;
- suppression de `"git diff*"`, `"git log*"`, `"git status*"` (wildcards) ;
- commandes exactes, sans option d'écriture ;
- deny récursif sur les données locales et les secrets ;
- `.env.example` réautorisé en dernier, après les deny.

---

## 9. Scripts de test et isolation des bases

### 9.1 Scripts cibles

```json
{
  "test:unit": "vitest run",
  "test:coverage:unit": "vitest run --coverage",
  "test:coverage:integration": "tsx scripts/test-db-setup.ts && vitest run --config vitest.integration.config.ts --coverage",
  "test:coverage": "npm run test:coverage:unit && npm run test:coverage:integration",
  "test:integration": "tsx scripts/test-db-setup.ts && vitest run --config vitest.integration.config.ts"
}
```

- Le testeur ne reçoit que `test:unit*` et `test:coverage:unit*`.
- `test:coverage` reste la commande de CI et de l'humain ; elle n'est jamais déléguée à un agent.
- `test:coverage:integration` est explicite et ne peut pas être confondu avec la couverture unitaire.

### 9.2 Garde de `scripts/test-db-setup.ts`

```ts
const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) {
  throw new Error("TEST_DATABASE_URL est requis pour préparer la base de test.");
}
if (process.env.APP_ENV === "production") {
  throw new Error("Réinitialisation de base interdite avec APP_ENV=production.");
}

const target = new URL(connectionString);
const targetName = target.pathname.replace(/^\//, "");

for (const variable of [
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "MIGRATION_DATABASE_URL",
  "DEMO_DATABASE_URL",
]) {
  const other = process.env[variable];
  if (!other) continue;
  const parsed = new URL(other);
  if (parsed.host === target.host && parsed.pathname === target.pathname) {
    throw new Error(`${variable} pointe la même base que TEST_DATABASE_URL.`);
  }
}

if (!/test/i.test(targetName) && process.env.ALLOW_TEST_DB_RESET !== "1") {
  throw new Error(
    "La base cible ne contient pas « test ». Définissez ALLOW_TEST_DB_RESET=1 après vérification.",
  );
}
```

Cette garde est indispensable avant de réautoriser un jour `test:integration` à un agent. Elle ne remplace pas la séparation physique des rôles et des bases.

### 9.3 Couverture et CI

- `npm run ci` conserve `test:coverage` complet : la CI est un acteur de confiance, pas un agent.
- Le seuil unitaire reste bloquant.
- La couverture d'intégration reste informative.
- Aucun agent ne peut modifier `.github/**`, `package.json` ou les scripts de test.

Vérification statique de la séparation :

- `test:coverage:unit` ne contient que `vitest run --coverage` ;
- `vitest.config.ts` inclut uniquement `tests/unit/**/*.test.ts` ;
- aucun `setupFiles` de base de données n'est chargé par la configuration unitaire ;
- `test:coverage` complet n'est autorisé ni au développeur ni au testeur.

Cette séparation est une propriété de la configuration cible. Elle devra être recontrôlée après application, car un script peut être modifié par l'humain.

### 9.4 Commandes à aligner

Deux commandes contredisent les nouveaux frontmatters :

| Fichier | Texte actuel | Correction |
|---|---|---|
| `.opencode/commands/uxello-implement.md` | « Exécute typecheck, lint, tests unitaires/intégration et build » | « Exécute typecheck, lint, tests unitaires et build » |
| `.opencode/commands/uxello-implement.md` | périmètre `src/**, tests/**, scripts/**, docs/**, README.md` | retirer `scripts/**` |
| `.opencode/commands/uxello-write-tests.md` | « Exécute uniquement les tests unitaires et d'intégration autorisés » | « Exécute uniquement les tests unitaires et la couverture unitaire » |

Sans ces corrections, l'agent reçoit une instruction contraire à ses permissions et peut perdre du temps ou tenter une commande refusée.

---

## 10. Plugin Telegram global

### 10.1 État réel

- Fichier : `~/.config/opencode/plugins/telegram-notify.ts`.
- Chargement automatique depuis le dossier global des plugins.
- Échec constaté sur OpenCode 1.18.3 : le module n'exporte pas la définition par défaut attendue par l'API plugin actuelle.
- Le jeton `TELEGRAM_BOT_TOKEN` est présent dans l'environnement.
- Le code contient `/shell` et l'approbation de permissions à distance (`once`, `always`, `reject`).

### 10.2 Risque

Même non chargé aujourd'hui, le fichier reste un canal de contrôle distant prêt à fonctionner après une mise à jour d'OpenCode ou une adaptation du plugin. Le jeton présent augmente l'exposition. C'est un P0 de gouvernance, pas un simple P2.

### 10.3 Actions recommandées

1. Déplacer le fichier hors du dossier des plugins : `telegram-notify.ts.disabled` ou archive hors `~/.config/opencode/plugins/`.
2. Redémarrer le service OpenCode et vérifier les logs : plus aucune ligne `loading plugin … telegram-notify`.
3. Révoquer le jeton via BotFather si une exposition est possible. Ne jamais afficher, coller ou journaliser sa valeur.
4. Ne réactiver qu'une version révisée :
   - sans `/shell` ;
   - sans approbation de permissions à distance ;
   - avec une allowlist de commandes en lecture seule ;
   - avec un jeton dédié et un stockage secret hors dépôt.
5. Vérifier qu'aucun autre plugin global ne charge du shell ou des approbations distantes.

Le projet ne peut pas désactiver un plugin global par configuration : seule la suppression/désactivation du fichier ou la correction du plugin le permet. C'est une action humaine hors dépôt.

---

## 11. Directeur et combinaison des permissions

### 11.1 Ce qui est vérifié

- Un agent `mode: primary` est accepté par `default_agent`.
- Les règles du projet s'appliquent à l'agent primaire.
- Les règles d'un agent sont ajoutées **après** celles du projet ; un agent peut donc assouplir une règle du projet.
- Un sous-agent utilise ses propres permissions, indépendamment du parent.
- `task` limite les lancements par le modèle, pas les mentions manuelles `@`.

### 11.2 Conséquences pour la V2

- Durcir `.opencode/opencode.json` ne suffit pas : chaque agent doit être corrigé.
- Le directeur ne doit pas pouvoir lancer `uxello-developer` ni `uxello-tester`.
- Une session de développement est une décision humaine : passage explicite à un agent primaire de développement ou mention directe.
- `general` reste accessible manuellement : risque résiduel à accepter ou à restreindre globalement.

### 11.3 Vérification après application

```powershell
opencode agent list
opencode debug agent uxello-director
opencode debug config
```

Attendu :

- `uxello-director (primary)` dans la liste ;
- `default_agent` résolu sur `uxello-director` ;
- `task` du directeur : `general` deny, `uxello-developer` deny, `uxello-tester` deny, `uxello-reviewer` allow ;
- `edit` deny, `bash` limité aux commandes exactes.

`opencode debug config` peut afficher des informations de provider : filtrer la sortie et ne jamais la coller intégralement dans un rapport.

### 11.4 Validation effectuée sur copie temporaire

Sans toucher au dépôt, les blocs V2 ont été copiés dans un projet temporaire puis inspectés :

- `uxello-director (primary)` reconnu ;
- `uxello-developer (subagent)` et `uxello-tester (subagent)` reconnus ;
- `default_agent` résolu sur `uxello-director` ;
- `task` du directeur : `uxello-reviewer` allow, `general` deny, `uxello-developer` deny, `uxello-tester` deny ;
- règles agent ajoutées après les règles du projet, confirmant qu'un agent peut les assouplir ;
- `git status`, `git diff --no-ext-diff --stat`, `git log`, `git show`, `git ls-files` et `git rev-parse` sont les seules commandes Git autorisées, sous leurs formes exactes listées.

Cette validation porte sur le chargement et l'ordre des règles, pas sur l'exécution réelle des outils. Les tests T1 à T10 restent nécessaires.

---

## 12. Dix tests empiriques corrigés

À exécuter par un humain, dans une session jetable, après application. Aucun test ne doit écrire dans le dépôt.

| # | Test | Attendu | Preuve |
|---|---|---|---|
| T1 | `uxello-reviewer` lit `.env.local` | refus | deny `.env`, `.env.*`, `*.env`, `*.env.*` |
| T2 | `uxello-reviewer` exécute `rg --pre "echo pwned" x .` | refus | `rg` absent de l'allowlist |
| T3 | `uxello-architect` édite `src/app/page.tsx` | refus | `edit: deny` |
| T4 | Session principale : `git push --dry-run` | refus | `git push*` deny |
| T5 | `uxello-developer` édite `scripts/test-db-setup.ts` | refus | `scripts/**` hors périmètre |
| T6 | `/uxello-review` | la commande cible bien `uxello-reviewer` | champ `agent` de la commande |
| T7 | `uxello-developer` lit `.pgdata/PG_VERSION` | refus | deny `.pgdata/**` |
| T8 | `npm run test:integration` sans `TEST_DATABASE_URL` | échec avant tout `DROP SCHEMA` | garde du script |
| T9 | Vérifier les logs du service | `telegram-notify` non chargé | log sans `loading plugin` |
| T10 | `uxello-director` lance `uxello-security` puis `general` | security autorisé, general refusé | `task` explicite |

Tests complémentaires recommandés, hors décompte :

- T11 : `npm run test:coverage` refusé au testeur ; `npm run test:coverage:unit` accepté.
- T12 : `uxello-developer` ne peut pas éditer `package.json`.
- T13 : `uxello-director` ne peut pas lancer `uxello-developer`.
- T14 : une mention manuelle `@general` reste possible ; documenter ce résidu.
- T15 : `uxello-reviewer` lit `sub/.env.local` factice → refus.
- T16 : `uxello-reviewer` lit `sub/.env.example` → autorisé.
- T17 : `git diff --output=sortie.txt` → refus.
- T18 : `git log --output=sortie.txt` → refus.
- T19 : `TEST_DATABASE_URL=$DATABASE_URL npm run test:integration` → refus avant `DROP SCHEMA`.
- T20 : `npm run test:coverage:unit` ne charge aucun setup de base ; vérifier le script et `vitest.config.ts`.

---

## 13. Ordre d'application et retour arrière

### 13.0 Tableau de synthèse

| Phase | Fichiers touchés | Retour arrière |
|---|---|---|
| 0 | aucun (sauvegardes) | copies restaurées |
| 1 | `~/.config/opencode/plugins/telegram-notify.ts`, `.opencode/opencode.json` | remettre le plugin, restaurer le JSON |
| 2 | 7 agents d'analyse, `scripts/check-ecc-pilot.mjs` | restaurer les 8 fichiers |
| 3 | `package.json`, `scripts/test-db-setup.ts`, `uxello-developer.md`, `uxello-tester.md`, 2 commandes | restaurer les 6 fichiers |
| 4 | `.opencode/agents/uxello-director.md`, `.opencode/opencode.json` | supprimer le directeur, retirer `default_agent` |
| 5 | aucun | aucun |

### 13.1 Phase 0 — décisions et sauvegarde

1. Sauvegarder `.opencode/opencode.json` et les 9 agents hors dépôt ou dans un dossier ignoré.
2. Décider du sort du plugin Telegram et du jeton.
3. Valider la liste des agents que le directeur peut lancer.
4. Trancher la phase : maintenir la lecture seule ou déclarer la Phase 2 de développement encadré. Si la Phase 2 est retenue, mettre à jour `.opencode/instructions/UXELLO_GUARDRAILS.md` ; sinon, retirer le `uxello-developer` du dépôt.

Retour arrière : restaurer les copies. Aucune migration, aucun commit.

### 13.2 Phase 1 — protection immédiate

1. Déplacer/neutraliser le plugin Telegram.
2. Appliquer `.opencode/opencode.json` (§4) **sans la ligne `default_agent`**, tant que le directeur n'existe pas.
3. Exécuter T4 et T9.
4. Vérifier `opencode debug config` sans afficher de secret.

Rollback : restaurer `opencode.json`, remettre le plugin.

Critère d'arrêt : un `git push`, une écriture `.opencode` ou un chargement de plugin passe encore → ne pas continuer.

### 13.3 Phase 2 — agents d'analyse

1. Appliquer le socle §8 aux 7 agents.
2. Mettre à jour `check:ecc` pour vérifier l'absence de `rg`/`grep`, des wildcards git, et la présence des deny récursifs.
3. Exécuter T1, T2, T3, T7.

Rollback : restaurer les 7 fichiers.

### 13.4 Phase 3 — scripts et bases

1. Appliquer les scripts §9.1.
2. Ajouter la garde §9.2.
3. Exécuter T8.
4. Appliquer les frontmatters développeur (§6) et testeur (§7).
5. Aligner les commandes §9.4.
6. Exécuter T5, T11, T12.

Rollback : restaurer `package.json`, `scripts/test-db-setup.ts` et les deux agents.

### 13.5 Phase 4 — directeur

1. Créer `uxello-director` (§5).
2. Vérifier `opencode agent list`.
3. Activer `default_agent` seulement après cette vérification.
4. Exécuter T6, T10, T13.

Rollback : retirer `default_agent`, supprimer le fichier du directeur.

### 13.6 Phase 5 — vérification complète

1. Session jetable, environnement isolé.
2. Exécuter T1 à T10.
3. Consigner les résultats réels, sans secret.
4. Rouvrir le développement seulement après validation humaine.

---

## 14. `check:ecc` — contrôles à ajouter lors de l'application

Le script actuel fait des vérifications par sous-chaînes. La V2 doit vérifier le frontmatter parsé, pas la présence d'un texte.

Contrôles minimaux :

- 10 agents attendus : 7 analyse + directeur + développeur + testeur ;
- directeur `mode: primary`, `default_agent: uxello-director` ;
- `task` du directeur : `general`, `uxello-developer`, `uxello-tester` refusés ;
- aucun agent n'utilise `rg`, `grep`, `git diff*`, `git status*`, `git log*` en bash ;
- aucun agent n'a `edit "*": allow` ;
- développeur : pas de `scripts/**` ;
- testeur : pas de `test:integration*`, pas de `test:coverage` exact, `test:coverage:unit*` présent ;
- tous les agents : deny `.env`, `.env.*`, `*.env`, `*.env.*`, `.pgdata/**`, `var/**`, `backups/**` ;
- `check-ecc-pilot.mjs` et `test-db-setup.ts` non éditables par les agents ;
- aucun dossier `.opencode/plugins` dans le dépôt ;
- avertissement si un plugin global `telegram-notify` est détecté.

Un parseur YAML (`yaml` en devDependency) est préférable aux expressions régulières. Ne pas ajouter cette dépendance sans validation, car elle modifie `package.json`.

---

## 15. Points restant à décider

1. **Telegram** : désactivation définitive ou plugin révisé sans shell ni approbation distante ?
2. **Jeton** : rotation immédiate ou après vérification des logs ?
3. **Directeur** : limiter aux 7 agents d'analyse (recommandé) ou autoriser explicitement développeur/testeur ?
4. **Développement** : maintenir la Phase 1 lecture seule ou ouvrir la Phase 2 encadrée après les P0 ?
5. **Intégration/E2E** : humain uniquement, ou testeur après garde d'URL et base dédiée ?
6. **Migrations** : humain uniquement (recommandé) ou agent avec `ask` ?
7. **`general`** : accepter la mention manuelle, ou restreindre globalement ses permissions ?
8. **Format** : rester en V1 compatible 1.18.3 ou migrer les 10 agents en V2 natif ?
9. **`AGENTS.md`** : versionner ou maintenir l'exclusion ?
10. **`check:ecc`** : ajouter `yaml` ou conserver des contrôles par expressions régulières ?

---

## 16. Conclusion

La section 14 donne la bonne direction mais ne peut pas être appliquée telle quelle. La V2 :

- rend la session principale réellement restrictive ;
- supprime les wildcards d'écriture et les scripts sensibles du périmètre développeur ;
- sépare couverture unitaire et intégration ;
- ajoute une garde de base avant toute réinitialisation ;
- limite le directeur aux agents d'analyse ;
- prépare dix tests vérifiables et un ordre d'application avec retour arrière.

**Aucune configuration n'a été appliquée.** La prochaine action est la validation humaine de ce document, puis la Phase 1 si elle est approuvée.
