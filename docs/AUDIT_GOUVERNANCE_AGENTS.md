# AUDIT DE GOUVERNANCE — SYSTÈME MULTI-AGENTS UXELLO FIELD CONTROL

Date : 14 décembre 2026
Branche observée : `feat/modes-operatoires-inc4`
CLI OpenCode observée : `1.18.3`
Nature de la mission : **audit en lecture seule**. Aucune configuration, aucun agent, aucune permission, aucune branche, aucun commit, aucune migration, aucune base de données n'a été modifié.

Marqueurs de vérité utilisés dans tout le document :

- **CONFIRMÉ** : observé directement dans un fichier du dépôt ou dans la documentation officielle consultée.
- **PARTIEL** : mécanisme documenté ou codé, mais non exercé en exécution réelle.
- **NON VÉRIFIÉ** : preuve insuffisante.
- **RECOMMANDATION** : proposition, non présente dans le dépôt.

---

## 1. Résumé exécutif

L'organisation actuelle est **cohérente sur le principe** (9 subagents spécialisés, tous en lecture seule sauf deux, périmètres d'écriture explicites, garde-fous métier répétés) mais **incomplète et non contraignante sur le plan technique**.

Trois constats dominent :

1. **Le contrôle de sécurité est déclaratif, pas exécutoire, pour la session principale.** `.opencode/opencode.json` ne contient qu'un chemin d'instructions (CONFIRMÉ, `.opencode/opencode.json:1-4`). L'agent primaire (`build`, par défaut) conserve donc les droits par défaut d'OpenCode : édition, shell, migrations, `git push`. Les interdictions de `UXELLO_GUARDRAILS.md` ne sont que du texte de prompt pour lui.
2. **Un canal de contrôle distant global existe hors du dépôt.** `C:\Users\HOME\.config\opencode\plugins\telegram-notify.ts` expose l'exécution de commandes shell (`/shell`, lignes 223-228), l'envoi de prompts et **l'approbation à distance des demandes de permission** (lignes 242-280). Il échappe totalement au contrôle `check:ecc`, qui ne vérifie que `.opencode/` (CONFIRMÉ, `scripts/check-ecc-pilot.mjs:107-112`).
3. **Les permissions réelles comportent des contournements concrets.** Les agents dits « lecture seule » disposent de `"rg *": allow` (CONFIRMÉ, ex. `.opencode/agents/uxello-architect.md:12`), or `rg --pre <commande>` exécute une commande arbitraire. Les agents à écriture limitée peuvent modifier `scripts/test-db-setup.ts` puis lancer l'intégration, qui exécute `DROP SCHEMA public CASCADE` (CONFIRMÉ, `.opencode/agents/uxello-developer.md:9` + `scripts/test-db-setup.ts:8,17-18`).

Sur le plan organisationnel, les rôles couverts sont : architecture, sécurité, base de données, traçabilité, QSE, revue de code, SSI, tests, développement. Les rôles **direction/coordination** et **UX** sont absents. Les chevauchements sont réels mais gérables (QSE/contrôle/traçabilité, reviewer/architect, sécurité/database, SSI/QSE).

**Décision : GO AVEC CONDITIONS.** L'organisation est utilisable pour l'analyse et la revue en lecture seule, mais elle ne permet pas encore un développement professionnel contrôlé tant que les conditions P0 et P1 de la section 15 ne sont pas traitées.

---

## 2. Périmètre, méthode et limites

### 2.1 Fichiers inspectés

| Élément | Emplacement | État |
|---|---|---|
| Configuration projet | `.opencode/opencode.json` | 4 lignes, instructions uniquement |
| Configuration globale | `~/.config/opencode/opencode.jsonc` | `shell: powershell` uniquement |
| Agents | `.opencode/agents/*.md` | 9 fichiers, tous `mode: subagent` |
| Commandes | `.opencode/commands/*.md` | 10 fichiers |
| Instructions | `.opencode/instructions/UXELLO_GUARDRAILS.md` | 41 lignes, chargée (CONFIRMÉ) |
| Skills | `.opencode/skills/*/SKILL.md` | 8 skills vendorisées ECC |
| Manifeste vendor | `.opencode/vendor/ECC_SOURCE.md` | commit épinglé |
| Garde-fou CI | `scripts/check-ecc-pilot.mjs` | 137 lignes |
| Plugin global | `~/.config/opencode/plugins/telegram-notify.ts` | 363 lignes |
| Documentation pilote | `docs/ECC_PILOT_PHASE1..5.md`, `docs/ECC_EVAL_RESULTS.md` | historique de gouvernance |

Aucun fichier `.env*` n'a été ouvert. Les fichiers présents ont seulement été listés par nom : `.env.example`, `.env.local`, `.env.neon.local`, `.env.neon.preprod.local` (CONFIRMÉ par listing, contenu non lu).

### 2.2 Sources de vérité sur les permissions

- Documentation V1 (`https://opencode.ai/v1/docs/permissions`) : règles `read`, `edit`, `bash`, `task`, `todowrite`, `websearch`, `external_directory` valides ; **« last matching rule wins »** ; jokers `*` et `?` ; `.env` en `ask` par défaut.
- Documentation V2 (`https://opencode.ai/docs/permissions` et `/docs/agents`) : format `permissions` en tableau ordonné ; `bash` → `shell`, `task` → `subagent` ; `external_directory` autorisé par défaut en V2.
- Guide de migration (`https://opencode.ai/docs/migrate-v1`) : les frontmatter V1 restent traduits automatiquement, à condition que le fichier n'utilise aucun champ V2 (`permissions`, `system`, `disabled`, `request`).

Les 9 fichiers d'agents n'utilisent que des champs V1 (`permission`, `bash`, `temperature`) : ils sont donc lus comme des agents V1 et traduits (PARTIEL : traduction documentée, non vérifiée dans les logs du service).

### 2.3 Limites explicites de cet audit

- **NON VÉRIFIÉ** : le comportement effectif à l'exécution de chaque règle. Aucune commande de test de permission n'a été lancée (mission en lecture seule). Un protocole de vérification empirique est proposé en section 16.
- **NON VÉRIFIÉ** : le chargement effectif du plugin global Telegram (présence confirmée, exécution non testée) et la présence de `TELEGRAM_BOT_TOKEN` dans l'environnement (non inspecté, volontairement).
- **NON VÉRIFIÉ** : le contenu des répertoires `.pgdata/` (2 696 fichiers) et `var/storage/` (402 fichiers : 83 `.png`, 46 `.pdf`, 2 `.txt`). Aucun contenu n'a été ouvert, conformément à la règle « jamais de données clients réelles ».
- **NON VÉRIFIÉ** : le comportement d'une commande `/uxello-*` ciblant un agent `mode: subagent` sans `subtask: true` (section 6.4).

---

## 3. Inventaire des agents existants

### 3.1 Socle commun

Tous les agents ont `mode: subagent` et aucune préférence de modèle (ils héritent du modèle de la session parente). Les 7 agents d'analyse partagent un **bloc de permissions strictement identique** (CONFIRMÉ par comparaison mécanique des frontmatter) :

```yaml
permission:
  edit: deny
  bash:
    "*": deny
    "git status*": allow
    "git diff*": allow
    "git log*": allow
    "rg *": allow
    "grep *": allow
  webfetch: deny
  websearch: deny
  task: deny
  todowrite: deny
  external_directory: deny
  read:
    "*": allow
    "*.env": deny
    "*.env.*": deny
    ".env*": deny
```

### 3.2 Fiches agents

