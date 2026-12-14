# UXELLO FIELD CONTROL — prototype indépendant

Prototype de gestion, contrôle et validation d'interventions de protection incendie.

> **Prototype indépendant – non affilié à Uxello ou VINCI Energies.**
> Les procédures, seuils et données présents dans ce dépôt sont fictifs et doivent être validés par des experts métier.

## État livré — Lots 0 à 4

Le lot 0 met en place :

- Une application Next.js 16 / React 19 / TypeScript strict.
- Une base PostgreSQL 15 isolée, avec migrations versionnées et contraintes métier.
- Une authentification par sessions et un RBAC à 10 rôles.
- Un périmètre d'accès par organisation, entité, site et affectation.
- Un journal d'audit append-only avec chaîne de hash.
- Un design system original, responsive et accessible.
- Un tableau de bord connecté à de vraies agrégations SQL.
- Des listes en lecture seule : clients/sites, patrimoine, interventions, anomalies, procédures.
- Une fiche d'intervention avec statut, équipements, anomalies, validations et points d'arrêt.
- Une administration (utilisateurs, rôles, audit) réservée à l'administrateur.

Le lot 1 ajoute :

- La création et la modification de clients, sites, bâtiments, zones et contacts.
- La création et la modification d'équipements avec rattachement site/bâtiment/zone.
- Un QR code opaque par équipement et une route de scan `/e/[token]`.
- Le téléversement de documents privés (PDF, JPEG, PNG, WebP, TXT) avec contrôle MIME, signature et empreinte SHA-256.
- Le téléchargement authentifié des documents, hors de `public/`.
- L'historique par équipement : interventions, anomalies et documents.
- Des tests unitaires, d'intégration et E2E supplémentaires.

Le lot 2 ajoute :

- La gestion des familles d'équipements.
- La création et la modification de procédures.
- Le versionnement complet : brouillon, en revue, validée, publiée, archivée.
- La création d'une nouvelle version par clonage des étapes.
- L'ajout, la modification et la suppression d'étapes avec critères, mesures, photos et signatures requis.
- Des documents associés à chaque version.
- La génération idempotente de checklists à partir de la procédure publiée applicable et des équipements d'une intervention.
- L'impossibilité de modifier les étapes ou documents d'une version publiée ou archivée.

Le lot 3 ajoute :

- La création et la modification d'interventions.
- La planification, l'affectation d'utilisateurs et le rattachement d'équipements.
- Le démarrage et la terminaison d'une intervention.
- L'exécution des checklists : conforme, non conforme, non applicable, non testé.
- Les justifications obligatoires et commentaires.
- La saisie de mesures avec instrument et référence.
- L'ajout de photos aux points de contrôle.
- Le blocage de la clôture si un contrôle obligatoire manque ou si un point d'arrêt reste ouvert.

Le lot 4 ajoute :

- La déclaration d'anomalies depuis une intervention, un contrôle non conforme ou un équipement.
- Le traitement des anomalies : prise en compte, résolution, validation et clôture.
- Les actions correctives avec responsable, échéance, réalisation et vérification.
- Les autorisations d'opérations sensibles : demande, approbation, refus et remise en service.
- Les points d'arrêt bloquants avec preuve de levée.
- Un registre des autorisations et points d'arrêt.
- La règle d'intégrité : une anomalie critique ne peut être clôturée sans résolution validée.

Le lot 4.5 ajoute :

- La génération automatique d'une checklist par équipement, y compris sur une intervention multi-familles.
- La résolution de la procédure publiée applicable et le signalement des équipements sans fiche.
- La demande tracée d'une fiche manquante, sans sélection arbitraire de procédure.
- Les règles conditionnelles et les contrôles non applicables avec motif conservé.
- Les commentaires proposés par résultat, modifiables par le technicien.
- Le préremplissage d'anomalie depuis un contrôle non conforme, avec anti-doublon et lien direct.
- Les pièces jointes privées pour réponses, mesures, anomalies et actions correctives.
- Le blocage serveur de clôture pour contrôle, mesure, photo, signature, point d'arrêt ou anomalie critique.
- Une expérience mobile terrain testée à 390 px.

Le lot 5 ajoute :

- La validation multi-niveaux avec règles explicites et cycles de validation.
- La signature simple tracée avec empreinte SHA-256, IP et user-agent.
- La clôture après validation complète et contrôle des anomalies critiques.
- La génération de rapports PDF réels et versionnés.
- L'archivage immuable des versions de rapport avec téléchargement authentifié.
- Les indicateurs de conformité des contrôles, distincts du taux de réalisation.

La PWA, le mode hors ligne et la signature électronique qualifiée restent hors périmètre de ce prototype.

## Démarrage rapide

Prérequis : Node.js ≥ 22.12, npm, binaires PostgreSQL 15.

```powershell
npm install
npm run db:bootstrap   # crée le cluster isolé, les rôles, les bases et .env.local
npm run db:migrate
npm run db:seed
npm run dev
```

Ouvrir <http://localhost:3000>.

Le cluster PostgreSQL du projet écoute sur le port **55432** et vit dans `.pgdata/`. Il ne touche pas au service PostgreSQL existant sur le port 5432.

### Comptes de démonstration

Mot de passe commun : `Demo!2026`.

