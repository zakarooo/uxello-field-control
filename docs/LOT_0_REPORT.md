# Rapport de livraison — Lot 0

## Objet

Première tranche verticale de **UXELLO FIELD CONTROL**, prototype indépendant de gestion et de contrôle des interventions de protection incendie.

> Prototype indépendant – non affilié à Uxello ou VINCI Energies. Données et procédures fictives.

## Réalisé

### Socle technique

- Next.js 16.5, React 19.3, TypeScript 6.0 strict, Tailwind CSS 4.3.
- PostgreSQL 15 isolé sur le port 55432, sans toucher au service existant.
- Drizzle ORM, migrations versionnées, seeds déterministes.
- Rôles SQL séparés : `uxello_app` (runtime) et `uxello_migrator` (DDL/seeds).
- Environnements DEV / TEST / DEMO.
- Configuration par variables d'environnement, exemples sans secrets.

### Sécurité et identité

- Authentification better-auth par email/mot de passe.
- 10 rôles métier et 26 permissions.
- Périmètre par organisation, business unit, site et affectation.
- Séparation entre visibilité d'un site et visibilité d'une intervention.
- Accès direct hors périmètre renvoyant 404 ; page interdite 403.
- Journal d'audit append-only, chaîné par SHA-256, protégé par privilèges SQL et trigger.
- Test d'échec de modification de l'audit par le rôle applicatif.

### Fonctionnel livré

- Écran de connexion avec comptes de démonstration.
- Tableau de bord connecté à des agrégations SQL réelles.
- Filtres période, client, site, activité et responsable.
- Indicateurs : total, planifiées, en cours, à valider, taux de réalisation, anomalies, critiques, actions en retard.
- Navigation adaptée au rôle, desktop et mobile.
- Liste clients/sites avec recherche et compteurs.
- Inventaire du patrimoine avec filtres.
- Liste des interventions avec filtres.
- Fiche intervention : progression, informations, équipements, affectations, anomalies, validations, points d'arrêt.
- Registre des anomalies avec mise en évidence des cas critiques.
- Bibliothèque de procédures fictives, versions publiées.
- Écrans Rapports et Statistiques explicitement limités à leur périmètre.
- Administration : utilisateurs, rôles, permissions, audit récent.
- Design system original, responsive, avec mention permanente du prototype.

### Données de démonstration

- Organisation `Démo Protect Incendie (fictif)`.
- 2 business units, 3 clients, 4 sites, 5 bâtiments, 5 zones.
- 14 équipements couvrant toutes les familles principales.
- 3 procédures fictives versionnées.
- 14 interventions, 6 anomalies, 4 actions correctives.
- Autorisations, points d'arrêt, validations et signatures simples.
- 10 comptes utilisateurs, un par rôle.

## Ce qui fonctionne réellement

| Fonction | Preuve |
|---|---|
| Démarrage de l'application | `npm run dev`, `npm run build` |
| Connexion / déconnexion | E2E, audit des sessions |
| RBAC et périmètre | 14 tests unitaires + 12 tests d'intégration + 5 E2E |
| Dashboard SQL | Données cohérentes avec le seed |
| Navigation par rôle | E2E administrateur / technicien / client |
| Audit append-only | Trigger + privilèges vérifiés |
| Migrations depuis zéro | Base TEST recréée à chaque campagne |
| Responsive desktop/mobile | Captures 1440 px et 390 px |

Chaîne complète : `npm run verify` → **réussie** (typecheck, lint, 14 tests unitaires, 12 tests d'intégration, build, 5 E2E).

## Ce qui est volontairement en lecture seule

Le lot 0 ne propose pas encore :

- la création/modification de clients, sites et équipements ;
- l'édition des procédures ;
- l'exécution des checklists ;
- la saisie des mesures et photos ;
- la création d'anomalies et d'actions correctives ;
- la demande d'autorisation et la levée de point d'arrêt ;
- la signature et la validation ;
- la génération PDF ;
- la PWA et la synchronisation hors ligne.

Les écrans correspondants sont soit prêts en lecture, soit explicitement marqués comme prévus dans un lot ultérieur. Aucun faux rapport PDF n'est présenté.

## Risques et points de vigilance

1. **Contenu métier** : aucune procédure ni aucun seuil ne doit être utilisé en réel sans validation d'experts.
2. **Signature** : signature simple, non qualifiée.
3. **Hors ligne** : non implémenté ; la stratégie de conflits devra être validée.
4. **Sécurité de production** : CSP, sauvegardes, stockage objet et MFA restent à traiter avant tout déploiement.
5. **Dépendances** : 4 alertes modérées dans l'outillage de développement `drizzle-kit`/`esbuild`.
6. **Multi-organisations** : sélection de l'organisation active encore simplifiée.

## Décisions attendues

1. Valider la matrice finale des 10 rôles et permissions.
2. Confirmer qu'un technicien ne doit pas voir les autres interventions de son site (règle appliquée dans ce lot).
3. Fournir ou faire valider les procédures, critères et seuils réels.
4. Statuer sur le niveau de signature attendu.
5. Choisir la cible de déploiement et la stratégie de sauvegarde.
6. Confirmer le besoin multi-organisations.
7. Définir les règles de conservation des photos, rapports et données personnelles.

## Prochain lot recommandé

**Lot 1 — Clients et patrimoine** :

- CRUD clients, sites, bâtiments, zones et contacts ;
- fiche équipement complète ;
- QR code signé ;
- documents privés et photos ;
- historique par équipement ;
- tests de permissions et d'intégrité associés.

Le lot 1 est la fondation nécessaire avant les procédures, les checklists et les interventions exécutables.

## Statut global

| Élément | Statut |
|---|---|
| Socle technique | **CONFIRMÉ** |
| Authentification et RBAC | **CONFIRMÉ** |
| Base et migrations | **CONFIRMÉ** |
| Dashboard et navigation | **CONFIRMÉ** |
| Tests du lot 0 | **CONFIRMÉ** |
| Modules métier complets | **EN COURS — lots 1 à 6** |
| PDF, PWA, hors ligne | **NON DÉMARRÉ** |
| Validation métier et juridique | **À FAIRE PAR LE COMMANDITAIRE** |