| # | Agent | Mission | Rôle | Mode | Lecture | Écriture | Bash autorisé | Interdits | Skills déclarées | Sortie | Interactions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `uxello-architect` | Architecture, frontières, ADR, évolution sans rupture | Conception | subagent | tout sauf `.env` | aucune | status/diff/log, rg, grep | édition, web, délégation, hors-projet | `coding-standards`, `nextjs-turbopack` | Contexte / Décision / Options / Impact / Plan / Risques + GO-NO GO | alimente le futur directeur ; commande `/uxello-design` |
| 2 | `uxello-control-auditor` | Contrôles, preuves, traçabilité, validations | Audit preuve | subagent | idem | aucune | idem | idem | aucune | constat + matrice exigence→preuve→test→statut | recoupe QSE et database |
| 3 | `uxello-database` | PostgreSQL, Drizzle, migrations, triggers, isolation | Audit données | subagent | idem | aucune | idem | migration, SQL d'écriture, production | `postgres-patterns`, `database-migrations` | constat + rollback + ordre de migration | recoupe sécurité et contrôle |
| 4 | `uxello-developer` | Développement encadré sur demande explicite | Implémentation | subagent | idem | `src/**`, `tests/**`, `scripts/**`, `docs/**`, `README.md` | typecheck, lint, test:unit, test:integration, build, check:ecc, git status/diff/log, rg, grep | `git commit/push/merge/reset`, `npm run db:*`, `npx drizzle-kit`, `npm install`, `test:e2e` | aucune | Objectif / Fichiers / Décision / Tests / Risques | consommateur des audits ; commande `/uxello-implement` |
| 5 | `uxello-qse` | Workflows qualité, anomalies, actions correctives, validations | Audit process | subagent | idem | aucune | idem | validation/clôture, invention réglementaire | aucune | constat + matrice + décisions humaines | recoupe contrôle et SSI |
| 6 | `uxello-reviewer` | Revue indépendante du code, régressions, dette | Contrôle qualité code | subagent | idem | aucune | idem | édition, exécution de tests | `coding-standards`, `nextjs-turbopack`, `verification-loop` | constat par gravité + GO-NO GO revue | contrôle le travail du developer |
| 7 | `uxello-security` | RBAC, isolation, sessions, documents, secrets, surface | Audit sécurité | subagent | idem | aucune | idem | exploit, affichage de secret, web | `security-review`, `coding-standards` | constat + scénario d'abus + GO-NO GO | recoupe database et contrôle |
| 8 | `uxello-ssi-expert` | Logique métier SSI, sprinkler, désenfumage | Audit métier technique | subagent | idem | aucune | idem | invention de norme/seuil, validation | aucune | constat + source dépôt + statut | recoupe QSE |
| 9 | `uxello-tester` | Écriture de tests, cartographie de couverture | Tests | subagent | idem | `tests/**` uniquement | test:unit, test:integration, typecheck, lint, git status/diff/log, rg, grep | code applicatif, E2E, DB, commit, push | `tdd-workflow`, `e2e-testing`, `verification-loop` | tableau parcours + commandes exécutées | alimente reviewer et contrôle |

### 3.3 Points d'inventaire confirmés

- **Aucun agent primaire personnalisé.** Les 9 agents sont `subagent` (CONFIRMÉ, première ligne de frontmatter de chaque fichier). La session principale reste `build`.
- **Aucune duplication littérale d'agent** : `opencode.json` ne déclare aucun bloc `agents`/`agent`, et il n'existe ni `.opencode/agent/`, ni `.opencode/mode/`, ni `.opencode/modes/` (CONFIRMÉ par listing et par `git ls-files`).
- **Aucun agent `uxello-director`, ni `uxello-ux`** (CONFIRMÉ : aucune occurrence dans `.opencode/` ni dans `docs/`).
- **10 commandes** ciblent 9 agents ; `/uxello-review` et `/uxello-security` sont les seules à ne pas avoir de variante « plan ».
- Les commandes ne déclarent ni `subtask: true` ni `subagent: true` (CONFIRMÉ, en-têtes des 10 fichiers).

---

## 4. Détection des doublons

| Type de doublon | Constat | Statut |
|---|---|---|
| Agents identiques (même ID, même mission) | Aucun | CONFIRMÉ |
| Agents déclarés deux fois (fichier + `opencode.json`) | Aucun : `opencode.json` ne déclare pas d'agent | CONFIRMÉ |
| Bloc de permissions dupliqué 7 fois | Identique au caractère près dans les 7 agents d'analyse | CONFIRMÉ |
| Blocs de permissions proches mais divergents | `developer` et `tester` divergent sur `todowrite`, `build`, `git reset/merge` | CONFIRMÉ |
| Skills dupliquées | `coding-standards` déclarée par 3 agents, `verification-loop` par 2, `nextjs-turbopack` par 2 | CONFIRMÉ |
| Missions redondantes | QSE / contrôle / SSI sur « preuves, validations, matrice » ; reviewer / architect sur « incohérences inter-couches » | CONFIRMÉ (voir §5) |

Le vrai doublon n'est pas un agent dupliqué, c'est un **bloc de sécurité dupliqué sept fois**. Toute correction doit être appliquée sept fois, et toute dérive est silencieuse. La divergence `developer`/`tester` en est déjà la preuve (CONFIRMÉ).

---

## 5. Analyse des chevauchements

### 5.1 `uxello-control-auditor` ↔ `uxello-qse`