| Compte | Rôle |
|---|---|
| `admin@demo.local` | Administrateur général |
| `qse@demo.local` | Responsable méthodes / QSE |
| `directeur@demo.local` | Directeur d'entité |
| `affaires@demo.local` | Responsable d'affaires |
| `conducteur@demo.local` | Conducteur de travaux |
| `chantier@demo.local` | Chef de chantier |
| `chef@demo.local` | Chef d'équipe |
| `technicien@demo.local` | Technicien |
| `verificateur@demo.local` | Vérificateur |
| `client@demo.local` | Responsable du site client |

Les comptes et données sont **entièrement fictifs**.

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm run start` | Serveur de production |
| `npm run start:preprod` | Serveur local connecté à la préproduction Neon (port 3200) |
| `npm run typecheck` | Vérification TypeScript |
| `npm run lint` | ESLint |
| `npm run test:unit` | Tests unitaires Vitest |
| `npm run test:integration` | Réinitialise la base de test, applique les migrations et exécute les tests d'intégration |
| `npm run test:e2e` | Tests Playwright sur Chromium |
| `npm run verify` | Chaîne complète typecheck + lint + tests + build + E2E |
| `npm run db:bootstrap` | Initialise le cluster PostgreSQL isolé |
| `npm run db:start` / `npm run db:stop` | Démarre / arrête le cluster isolé |
| `npm run db:generate` | Génère une migration Drizzle |
| `npm run db:migrate` | Applique les migrations |
| `npm run db:migrate:neon` | Applique les migrations sur Neon (`.env.neon.local`) |
| `npm run db:check` | Vérifie les migrations, tables et triggers du schéma local |
| `npm run db:check:neon` | Vérifie le schéma Neon en lecture seule |
| `npm run db:seed` | Réinitialise les données DEMO fictives |
| `npm run db:seed:neon` | Charge les données DEMO sur Neon |
| `npm run test:e2e:neon` | E2E contre Neon Postgres et Object Storage |
| `npm run storage:verify` | Vérifie les fichiers locaux avant migration objet |
| `npm run storage:check` | Vérifie les objets déjà présents dans le bucket |
| `npm run storage:migrate` | Copie les fichiers vers le stockage S3-compatible |

## Documentation

- [Installation](docs/INSTALLATION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Modèle de données](docs/DATA_MODEL.md)
- [Sécurité](docs/SECURITY.md)
- [Guide utilisateur du lot 0](docs/USER_GUIDE.md)
- [Parcours de démonstration](docs/DEMO.md)
- [Rapport de tests](docs/TEST_REPORT.md)
- [Limites connues](docs/LIMITATIONS.md)
- [Rapport de livraison lot 0](docs/LOT_0_REPORT.md)
- [Rapport de livraison lot 1](docs/LOT_1_REPORT.md)
- [Rapport de livraison lot 2](docs/LOT_2_REPORT.md)
- [Rapport de livraison lot 3](docs/LOT_3_REPORT.md)
- [Rapport de livraison lot 4](docs/LOT_4_REPORT.md)
- [Rapport de livraison lot 4.5](docs/LOT_4_5_REPORT.md)
- [Rapport de livraison lot 5](docs/LOT_5_REPORT.md)
- [Pilote ECC — Phase 1](docs/ECC_PILOT_PHASE1.md)
- [Pilote ECC — Phase 2](docs/ECC_PILOT_PHASE2.md)
- [Pilote ECC — Phase 3](docs/ECC_PILOT_PHASE3.md)
- [Pilote ECC — Phase 4](docs/ECC_PILOT_PHASE4.md)
- [Scorecard ECC — Phase 4](docs/ECC_EVAL_SCORECARD.md)
- [Résultats ECC — Phase 4](docs/ECC_EVAL_RESULTS.md)
- [Pilote ECC — Phase 5](docs/ECC_PILOT_PHASE5.md)
- [Rapport P0 — isolation, stockage, anomalies](docs/P0_ECC_REPORT.md)
- [Préparation production](docs/PRODUCTION_READINESS.md)
- [Incrément 1 — modes opératoires](docs/INC1_MODES_OPERATOIRES_REPORT.md)
- [Incrément 2 — workflow de revue](docs/INC2_MODES_OPERATOIRES_REPORT.md)
- [Incrément 3 — restitution, notifications, Neon](docs/INC3_MODES_OPERATOIRES_REPORT.md)
- [Incrément 4 — exécution par phases](docs/INC4_MODES_OPERATOIRES_REPORT.md)
- [Recette métier — modes opératoires](docs/RECETTE_METIER_MODES_OPERATOIRES.md)
- [Correctif P0 — RBAC des pages](docs/P0_RBAC_CORRECTION_REPORT.md)
- [P1 — Statistiques, seed, audit et CSP](docs/P1_STATS_SEED_SECURITY_REPORT.md)
- [P1 — Administration des utilisateurs et rôles](docs/P1_ADMIN_USERS_REPORT.md)
- [P1 — Sauvegarde, restauration et supervision](docs/P1_BACKUP_SUPERVISION_REPORT.md)
- [P1 — CI/CD et couverture de tests](docs/P1_CI_COVERAGE_REPORT.md)
- [CI/CD et couverture](docs/CI_CD.md)
- [Exploitation — sauvegarde, restauration et supervision](docs/EXPLOITATION.md)
- [Préparation migration Neon](docs/NEON_MIGRATION_INC3.md)

## Avertissements

- Aucun logo, visuel ou document officiel Uxello n'est utilisé.
- Aucun seuil réglementaire n'est inventé : les seuils de mesure restent non configurés tant qu'ils ne sont pas validés par un expert.
- La signature électronique prévue est une **signature simple**, non qualifiée.
- Les données de démonstration ne doivent jamais être remplacées par des données clients réelles.