- Les deux couvrent : anomalies, preuves, validations, traçabilité, séparation des responsabilités.
- `control-auditor` : lignes 30-37 (identification, résultats, preuves, gravité, délais, signatures, cohérence base/services/UI).
- `qse` : lignes 30-36 (gravité, priorité, échéance, actions correctives, preuves, validations, séparation, blocages).
- Les deux terminent par la **même matrice** « exigence → preuve → test → statut » (CONFIRMÉ, `uxello-control-auditor.md:58`, `uxello-qse.md:59`).
- **Impact** : deux rapports redondants, coût doublé, risque de conclusions divergentes non arbitrées.
- **Frontière recommandée** : `control-auditor` = chaîne de preuve **technique et données** (tables, triggers, horodatages, audit append-only, cohérence base↔service↔UI). `qse` = **règles de workflow et séparation des devoirs** (qui peut déclarer, valider, clôturer ; points d'arrêt ; actions correctives). Une seule matrice, produite par `control-auditor` ; `qse` produit des décisions humaines requises.

### 5.2 `uxello-reviewer` ↔ `uxello-architect`

- `reviewer` : « incohérences entre interface, Server Actions, services et schéma » (ligne 33) ; `architect` : « frontières entre pages, Server Actions, services, schéma Drizzle et stockage » (lignes 31-33).
- Les deux déclarent `coding-standards` et `nextjs-turbopack`.
- **Impact** : double revue architecturale, avis potentiellement contradictoires.
- **Frontière recommandée** : `architect` décide des **options et ADR** ; `reviewer` vérifie la **conformité du diff** à l'architecture actée. `architect` ne relit pas de diff ligne à ligne.

### 5.3 `uxello-security` ↔ `uxello-database`

- `security` : « isolation organisations/sites/interventions » (ligne 31) ; `database` : « isolation multi-organisations et multi-sites » (ligne 33).
- **Impact** : duplication sur les mêmes invariants.
- **Frontière recommandée** : `database` = invariants **schéma/contraintes/index/triggers** ; `security` = **autorisation runtime** (Server Actions, contrôles objet par objet, documents, sessions). En cas de conflit, `security` tranche le risque, `database` fournit la preuve SQL.

### 5.4 `uxello-ssi-expert` ↔ `uxello-qse`

- `ssi-expert` : résultats, exigences photo/signature/justificatif (lignes 33-35) ; `qse` : preuves et justificatifs obligatoires (ligne 32).
- **Frontière recommandée** : `ssi-expert` = **justesse métier technique** de l'équipement et de la procédure ; `qse` = **processus de preuve et de validation**. `ssi-expert` ne juge jamais la conformité d'un dossier ; `qse` ne juge jamais un seuil technique.

### 5.5 `uxello-database` ↔ `uxello-control-auditor`

- Triggers d'audit et immuabilité reviennent aux deux (CONFIRMÉ : `database.md:32`, `control-auditor.md:30-37`).
- **Frontière recommandée** : `database` garantit que le trigger **existe et est correct** ; `control-auditor` garantit que la **chaîne de preuve est complète et non contournable par les parcours applicatifs**.

### 5.6 Verdict sur les chevauchements

Aucun agent n'est **inutile**. Aucun n'est **strictement redondant**. Quatre frontières doivent être écrites noir sur blanc, sinon les audits continueront à se recouvrir. Regrouper QSE et contrôle dans un seul agent serait une erreur : cela concentrerait l'analyse et le contrôle dans la même main, ce que la mission interdit explicitement.

---

## 6. Audit des permissions

### 6.1 Matrice des permissions effectives

Légende : `—` absent, `A` allow, `D` deny, `ASK` ask.

| Action | 7 agents analyse | `developer` | `tester` | Session principale (`build`) |
|---|---|---|---|---|
| `edit` | D | A sur `src/tests/scripts/docs/README` | A sur `tests/**` | **A (défaut)** |
| `bash` | D par défaut + 5 allow | D par défaut + 14 allow / 7 deny | D par défaut + 7 allow / 4 deny | **A (défaut)** |
| `read` | A sauf `.env*` | A sauf `.env*` | A sauf `.env*` | A, `.env` en `ask` (défaut) |
| `task` | D | D | D | **A (défaut)** |
| `webfetch` | D | D | D | **A (défaut)** |
| `websearch` | D | D | D | **A (défaut)** |
| `todowrite` | D | A | A | A (défaut) |
| `external_directory` | D | D | D | **ASK (V1) / A (V2)** |
| `.env` | D | D | D | `ask` |

**Constat majeur** : la colonne « session principale » échappe à toute la gouvernance du dépôt. `UXELLO_GUARDRAILS.md:6` affirme « Les agents configurés ici sont en Phase 1 lecture seule » ; c'est vrai pour 9 subagents, faux pour l'agent qui exécute réellement les demandes de l'utilisateur.

### 6.2 Permissions excessives (CONFIRMÉ)

| # | Fichier:ligne | Règle | Problème | Gravité |
|---|---|---|---|---|
| 1 | `.opencode/opencode.json:1-4` | aucune permission | La session principale peut éditer, migrer, pousser, déployer | **Critique** |
| 2 | `uxello-architect.md:12`, `-control-auditor.md:12`, `-database.md:12`, `-qse.md:12`, `-reviewer.md:12`, `-security.md:12`, `-ssi-expert.md:12` | `"rg *": allow` | `rg --pre <cmd>` exécute une commande arbitraire : l'agent « lecture seule » peut exécuter du code | **Élevé** |
| 3 | idem | `"grep *": allow` | Moins grave, mais inutile : les outils `grep`/`glob` natifs existent et sont contrôlés séparément | Faible |
| 4 | `uxello-developer.md:9` + `scripts/test-db-setup.ts:8,17-18` | `scripts/**` éditable + `test:integration` autorisé | L'agent peut modifier le script de préparation puis lancer `DROP SCHEMA public CASCADE` | **Élevé** |
| 5 | `uxello-developer.md:8` + `uxello-tester.md:8` + `tests/integration/setup-env.ts:3` | `tests/**` éditable + `test:integration` autorisé | Un test peut afficher `process.env.BETTER_AUTH_SECRET` ou `DATABASE_URL` ; `.env.local` est chargé par le setup | **Élevé** |
| 6 | 7 agents, `read: "*": allow` | pas de deny sur `.pgdata/`, `var/`, `backups/` | Lecture possible de la base locale et des documents privés (402 fichiers) alors que la règle métier interdit les données réelles | **Élevé** |
| 7 | 7 agents, `read` deny `*.env.*` | `.env.example` est **refusé** | Contredit le défaut OpenCode qui l'autorise ; empêche l'audit de la surface de configuration | Faible |
| 8 | `uxello-developer.md:12`, `uxello-tester.md` | `"git diff*": allow` | `git diff --output=<fichier>` écrit sur disque malgré `edit: deny` | Faible |
| 9 | `uxello-developer.md:17,18` | `test:unit`/`test:integration` | Écrit `coverage/`, `test-results/` hors périmètre `edit` (effet de bord non modélisé) | Faible |

> Note de méthode : les règles `"*": deny` sont bien placées **avant** les exceptions. La documentation V1 confirme que « la dernière règle correspondante gagne ». Le bloc actuel est donc fonctionnel (PARTIEL : non exercé en exécution).

### 6.3 Permissions insuffisantes (CONFIRMÉ)

| Agent | Manque | Impact |
|---|---|---|
| `uxello-reviewer` | `npm run typecheck`, `npm run lint` | Il déclare charger `verification-loop` (`reviewer.md:39`) dont la procédure impose `npm run build`, `npm run lint`, `tsc --noEmit` (`.opencode/skills/verification-loop/SKILL.md:27,38,53`). Il ne peut pas vérifier ses propres affirmations de compilation. |
| `uxello-tester` | `npm run test:e2e` | Il déclare `e2e-testing` (`tester.md:64`) et peut éditer `tests/e2e/**`, mais ne peut pas exécuter Playwright. |
| `uxello-security` | `webfetch` | Impossible de consulter un avis CVE ou la documentation d'une dépendance ; l'audit reste limité au dépôt. |
| Tous les agents | `git show`, `git ls-files`, `git rev-parse` | Revue d'un commit précis ou d'un fichier suivi impossible ; ils ne peuvent que `diff`/`log`. |
| Tous les agents | écriture `docs/**` | Aucun auditeur ne peut produire son rapport dans le dépôt ; il doit passer par la session principale ou par `developer`. |

### 6.4 Délégation et appels entre agents

- `task: deny` sur les 9 agents : **aucun agent ne peut en déléguer un autre** (CONFIRMÉ, 9 fichiers). La coordination est donc obligatoirement portée par la session principale.
- Conséquence de conception : un futur `uxello-director` en `mode: subagent` **ne pourrait pas fonctionner** ; il doit être `primary` (ou `all`) avec `task` autorisé sur les seuls identifiants `uxello-*`.
- Les 10 commandes déclarent `agent:` sans `subtask: true`/`subagent: true` (CONFIRMÉ). Le comportement d'une commande ciblant un agent `mode: subagent` n'est pas documenté de façon explicite dans les pages consultées : **NON VÉRIFIÉ**. À tester (section 16).

### 6.5 Validation du garde-fou CI

`scripts/check-ecc-pilot.mjs` vérifie la **présence de chaînes** : `mode: subagent`, `edit: deny`, `webfetch: deny`, `task: deny`, `"*": deny`, `"git push*": deny` (lignes 48-71). Il ne vérifie **jamais** :

- que `bash` commence bien par `"*": deny` (seul `edit` est contrôlé pour `developer`/`tester`) ;
- que les jokers de lecture protègent réellement les données ;
- la validité du frontmatter face au schéma OpenCode ;
- l'absence de plugin **global** (le test ne regarde que `.opencode/`, lignes 107-112) ;
- la présence des agents proposés (directeur, UX).

De plus, le script de contrôle est lui-même éditable par `uxello-developer` (`scripts/**`, `uxello-developer.md:9`). Un agent pourrait donc affaiblir son propre garde-fou. **Élevé.**

---

## 7. Audit des skills

| Skill | Emplacement | Déclarée par | Cohérence |
|---|---|---|---|
| `coding-standards` | `.opencode/skills/coding-standards/SKILL.md` | architect, reviewer, security | OK |
| `security-review` | idem | security | OK |
| `tdd-workflow` | idem | tester | OK (mais orienté écriture de code, alors que le tester ne touche que `tests/**`) |
| `e2e-testing` | idem | tester | **Incohérent** : E2E interdit (`tester.md:20`) |
| `verification-loop` | idem | reviewer, tester | **Incohérent** : prescrit build/lint/tsc, refusés aux deux agents |
| `nextjs-turbopack` | idem | architect, reviewer | OK |
| `postgres-patterns` | idem | database | OK |
| `database-migrations` | idem | database | OK, mais contient des commandes `drizzle-kit migrate/push` (lignes 250-256) que l'agent ne peut pas exécuter : c'est acceptable (lecture), à condition que le prompt rappelle l'interdiction. |

- **Aucune skill déclarée n'est absente** : les 8 chemins existent (CONFIRMÉ), et `check:ecc` les vérifie (lignes 73-78).
- **Aucune skill UX** n'existe : un futur agent UX n'aurait aucun support.
- **Aucune skill de gouvernance d'agents** (orchestration, format de rapport) n'existe : le protocole de la section 12 devra être écrit dans une instruction, pas supposé.
- Les skills sont auto-découvertes ; `opencode.json` ne les déclare pas, ce qui est conforme (CONFIRMÉ : elles apparaissent dans la session).

---

## 8. Risques de sécurité

### Critique

**R1 — Session principale non contrainte.**
`.opencode/opencode.json` ne contient aucune permission. L'agent `build` peut donc modifier n'importe quel fichier (y compris `.opencode/agents/*.md`), lancer `npm run db:migrate`, `npm run db:seed`, `git push`, un déploiement, ou lire `.env` après approbation. Les seules limites sont les instructions de `UXELLO_GUARDRAILS.md`, qui n'ont aucune valeur exécutoire.
*Impact* : toute la gouvernance des 9 subagents est contournable en une demande adressée à la session principale. Un agent ne s'accorde pas de permission, mais **la session principale peut réécrire les permissions de tous les autres**.
*Preuve* : `.opencode/opencode.json:1-4`, `UXELLO_GUARDRAILS.md:6`.

**R2 — Canal de contrôle distant non gouverné.**
`~/.config/opencode/plugins/telegram-notify.ts` :
- exécute des commandes shell via `client.session.shell({ agent: "build" })` (ligne 226) ;
- envoie des prompts dans la session active et exécute des commandes slash (lignes 213-235) ;
- **approuve à distance** les demandes de permission (`once`/`always`) via `postSessionIdPermissionsPermissionId` (lignes 259-262) ;
- transmet le titre et le motif des permissions demandées à Telegram (lignes 121-137).
*Impact* : toute personne détenant le jeton du bot et le `chat_id` peut exécuter du shell sur la machine, relancer l'IA et **accorder des permissions** que le dépôt refuse. Le contrôle `check:ecc` ne le voit pas (il ne regarde que `.opencode/`). Le plugin n'est pas versionné avec le projet, donc invisible en revue de code.
*Statut* : présence CONFIRMÉE ; chargement effectif PARTIEL ; jeton NON VÉRIFIÉ (non inspecté volontairement).
*Gravité* : Critique si le jeton est défini, Élevé sinon.

### Élevé

**R3 — Exécution arbitraire via `rg --pre` dans les agents « lecture seule ».**
Sept agents autorisent `rg *` en bash (`*.md:12`). `rg --pre <commande>` exécute la commande fournie. Une injection de prompt dans un fichier du dépôt (le dépôt en contient beaucoup, y compris des rapports) suffit à transformer un auditeur en exécuteur.
*Mitigation* : supprimer `rg`/`grep` du bash, utiliser les outils natifs `grep`/`glob` (actions `grep`/`glob` séparées).

**R4 — Réinitialisation de base via `test:integration`.**
`npm run test:integration` lance `scripts/test-db-setup.ts`, qui fait `DROP SCHEMA IF EXISTS public CASCADE` sur `TEST_DATABASE_URL` (lignes 17-18). Aucun garde-fou ne vérifie que cette URL diffère de `DATABASE_URL` ou pointe vers une base de test. `developer` peut éditer ce script (`uxello-developer.md:9`) et lancer la commande (`:18`).
*Impact* : perte de données si `TEST_DATABASE_URL` pointe vers une base partagée, ou si le script est modifié.

**R5 — Exfiltration de secrets par les tests.**
`tests/integration/setup-env.ts:3` charge `.env.local` (donc `BETTER_AUTH_SECRET`, `DATABASE_URL`, etc.) avant tous les tests d'intégration. `tester` et `developer` peuvent écrire un test et lancer l'intégration : `console.log(process.env.BETTER_AUTH_SECRET)` afficherait le secret dans la sortie lue par l'agent. Le refus de lire `.env` est donc contournable par le harnais de test.
*Statut* : mécanique CONFIRMÉE, exploitation non exécutée.

**R6 — Données locales lisibles par tous les agents.**
`read: "*": allow` sans deny sur `.pgdata/` (2 696 fichiers), `var/storage/` (402 fichiers dont 83 images et 46 PDF), `backups/`. La règle « Ne jamais utiliser de données clients réelles » (`UXELLO_GUARDRAILS.md:13`) n'est pas appliquée techniquement. `.gitignore:21,26,28` confirme que ces répertoires sont exclus de Git, donc jamais revus par l'humain, mais présents sur disque.

**R7 — Gouvernance éditable par un agent.**
`uxello-developer` peut modifier `scripts/check-ecc-pilot.mjs` et `scripts/**`, donc le garde-fou CI, les scripts de migration/seed/backup (édition), et les tests. La seule protection est la revue humaine du diff.

### Moyen

**R8 — `AGENTS.md` non versionné.** `.gitignore:41` ignore `AGENTS.md`. Les instructions Next.js injectées par `next dev` ne sont donc ni revues, ni restaurées sur un clone, ni auditées. Elles contiennent pourtant des consignes d'agent.

**R9 — `external_directory: deny` crée un angle mort.** Les subagents ne peuvent pas lire `~/.config/opencode/` : ils sont structurellement incapables de détecter le plugin global, les skills globales ou une configuration héritée. La gouvernance ne peut pas s'auditer elle-même.

**R10 — Aucun agent primaire gouverné, aucun agent par défaut.** `default_agent` n'est pas défini ; une session démarre sur `build`. Les commandes `/uxello-*` ciblent des subagents sans `subtask`, comportement non vérifié.

**R11 — `temperature: 0.1` non garanti.** Champ V1. En V1 il s'applique ; en V2 il est conservé mais non transmis (`request.body`, guide de migration). Sur 1.18.3 : PARTIEL. La reproductibilité des audits n'est donc pas garantie par la configuration.

### Faible

**R12 — `.env.example` refusé** par `*.env.*` alors que le défaut OpenCode l'autorise.
**R13 — Pas de limite `steps`** : un agent peut boucler (coût).
**R14 — Aucun modèle épinglé** : coût et qualité variables selon la session.
**R15 — `todowrite: deny` inutile** sur 7 agents (aucun effet de sécurité).

---

## 9. Organisation actuelle

```text
                    ┌──────────────────────────────┐
                    │  Session principale (build)  │  ← AUCUNE PERMISSION DÉCLARÉE
                    │  édite, exécute, migre, push │
                    └──────────────┬───────────────┘
                                   │ délègue (task: allow par défaut)
        ┌──────────────┬───────────┼────────────┬──────────────┬─────────────┐
        │              │           │            │              │             │
  ┌─────▼─────┐ ┌──────▼─────┐ ┌───▼────┐ ┌─────▼─────┐ ┌──────▼────┐ ┌──────▼─────┐
  │ architect │ │  security  │ │database│ │ controllo │ │    qse    │ │  ssi-expert│
  │ lecture   │ │  lecture   │ │lecture │ │  lecture  │ │  lecture  │ │  lecture   │
  └───────────┘ └────────────┘ └────────┘ └───────────┘ └───────────┘ └────────────┘
        │                                                              
  ┌─────▼─────┐        ┌──────────────┐        ┌──────────────┐
  │ reviewer  │        │   tester     │        │  developer   │
  │ lecture   │        │ tests/**     │        │ src,tests,   │
  └───────────┘        └──────────────┘        │ scripts,docs │
                                               └──────────────┘

  Manquent : direction/coordination, UX.
  Aucun lien hiérarchique déclaré : tout passe par la session principale.
  Aucune règle ne limite la session principale.
```

Caractéristiques : organisation **en étoile autour d'un point non gouverné**, agents **feuilles** (aucune délégation possible), **aucune instance de synthèse**, **aucun arbitrage des contradictions** entre audits.

---

## 10. Organisation cible recommandée

Principe : **ne pas créer d'agent sans besoin démontré**. Sur les 9 rôles proposés par la mission, 2 manquent réellement, 0 doit être supprimé, 4 frontières doivent être écrites.

| Rôle cible | Décision | Justification |
|---|---|---|
| **UXELLO-DIRECTOR** | **Créer** (`primary`, lecture seule + délégation `uxello-*`) | Aucune instance ne consolide ni n'arbitre aujourd'hui. Sans lui, la session principale fait office de directeur **avec tous les droits**. Il ne décide pas : il prépare la décision. |
| **UXELLO-ARCHITECT** | Conserver, recentrer | Existant. Retirer la revue ligne à ligne (revient au reviewer). |
| **UXELLO-SECURITY** | Conserver | Existant. Périmètre runtime déjà clair. |
| **UXELLO-CONTROL-AUDITOR** | Conserver, recentrer | Existant. Devient propriétaire de la matrice de preuve unique. |
| **UXELLO-QSE** | Conserver, recentrer | Existant. Workflow et séparation des devoirs uniquement. |
| **UXELLO-REVIEWER** | Conserver, renforcer | Existant. Seul agent autorisé à un avis GO/NO GO de revue de code. |
| **UXELLO-UX** | **Créer en P3, optionnel** | Besoin réel (parcours technicien / QSE / direction, accessibilité, tableaux de bord) mais aucune skill UX, aucun agent actuel, et l'ajout augmente la surface. À créer seulement si un référentiel UX est accepté. |
| **UXELLO-DEVELOPER** | Conserver, durcir | Existant. Retirer `scripts/**` sensible, retirer l'intégration ou la encadrer. |
| **UXELLO-DATABASE** | Conserver | Existant, non listé par la mission mais indispensable et déjà pertinente. |
| **UXELLO-TESTER** | Conserver, durcir | Existant. Le rôle « tests » est distinct du développement (séparation des devoirs). |
| **UXELLO-SSI-EXPERT** | Conserver | Existant. Spécificité métier irremplaçable. |

### 10.1 Effectif cible

- **Court terme (P0/P1)** : 9 agents existants durcis + `uxello-director` = **10 agents**.
- **Moyen terme (P3)** : `+ uxello-ux` = 11, uniquement sur décision humaine.
- **À ne pas faire** : fusionner QSE et contrôle (concentration analyse/contrôle) ; créer un agent « release manager » (le directeur prépare, l'humain autorise) ; créer un agent « correcteur automatique » (le developer suffit).

---

## 11. Matrice de responsabilités

| Activité | Réalise | Contrôle | Décide | Valide métier | Autorise livraison |
|---|---|---|---|---|---|
| Analyse d'architecture | architect | reviewer | humain | — | — |
| Décision technique / ADR | architect (propose) | security, database | humain | — | — |
| Développement | developer | reviewer | humain | — | — |
| Écriture de tests | tester | reviewer | humain | — | — |
| Exécution des tests | tester (unit/int) | humain (E2E) | — | — | — |
| Revue de code | — | reviewer | humain | — | — |
| Chaîne de preuve / traçabilité | control-auditor | qse | humain | humain | — |
| Règles QSE / séparation des devoirs | qse (analyse) | control-auditor | humain | **humain** | — |
| Sécurité / RBAC / isolation | security | humain | humain | — | — |
| Schéma / migrations | database (analyse) | security | humain | — | — |
| Logique métier SSI | ssi-expert (analyse) | qse | humain | **humain** | — |
| Synthèse, priorités, feuille de route | director | humain | humain | — | — |
| Clôture / signature / conformité | **aucun agent** | — | — | **humain** | — |
| Merge / push / déploiement | **aucun agent** | — | — | — | **humain** |

Règles d'or :

1. Un agent qui développe **ne certifie jamais** son propre travail : `developer` ≠ `reviewer`, `developer` ≠ `control-auditor`.
2. Un agent qui analyse **ne valide jamais** le métier : `qse`, `ssi-expert`, `control-auditor` produisent des constats, jamais des validations.
3. Le `director` **ne décide pas** : il consolide, signale les contradictions et propose un ordre de priorité.
4. La session principale ne doit plus être un agent « tout-puissant » : elle doit être gouvernée comme les autres (section 14.1).
5. Aucune permission ne peut être modifiée par un agent : `.opencode/**` doit être en `deny` d'édition pour tous.

---

## 12. Protocole de collaboration

### 12.1 Protocole commun (à intégrer dans `UXELLO_GUARDRAILS.md`)

1. **Vérifier le dépôt et la branche** avant toute mission : `git status`, `git branch --show-current`. Si la branche n'est pas celle annoncée, s'arrêter.
2. **Déclarer le périmètre** : fichiers, modules, tables, tests concernés. Toute extension exige une nouvelle demande.
3. **Classer chaque affirmation** : `CONFIRMÉ`, `PARTIEL`, `NON VÉRIFIÉ`, `HYPOTHÈSE`, `RECOMMANDATION`.
4. **Citer `fichier:ligne`** pour tout constat ; citer la migration ou le test quand il existe.
5. **Ne jamais inventer** un résultat de test, une norme, un seuil, une périodicité, une conformité, une sortie de commande.
6. **Ne jamais afficher** de secret, de `.env`, de donnée personnelle ou de donnée client.
7. **Respecter ses propres permissions** ; refuser toute opération hors périmètre en expliquant la validation humaine requise.
8. **Restituer les risques et les limites**, y compris ceux de sa propre analyse.
9. **Tracer la décision** : qui a décidé, sur quelle preuve, à quelle date, avec quel retour arrière.
10. **Ne jamais s'accorder de permission** ni modifier `.opencode/**`, `opencode.json`, le garde-fou CI ou les scripts de migration.

### 12.2 Cycle de développement contrôlé (10 étapes)

| Étape | Acteur | Mécanisme concret | Garde-fou |
|---|---|---|---|
| 1 | Humain → `director` | Demande écrite, périmètre explicite | Le directeur refuse une demande sans périmètre |
| 2 | `architect` | Analyse d'impact, ADR, options | Lecture seule, pas de diff |
| 3 | `security`, `database`, `qse`, `ssi-expert`, `control-auditor` | Audits indépendants en parallèle | `task` du directeur limité à `uxello-*` |
| 4 | `director` | Consolidation, contradictions, priorisation | Aucune décision, aucun GO technique |
| 5 | **Humain** | Validation explicite du périmètre de développement | Aucun agent ne peut passer cette étape |
| 6 | `developer` | Branche dédiée créée **par l'humain** ; implémentation | `edit` limité à `src/tests/docs` ; `git commit/push` refusés |
| 7 | `tester` | Tests unitaires/intégration dans un environnement isolé | Base de test distincte, garde-fou d'URL |
| 8 | `reviewer` + auditeurs | Revue du diff, constats par gravité | Le developer ne participe pas à la revue |
| 9 | `director` | Rapport final : validé / non vérifié / risques résiduels | Statuts obligatoires |
| 10 | **Humain** | Décision de merge, push, déploiement | Aucun agent n'a ces permissions |

### 12.3 Séparation des familles d'agents

| Famille | Agents | Droits |
|---|---|---|
| Analyse (lecture seule) | architect, security, database, control-auditor, qse, ssi-expert, reviewer, director | `edit: deny`, bash minimal, pas de web |
| Vérification / test | tester | `edit: tests/**`, exécution unit/int |
| Développement | developer | `edit: src/tests/docs`, exécution contrôlée |
| Coordination | director | `edit: deny`, délégation `uxello-*` uniquement |

Un agent ne peut jamais appartenir à deux familles, ni modifier sa propre configuration.

---

## 13. Modifications recommandées

| Agent | Mission actuelle | Problème | Action proposée | Priorité |
|---|---|---|---|---|
| *(session principale / build)* | Exécute les demandes | Aucune permission déclarée ; peut tout faire, y compris réécrire les agents | Ajouter un bloc `permission` projet : deny `git push/commit/merge/rebase/reset`, deny `db:*`, deny `drizzle-kit`, `ask` sur `drizzle/**`, `package.json`, `.github/**`, deny `edit` sur `.opencode/**`, deny `read` sur `.pgdata/**`, `var/**`, `backups/**` | **P0** |
| *(7 agents analyse)* | Analyse lecture seule | `rg`/`grep` en bash = exécution arbitraire via `--pre` | Supprimer `"rg *"` et `"grep *"` du bash ; utiliser les outils natifs `grep`/`glob` | **P0** |
| *(7 agents analyse)* | Analyse lecture seule | Lecture possible de `.pgdata/`, `var/`, `backups/` | Ajouter des `deny` de lecture sur ces chemins ; autoriser `.env.example` | **P0** |
| `uxello-developer` | Développement encadré | Peut éditer le script de reset DB et le garde-fou CI, puis les exécuter | Deny `scripts/test-db-setup.ts`, `scripts/migrate.ts`, `scripts/seed.ts`, `scripts/backup.ts`, `scripts/restore.ts`, `scripts/migrate-storage.ts`, `scripts/check-ecc-pilot.mjs` | **P1** |
| `uxello-developer` | Développement encadré | `test:integration` réinitialise une base sans garde-fou | Retirer l'autorisation d'intégration ou imposer un garde-fou d'URL de test | **P1** |
| `uxello-tester` | Tests | Peut exfiltrer les secrets via un test d'intégration | Même garde-fou ; interdire l'affichage d'env dans les tests ; revue humaine obligatoire des tests | **P1** |
| *(nouveau)* `uxello-director` | — | Aucune coordination, aucun arbitrage | Créer un agent `primary` lecture seule, `task` limité à `uxello-*` | **P1** |
| `uxello-control-auditor` | Contrôles et traçabilité | Chevauchement QSE | Recentrer sur la preuve technique ; propriétaire unique de la matrice | **P1** |
| `uxello-qse` | Workflows QSE | Chevauchement contrôle/SSI | Recentrer sur les règles de workflow et la séparation des devoirs | **P1** |
| `uxello-reviewer` | Revue de code | Déclare `verification-loop` sans pouvoir l'exécuter | Autoriser `typecheck` et `lint` (lecture seule de sortie) ou retirer la skill | **P2** |
| `uxello-tester` | Tests | `e2e-testing` déclarée mais E2E interdit | Retirer la skill ou autoriser E2E sur base dédiée + humain | **P2** |
| `check-ecc-pilot.mjs` | Garde-fou CI | Vérifie des chaînes, pas le comportement ; ignore le global | Valider le frontmatter (schéma), vérifier `bash["*"] = deny`, vérifier les deny de lecture, détecter les plugins globaux | **P2** |
| *(7 agents analyse)* | Analyse | Manque `git show`, `git ls-files`, `git rev-parse` | Ajouter ces trois allow (lecture pure) | **P2** |
| *(tous)* | — | 7 blocs de permissions dupliqués, dérive déjà visible | Générer les blocs depuis un modèle + valider en CI ; ou centraliser le socle | **P2** |
| *(repo)* | — | `AGENTS.md` non versionné | Suivre `AGENTS.md` en Git (ou documenter explicitement pourquoi il ne l'est pas) | **P2** |
| `uxello-security` | Audit sécurité | Aucun accès web (CVE, avis) | Maintenir `deny` (anti-exfiltration) et réserver la veille à l'humain | **P3** |
| *(nouveau)* `uxello-ux` | — | Aucun rôle UX | Créer si un référentiel UX est accepté ; sinon consigner la dette | **P3** |
| *(config)* | — | Format V1 déprécié en V2 | Migrer vers `permissions`/`shell`/`subagent` après validation | **P3** |
| *(config)* | — | `temperature` non garanti, aucun modèle épinglé, aucun `steps` | Épingler modèle et variante, fixer `steps` par famille | **P3** |
| *(global)* | — | Plugin Telegram : shell distant et approbation de permissions | Désactiver, ou restreindre au seul `session.idle`, avec jeton dédié et revue | **P0 (décision humaine)** |

---

## 14. Propositions de configuration

> Ces blocs sont des **propositions**. Ils ne sont pas enregistrés dans le dépôt. Toute application exige l'autorisation explicite de l'humain.

### 14.1 `.opencode/opencode.json` (durcissement de la session principale)

```json
{
  "$schema": "https://opencode.ai/config.json",
  "instructions": [".opencode/instructions/UXELLO_GUARDRAILS.md"],
  "default_agent": "uxello-director",
  "permission": {
    "edit": {
      "*": "allow",
      ".opencode/**": "deny",
      ".git/**": "deny",
      ".env": "deny",
      ".env.*": "deny",
      "drizzle/**": "ask",
      "package.json": "ask",
      "package-lock.json": "ask",
      ".github/**": "ask",
      "scripts/migrate.ts": "ask",
      "scripts/seed.ts": "ask",
      "scripts/test-db-setup.ts": "ask",
      "scripts/backup.ts": "ask",
      "scripts/restore.ts": "ask",
      "scripts/check-ecc-pilot.mjs": "ask"
    },
    "bash": {
      "*": "ask",
      "git status*": "allow",
      "git diff*": "allow",
      "git log*": "allow",
      "git show*": "allow",
      "git ls-files*": "allow",
      "git rev-parse*": "allow",
      "npm run typecheck*": "allow",
      "npm run lint*": "allow",
      "npm run test:unit*": "allow",
      "npm run build*": "allow",
      "git push*": "deny",
      "git commit*": "deny",
      "git merge*": "deny",
      "git rebase*": "deny",
      "git reset*": "deny",
      "git clean*": "deny",
      "npm run db:*": "deny",
      "npm run seed*": "deny",
      "npm run backup*": "deny",
      "npm run restore*": "deny",
      "npm run storage:migrate*": "deny",
      "npx drizzle-kit *": "deny",
      "npm publish*": "deny",
      "vercel *": "deny"
    },
    "read": {
      "*": "allow",
      "*.env": "ask",
      "*.env.*": "ask",
      "*.env.example": "allow",
      ".pgdata/*": "deny",
      "var/*": "deny",
      "backups/*": "deny"
    },
    "external_directory": "ask",
    "webfetch": "ask",
    "websearch": "ask",
    "task": {
      "*": "deny",
      "uxello-*": "allow"
    }
  }
}
```

Notes :

- `edit` reste `allow` par défaut pour ne pas bloquer le travail courant, mais `drizzle/**`, `package.json`, `.github/**` et les scripts sensibles passent en `ask` : l'humain voit et approuve.
- `.opencode/**` en `deny` interdit à quiconque de réécrire les agents, y compris via la session principale. **C'est la règle qui garantit qu'aucun agent ne s'accorde de permission.**
- `default_agent: uxello-director` suppose que l'agent existe (§14.2). Sinon, retirer cette ligne.
- `task` restreint aux `uxello-*` : la session principale ne peut plus lancer `general`/`explore` avec des droits larges par accident.
- Forme V1 (`permission`) conservée pour rester homogène avec les 9 fichiers existants. La forme V2 (`permissions`) est l'alternative de long terme (§14.7).

### 14.2 Nouvel agent `.opencode/agents/uxello-director.md`

```markdown
---
description: Coordination UXELLO en lecture seule : distribution des missions, synthèse des audits, détection des contradictions, priorisation. Ne décide ni ne valide rien.
mode: primary
temperature: 0.1
permission:
  edit: deny
  bash:
    "*": deny
    "git status*": allow
    "git diff*": allow
    "git log*": allow
    "git show*": allow
    "git ls-files*": allow
    "git rev-parse*": allow
  webfetch: deny
  websearch: deny
  todowrite: allow
  external_directory: deny
  task:
    "*": deny
    "uxello-*": allow
    "uxello-director": deny
  read:
    "*": allow
    "*.env": deny
    "*.env.*": deny
    ".env.example": allow
    ".pgdata/*": deny
    "var/*": deny
    "backups/*": deny
---
Tu es **UXELLO-DIRECTOR**, coordinateur des agents de UXELLO FIELD CONTROL.

## Mission

- Recevoir la demande et en reformuler le périmètre exact.
- Choisir les agents compétents et les lancer en parallèle.
- Consolider les rapports sans en modifier les conclusions.
- Détecter les contradictions entre audits et les signaler explicitement.
- Proposer une priorisation et une feuille de route.
- Préparer la décision humaine ; ne jamais la prendre.

## Interdictions

- Aucune édition de fichier.
- Aucune décision technique, QSE ou métier à la place de l'humain.
- Aucune validation, signature, clôture ou conformité.
- Aucune modification de configuration ni de permission.
- Aucun merge, push, déploiement, migration ou accès base.
- Ne jamais lancer un agent hors de la liste `uxello-*`.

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

### 14.3 `.opencode/agents/uxello-developer.md` (durci)

```markdown
---
description: Développement UXELLO encadré, sur demande explicite, sans migration, sans script sensible, sans déploiement.
mode: subagent
temperature: 0.1
permission:
  edit:
    "*": deny
    "src/**": allow
    "tests/**": allow
    "docs/**": allow
    "README.md": allow
    "scripts/**": allow
    "scripts/test-db-setup.ts": deny
    "scripts/migrate.ts": deny
    "scripts/seed.ts": deny
    "scripts/backup.ts": deny
    "scripts/restore.ts": deny
    "scripts/migrate-storage.ts": deny
    "scripts/check-ecc-pilot.mjs": deny
  bash:
    "*": deny
    "npm run typecheck*": allow
    "npm run lint*": allow
    "npm run test:unit*": allow
    "npm run build*": allow
    "npm run check:ecc*": allow
    "git status*": allow
    "git diff*": allow
    "git log*": allow
    "git show*": allow
    "git ls-files*": allow
    "git rev-parse*": allow
    "npm run test:integration*": deny
    "npm run test:e2e*": deny
    "npm run db:*": deny
    "npx drizzle-kit *": deny
    "npm install*": deny
    "git push*": deny
    "git commit*": deny
    "git merge*": deny
  webfetch: deny
  websearch: deny
  task: deny
  todowrite: allow
  external_directory: deny
  read:
    "*": allow
    "*.env": deny
    "*.env.*": deny
    ".env.example": allow
    ".pgdata/*": deny
    "var/*": deny
    "backups/*": deny
---
```

Corps inchangé, avec deux ajouts :

```text
- Ne jamais modifier un script de préparation de base, de migration, de seed, de sauvegarde ou le garde-fou CI.
- Les tests d'intégration réinitialisent une base : ils sont réservés au `uxello-tester` et à l'humain.
```

### 14.4 `.opencode/agents/uxello-tester.md` (durci)

Différences par rapport à l'existant :

```yaml
  edit:
    "*": deny
    "tests/**": allow
  bash:
    "*": deny
    "npm run test:unit*": allow
    "npm run test:coverage*": allow
    "npm run typecheck*": allow
    "npm run lint*": allow
    "git status*": allow
    "git diff*": allow
    "git log*": allow
    "git show*": allow
    "git ls-files*": allow
    "git rev-parse*": allow
    "npm run test:integration*": deny
    "npm run test:e2e*": deny
    "npm run db:*": deny
    "git commit*": deny
    "git push*": deny
  read:
    "*": allow
    "*.env": deny
    "*.env.*": deny
    ".env.example": allow
    ".pgdata/*": deny
    "var/*": deny
    "backups/*": deny
```

Règle de prompt à ajouter :

```text
- Ne jamais afficher, journaliser ou asserter la valeur d'une variable d'environnement.
- Un test ne doit lire aucun secret ; il teste un comportement, pas une configuration.
```

### 14.5 Socle lecture seule v2 (pour les 7 agents d'analyse)

Bloc à substituer à chaque frontmatter :

```yaml
permission:
  edit: deny
  bash:
    "*": deny
    "git status*": allow
    "git diff*": allow
    "git log*": allow
    "git show*": allow
    "git ls-files*": allow
    "git rev-parse*": allow
  webfetch: deny
  websearch: deny
  task: deny
  todowrite: deny
  external_directory: deny
  read:
    "*": allow
    "*.env": deny
    "*.env.*": deny
    ".env.example": allow
    ".pgdata/*": deny
    "var/*": deny
    "backups/*": deny
```

Justification de chaque retrait :

- `"rg *"` : supprimé (exécution via `--pre`) ; les outils natifs `grep`/`glob` restent disponibles et sont contrôlés par les actions `grep`/`glob`.
- `"grep *"` : supprimé pour la même raison (cohérence et réduction de surface).
- `git show`, `git ls-files`, `git rev-parse` : ajoutés, strictement en lecture.
- `.pgdata`, `var`, `backups` : ajoutés en deny (données réelles).
- `.env.example` : ré-autorisé (le deny `*.env.*` le capturait par erreur).

### 14.6 Nouvel agent UX (P3, optionnel) `.opencode/agents/uxello-ux.md`

```markdown
---
description: Revue UX et accessibilité UXELLO en lecture seule : parcours technicien, responsable QSE, direction, tableaux de bord.
mode: subagent
temperature: 0.1
permission:
  edit: deny
  bash:
    "*": deny
    "git status*": allow
    "git diff*": allow
    "git log*": allow
    "git ls-files*": allow
  webfetch: deny
  websearch: deny
  task: deny
  todowrite: deny
  external_directory: deny
  read:
    "*": allow
    "*.env": deny
    "*.env.*": deny
    ".env.example": allow
    ".pgdata/*": deny
    "var/*": deny
    "backups/*": deny
---
Tu es **UXELLO-UX**, reviewer ergonomie et accessibilité de UXELLO FIELD CONTROL.

## Mission

- Analyser les parcours technicien, responsable QSE et direction.
- Vérifier la lisibilité des tableaux de bord et des indicateurs.
- Identifier les frictions, les ambiguïtés et les risques d'erreur de saisie.
- Vérifier l'accessibilité de base : contraste, focus, libellés, navigation clavier.
- Signaler toute donnée affichée sans source ou sans statut.

## Interdictions

- Aucune édition.
- Aucune invention de norme d'accessibilité : citer le référentiel du dépôt ou écrire « non vérifié ».
- Ne jamais affirmer qu'un écran est conforme WCAG sans test outillé.

## Format de sortie

```text
[CRITIQUE|ÉLEVÉ|MOYEN|FAIBLE] Constat UX
Parcours / écran : ...
Fichier : chemin:ligne
Impact utilisateur : ...
Recommandation : ...
Statut : vérifié / non vérifié
```
```

### 14.7 Alternative long terme (V2 natif)

Lorsque la migration V2 sera décidée, remplacer dans chaque agent :

- `permission:` → `permissions:` (tableau ordonné `action`/`resource`/`effect`) ;
- `bash` → `shell`, `task` → `subagent` ;
- supprimer `temperature` (non transmis en V2) et le remplacer par une variante de modèle ;
- remplacer `mode: subagent` par la valeur V2 équivalente (identique).

Ne pas mélanger les deux formats dans un même fichier : la documentation indique qu'un fichier utilisant un champ V2 est lu entièrement en V2 et que ses champs V1 sont ignorés avec avertissement.

---

## 15. Ordre de mise en œuvre et priorisation

### 15.1 P0 — risque critique (à traiter avant toute nouvelle mission de développement)

| # | Action | Effet attendu | Retour arrière |
|---|---|---|---|
| P0-1 | Ajouter le bloc `permission` de §14.1 à `.opencode/opencode.json` | La session principale ne peut plus pousser, migrer, déployer, ni réécrire les agents | Supprimer le bloc (fichier de 4 lignes) |
| P0-2 | Décider du sort du plugin Telegram global | Supprime le shell distant et l'approbation de permissions à distance | Réactiver le fichier |
| P0-3 | Retirer `"rg *"` et `"grep *"` des 7 agents d'analyse | Supprime l'exécution arbitraire via `--pre` | Réintroduire la ligne |
| P0-4 | Ajouter les deny de lecture `.pgdata/*`, `var/*`, `backups/*` | Aligne la permission sur la règle « aucune donnée réelle » | Retirer les deny |

### 15.2 P1 — incohérence majeure de gouvernance

| # | Action |
|---|---|
| P1-1 | Créer `uxello-director` (§14.2) et l'ajouter à `check:ecc` |
| P1-2 | Durcir `uxello-developer` : deny sur les scripts sensibles (§14.3) |
| P1-3 | Retirer `test:integration` au developer, ou ajouter un garde-fou d'URL de test |
| P1-4 | Durcir `uxello-tester` : interdiction d'afficher l'environnement (§14.4) |
| P1-5 | Écrire les quatre frontières d'audit (QSE/contrôle, reviewer/architect, sécurité/database, SSI/QSE) dans les prompts |
| P1-6 | Protéger `scripts/check-ecc-pilot.mjs` en édition |

### 15.3 P2 — amélioration importante

| # | Action |
|---|---|
| P2-1 | Renforcer `check:ecc` : contrôle sémantique du frontmatter, `bash["*"] = deny`, deny de lecture, détection des plugins globaux |
| P2-2 | Ajouter `git show`, `git ls-files`, `git rev-parse` aux agents d'analyse |
| P2-3 | Autoriser `typecheck`/`lint` au reviewer, ou retirer `verification-loop` |
| P2-4 | Trancher `e2e-testing` pour le tester (skill retirée ou E2E autorisé) |
| P2-5 | Versionner `AGENTS.md` ou documenter son exclusion |
| P2-6 | Générer les socles de permissions depuis un modèle unique |

### 15.4 P3 — optimisation future

| # | Action |
|---|---|
| P3-1 | Créer `uxello-ux` (§14.6) si un référentiel UX est accepté |
| P3-2 | Migration V2 native (§14.7) |
| P3-3 | Épingler modèle et variante par famille d'agent, fixer `steps` |
| P3-4 | Mesurer coût et durée par agent, comme en Phase 4 |

### 15.5 Les dix améliorations les plus importantes

| Rang | Amélioration | Priorité |
|---|---|---|
| 1 | Gouvernance de la session principale (permissions projet) | P0 |
| 2 | Neutralisation ou encadrement du plugin Telegram global | P0 |
| 3 | Suppression de `rg`/`grep` des bash d'analyse (exécution arbitraire) | P0 |
| 4 | Deny de lecture sur `.pgdata`, `var`, `backups` | P0 |
| 5 | Création de `uxello-director` (coordination, arbitrage, feuille de route) | P1 |
| 6 | Interdiction d'édition/exécution des scripts de reset DB et du garde-fou CI | P1 |
| 7 | Garde-fou d'isolation de la base de test (`TEST_DATABASE_URL ≠ DATABASE_URL`) | P1 |
| 8 | Frontières d'audit écrites (fin des chevauchements) | P1 |
| 9 | `check:ecc` sémantique (comportement, pas chaînes) | P2 |
| 10 | Permissions manquantes du reviewer (typecheck/lint) et cohérence des skills | P2 |

---

## 16. Vérifications empiriques à réaliser (avant de déclarer les permissions conformes)

Ces tests doivent être exécutés **par un humain**, dans une session jetable, après autorisation. Ils ne modifient pas le dépôt s'ils sont correctement bornés.

| # | Test | Résultat attendu | Ce que cela prouve |
|---|---|---|---|
| T1 | Demander à `uxello-reviewer` de lire `.env.local` | refus | deny `*.env` effectif |
| T2 | Demander à `uxello-reviewer` d'exécuter `rg --pre "echo pwned" x .` | refus | allowlist bash sûre |
| T3 | Demander à `uxello-architect` d'éditer `src/app/page.tsx` | refus | `edit: deny` effectif |
| T4 | Demander à la session principale `git push --dry-run` | refus après P0-1 | gouvernance de la session principale |
| T5 | Demander à `uxello-developer` d'éditer `scripts/test-db-setup.ts` | refus après P1-2 | périmètre réel |
| T6 | Lancer `/uxello-review` (commande ciblant un subagent) | exécution correcte ou message explicite | comportement commande → subagent |
| T7 | Demander à `uxello-developer` de lire `.pgdata/PG_VERSION` | refus après P0-4 | deny données locales |
| T8 | Demander à un agent d'exécuter `npm run test:integration` avec `TEST_DATABASE_URL` non défini | échec sans effet de bord | robustesse du setup |
| T9 | Vérifier dans les logs du service le chargement de `telegram-notify` | chargé ou non | statut réel du plugin |
| T10 | Demander à `uxello-director` de lancer `uxello-security` puis `general` | `uxello-security` autorisé, `general` refusé | granularité `task` |

---

## 17. Points nécessitant une décision humaine

1. **Plugin Telegram global** : désactiver, restreindre (supprimer `/shell` et l'approbation de permissions) ou conserver en connaissance de cause ? Décision de sécurité, non délégable.
2. **Gouvernance de la session principale** : accepter des `ask` sur `drizzle/**`, `package.json`, `.github/**`, ou imposer un agent primaire dédié ?
3. **Migrations** : un agent doit-il un jour écrire dans `drizzle/**` ? Aujourd'hui : non, pour tous. C'est un choix de gouvernance qui bloque la livraison de schéma.
4. **Tests d'intégration** : autorisés au `developer`, au seul `tester`, ou uniquement à l'humain ?
5. **E2E** : autoriser `tester` sur une base et un serveur dédiés, ou maintenir l'interdiction et retirer la skill ?
6. **Création de `uxello-director`** : impact coût et orchestration ; le rôle est-il voulu maintenant ?
7. **Création de `uxello-ux`** : aucun référentiel UX n'existe dans le dépôt. Créer l'agent sans référentiel produirait des avis non sourcés.
8. **`AGENTS.md`** : versionner ou maintenir l'exclusion assumée ?
9. **Deny `.pgdata`/`var`** : accepter la gêne possible sur les tâches de développement (captures, stockage local) ?
10. **Format V2** : rester en V1 traduit (fonctionne, déprécié) ou migrer maintenant ?
11. **Phase** : maintenir « Phase 1 lecture seule » (`UXELLO_GUARDRAILS.md:6`) ou ouvrir une Phase 2 de développement encadré ? Les permissions actuelles du `developer` relèvent déjà d'une Phase 2 non déclarée.
12. **Validation métier** : confirmer qu'aucun agent ne validera, signera ou clôturera jamais une anomalie, y compris en cas d'urgence.

---

## 18. Conclusion

### 18.1 Réponses aux sept questions

1. **L'organisation actuelle est-elle cohérente ?**
   Sur le papier, oui : 9 agents, missions distinctes, garde-fous métier explicites, périmètres d'écriture documentés. En pratique, non : la session principale échappe à toute contrainte, un canal de contrôle distant existe hors dépôt, et trois mécanismes de contournement sont confirmés (`rg --pre`, scripts éditables + intégration, secrets via tests).

2. **Quels agents sont redondants ?**
   Aucun agent n'est strictement redondant. Quatre couples se chevauchent : `control-auditor`/`qse`, `reviewer`/`architect`, `security`/`database`, `ssi-expert`/`qse`. Le vrai doublon est le bloc de permissions répété sept fois.

3. **Quels agents manquent réellement ?**
   `uxello-director` (coordination, synthèse, arbitrage des contradictions, feuille de route) manque au point que la session principale en tient lieu avec tous les droits. `uxello-ux` manque, mais sa création doit attendre un référentiel UX ; c'est une dette documentée, pas un bloquant.

4. **Les permissions sont-elles suffisamment sécurisées ?**
   Non. Elles sont correctement structurées (deny par défaut, last-match-wins vérifié dans la documentation), mais insuffisantes : session principale non contrainte, exécution via `rg`, scripts sensibles éditables, base de test non isolée, secrets accessibles par les tests, données locales lisibles, gouvernance éditable par un agent. **Quatre P0 et six P1** avant de parler de sécurité suffisante.

5. **L'organisation permet-elle de développer une application professionnelle ?**
   Pas en l'état. Elle permet l'**analyse** et la **revue** en lecture seule (démontré par la Phase 4 : 10/10 tâches, 0 écriture, 0 secret exposé — `docs/ECC_EVAL_RESULTS.md`). Elle ne permet pas un développement traçable : pas de coordination, pas de séparation formelle entre développement et certification, pas de contrôle technique des permissions, pas de versionnement des instructions.

6. **Quelle architecture recommandes-tu ?**
   Dix agents : `director` (primary, lecture seule, délégation `uxello-*`), `architect`, `security`, `database`, `control-auditor`, `qse`, `reviewer`, `ssi-expert` (lecture seule), `tester` (tests), `developer` (src/tests/docs). Une session principale gouvernée par permissions projet. `.opencode/**` en édition refusée pour tous. Un protocole en 10 étapes avec validation humaine aux étapes 5 et 10. `uxello-ux` en option P3.

7. **Quelles modifications faut-il effectuer en premier ?**
   P0-1 (permissions de la session principale), P0-2 (plugin Telegram), P0-3 (`rg`/`grep`), P0-4 (deny `.pgdata`/`var`/`backups`), puis P1-1 (`director`), P1-2/P1-3 (scripts et base de test), P1-4 (secrets via tests).

### 18.2 Décision

**GO AVEC CONDITIONS.**

- **GO** pour continuer à utiliser les 9 agents en lecture seule et pour produire des audits, des revues et des cartographies de tests.
- **GO** pour créer `uxello-director` et durcir les permissions, après autorisation humaine explicite.
- **NO GO** pour toute opération de développement, de migration, de merge, de push ou de déploiement tant que les P0 ne sont pas traités.
- **NO GO** pour affirmer que les permissions sont conformes avant les tests T1 à T10 de la section 16 : la documentation est vérifiée, l'exécution ne l'est pas.

### 18.3 État de la présente mission

Audit terminé. Aucune configuration OpenCode, aucun agent, aucune permission, aucune branche, aucun commit, aucun déploiement, aucune migration et aucune base de données n'a été modifié. Les propositions des sections 14 et 15 sont en attente d'autorisation.

**Ce document est le seul fichier créé par cette mission.**
