# AUDIT GLOBAL — UXELLO FIELD CONTROL

**Date :** 12 décembre 2026  
**Branche auditée :** `feat/modes-operatoires-inc4`  
**Commit :** `a0a26ab`  
**Mode :** lecture seule — aucun fichier, aucune base, aucune branche modifiés pendant l'audit.

---

## 1. Résumé exécutif

Le projet est un **prototype avancé, démontrable en préproduction**, avec un socle métier sérieux :

- RBAC et périmètres organisation/site/intervention ;
- gestion clients, sites, équipements, interventions ;
- référentiel de modes opératoires versionné, phases, risques, sécurité, ressources ;
- workflow de revue technique/QSE, publication, suspension, archivage ;
- exécution terrain, contrôles, mesures, photos, signatures ;
- anomalies, actions correctives, autorisations, points d'arrêt ;
- validation multi-niveaux, rapports PDF, audit append-only ;
- stockage objet privé Neon/S3 ;
- préproduction Neon migrée et **26/26 E2E** réussis.

**Mais le projet n'est pas prêt pour une production réelle ni pour une intégration SI sans travaux.**

Le point le plus grave est un **P0 de sécurité** : plusieurs pages de lecture ne vérifiaient pas la permission du module et se contentaient de `requireActor()`. Un rôle sans permission pouvait donc accéder par URL directe à des données internes dans son périmètre de site. **Ce P0 a été corrigé le 12 décembre 2026 : voir `docs/P0_RBAC_CORRECTION_REPORT.md`.**

Le second axe critique était l'**administration des utilisateurs et des accès** : la page `/admin` était en lecture seule. **Une administration locale a été livrée le 12 décembre 2026** (création, rôles, sites, suspension, réinitialisation) ; SSO/SCIM et MFA restent à faire.

Enfin, les **statistiques** ne sont pas encore fiables : la page `/stats` réutilise le service du tableau de bord, avec des filtres incohérents et un indicateur de contrôles non renseignés qui reste à zéro.

**Maturité :** pilote fonctionnel / démonstration direction, **pas** production.

---

## 2. État général et méthode

### Stack

| Élément | Constat |
|---|---|
| Framework | Next.js 16.5, React 19.3, TypeScript strict |
| Base | PostgreSQL 15/18, Drizzle ORM, 15 migrations |
| Schéma | **56 tables**, **27 enums** |
| Auth | better-auth, email/mot de passe, sessions cookie |
| Stockage | local ou S3-compatible, bucket privé |
| Tests | Vitest, Playwright, base TEST réinitialisée |
| Déploiement | préproduction Neon validée, production non migrée |

### Vérifications exécutées pendant l'audit

| Commande | Résultat |
|---|---|
| `npm run check:ecc` | **OK** |
| `npm run typecheck` | **OK** |
| `npm run lint` | **OK** |
| `npm run test:unit` | **21 fichiers, 131 tests réussis** |
| `npm audit --omit=dev` | **4 vulnérabilités modérées** transitives |
| Intégration / E2E / build | **NON REJOUÉS** pendant l'audit pour ne pas modifier la base TEST ni les artefacts |

Dernière campagne documentée : 56 tests d'intégration, 26 tests E2E locaux, 26 E2E préproduction. Elle n'est pas considérée comme rejouée ici.

---

## 3. Architecture

### Points forts

- Séparation claire `app` / `components` / `server/actions` / `server/services` / `db`.
- Server Actions protégées par `requireActor`, permissions et périmètres.
- Requêtes SQL filtrées par organisation et site/intervention.
- Audit append-only avec chaîne de hash.
- Stockage privé, SHA-256, validation MIME et magic bytes.
- Migrations versionnées et triggers d'immuabilité.
- Modèle de données riche et cohérent pour le métier incendie.

### Limites structurantes

- **Pas de couche API publique versionnée** : les fonctions métier sont couplées aux Server Actions Next.js.
- **Pas de middleware/proxy** centralisant les gardes de routes.
- **Pas de couche d'intégration** (webhooks, événements, OpenAPI).
- **Pas de sélection d'organisation active** : premier membership chargé.
- **Pas de CI/CD** ni de fichiers d'infrastructure (`vercel.json`, IaC).
- Certaines listes n'ont pas de pagination réelle ; certaines limites sont codées en dur.

---

## 4. Modules fonctionnels et état réel

| Module | État réel | Problème constaté | Action recommandée | Priorité |
|---|---|---|---|---|
| Tableau de bord | PARTIEL | KPIs et filtres opérationnels, mais non testés sur les calculs ; doublon avec `/stats` | Tests de calcul + indicateurs modes opératoires | P1 |
| Statistiques | PARTIEL | Filtres incohérents, indicateur « non renseignés » à zéro, pas de tests | Refaire le service stats et le tester | P1 |
| Interventions | CONFIRMÉ | Création, affectation, exécution, validation, clôture | Ajouter annulation/réouverture, API | P2 |
| Clients / sites | CONFIRMÉ | Création/modification, pas de suppression/archivage/import | Archivage, import, contrôle des doublons | P2 |
| Équipements | CONFIRMÉ | CRUD, documents, QR code | Suppression/archivage, import, antivirus | P2 |
| Modes opératoires | CONFIRMÉ | Cadrage, phases, risques, sécurité, ressources, revues, publication, suspension | Import de modèles, e-mail, validation experte | P1/P2 |
| Risques | CONFIRMÉ | CRUD et affichage | Matrice de risque configurable, revue par risque | P2 |
| Checklists | CONFIRMÉ | Génération, snapshot, règles conditionnelles, idempotence | Réinitialisation/duplication contrôlée | P2 |
| Exécution terrain | CONFIRMÉ | Phases, blocage sécurité, mesures, photos, signatures | Mode hors ligne, suppression de preuves | P2 |
| Anomalies | CONFIRMÉ | Cycle complet, preuves, validation critique | Édition des champs, historique dédié | P2 |
| Actions correctives | PARTIEL | Création, statut, vérification | Édition, efficacité, lien intervention corrective | P2 |
| Validations / signatures | CONFIRMÉ | Multi-niveaux, séquence, signature simple, PDF | MFA, signature qualifiée, règles éditables | P1/P2 |
| Documents / stockage | CONFIRMÉ | Privé, SHA-256, S3, accès contrôlé | Antivirus, suppression/versionnement, rétention | P1 |
| Utilisateurs / permissions | PARTIEL | Administration locale livrée : création, rôles, sites, suspension, réinitialisation ; SSO/SCIM absents | SSO/MFA/SCIM et libre-service mot de passe | P1 |
| Historique / traçabilité | PARTIEL | Audit append-only, pas de timeline unifiée | `work_order_events`, export audit | P2 |
| Exports / PDF | PARTIEL | PDF d'intervention uniquement | CSV/Excel, filtres rapports, PDF/A | P2 |
| Notifications | CONFIRMÉ | Notifications applicatives, compteur, lecture | E-mail/push, préférences | P2 |
| API / SI | ABSENT | Aucune API publique, aucun SSO | API versionnée, OpenAPI, OIDC/SAML, SCIM | P1 |
| Exploitation production | PARTIEL | Sauvegarde/restauration drillées, sonde enrichie, CI/CD fournie ; ordonnanceur, offsite, alerting et migration production restent à faire | Planifier les dumps, brancher l'alerting, activer la CI, migrer la production | P1 |

---

## 5. Audit des modes opératoires

### Ce qui fonctionne réellement

- Création d'une procédure et de versions successives.
- Cadrage : objectif, périmètre, type d'installation, prérequis, conditions de sécurité et de remise en service.
- Cinq phases : préparation, sécurité, exécution, contrôle, remise en service.
- Risques : danger, cause, conséquence, gravité, probabilité, prévention, compensation, risque résiduel.
- Mesures de sécurité : consignation, neutralisation, balisage, compensation, vérification, coordination.
- Ressources : outillage, EPI, compétence, habilitation, document.
- Étapes rattachées à une phase, type d'étape, point d'arrêt.
- Revue technique, revue QSE, corrections, resoumission, publication, suspension, reprise, archivage.
- Séparation auteur / validateur technique / validateur QSE / diffuseur.
- Immuabilité du contenu publié ou suspendu.
- Snapshot de checklist et de rapport.
- Notifications de revue.
- PDF enrichi avec le mode opératoire.
- E2E de recette complète sur préproduction.

### Limites

- Les versions `validated` héritées sans revues n'ont pas de parcours de reprise automatisé.
- Pas d'import/export de modèles de modes opératoires.
- Pas de revue collaborative avec commentaires par risque/étape.
- Pas de notifications e-mail/push.
- Pas de test E2E d'exécution sur une procédure phaseée publiée et utilisée sur une intervention.
- Q-Fuel reste un brouillon fictif.
- Les seuils, critères et séquences doivent être validés par des experts.
- La signature de revue est une signature simple, non qualifiée.

**Statut : CONFIRMÉ techniquement, À VALIDER MÉTIER.**

---

## 6. Audit de la page `/stats`

### Origine des données

`/stats` appelle `getDashboardData` (`src/app/(app)/stats/page.tsx:33`), le même service que `/dashboard` (`src/server/services/dashboard.ts`). Ce n'est pas un service statistique dédié.

### Indicateurs calculés

- total interventions ;
- planifiées/affectées ;
- en cours ;
- en attente de validation ;
- terminées ;
- anomalies ouvertes et critiques ;
- actions correctives en retard ;
- taux de réalisation ;
- taux de conformité des contrôles ;
- contrôles non testés ;
- répartition par activité et par gravité.

### Anomalies de calcul et de filtrage

1. **Période incomplète** : `fromDate` est appliqué à `workOrders.scheduledDate` sans borne supérieure (`dashboard.ts:92`). « 30 derniers jours » inclut donc les interventions futures planifiées.
2. **Actions en retard non filtrées** : le calcul ignore la période, le client, l'activité et le responsable ; seul le site est pris en compte (`dashboard.ts:167-180`).
3. **Anomalies partiellement filtrées** : la répartition par gravité utilise la date de détection et le site, mais ignore client/activité/responsable (`dashboard.ts:146-161`).
4. **Contrôles non renseignés toujours à zéro** : la requête fait une jointure interne sur `checklistResponses` (`dashboard.ts:120-127`), donc les items sans réponse ne sont jamais comptés. `controlResults.pending` reste à 0 (`:143`) et `nonTestedControls` ne compte que `non_teste` (`:280`), alors que le libellé évoque aussi les non renseignés (`stats/page.tsx:78-79`).
5. **Taux de réalisation** : le dénominateur exclut les annulées mais inclut les brouillons et les interventions non démarrées (`dashboard.ts:109-112`, `:278`). La définition métier doit être confirmée.
6. **Interventions sans date planifiée** : elles disparaissent dès qu'un filtre de période est actif.
7. **Pas de test de calcul** : les tests d'intégration ne vérifient que le périmètre (`tests/integration/guards.test.ts:235,259,279`), pas les KPI, les filtres ou les cas limites.

### Indicateurs manquants pour la direction

- évolution temporelle et comparaison de périodes ;
- backlog, respect des échéances, délai moyen de clôture ;
- charge par entité, site, famille d'équipement ;
- anomalies critiques par ancienneté et responsable ;
- taux de validation dans les délais ;
- coût/consommation de pièces (si disponible) ;
- couverture des modes opératoires par famille ;
- procédures en attente de revue technique/QSE ;
- procédures suspendues ou sans phase/risque/étape ;
- points d'arrêt ouverts ;
- efficacité des actions correctives et récidives.

### Pour les rôles

- **Directeur** : manque de tendances, comparaison entités/sites, backlog et respect des délais.
- **Responsable technique** : manque d'indicateurs par famille, équipement, mode opératoire et point d'arrêt.
- **QSE** : manque d'efficacité des CAPA, récidives, conformité par procédure et état des revues.

**Statut : PARTIEL, calculs corrigés le 12 décembre 2026, utilité à renforcer.**
Les bornes de période, les contrôles non renseignés, les filtres client/site des anomalies et des actions en retard sont corrigés et testés. Détail : `docs/P1_STATS_SEED_SECURITY_REPORT.md`. Il reste à ajouter les KPI de tendance, de délai et de couverture des modes opératoires.

---

## 7. Audit cybersécurité

### P0 — Contrôle d'accès module absent sur les pages de lecture — CORRIGÉ

Preuves initiales :

- `/stats` : `requireActor()` seulement (`src/app/(app)/stats/page.tsx:31`).
- `/procedures` : `requireActor()` seulement (`src/app/(app)/procedures/page.tsx:40`).
- `/anomalies` : `requireActor()` seulement (`src/app/(app)/anomalies/page.tsx:40`).
- `/equipment` : `requireActor()` seulement (`src/app/(app)/equipment/page.tsx:45`).
- `/clients` : `requireActor()` seulement (`src/app/(app)/clients/page.tsx:32`).

La navigation masque ces entrées selon les permissions (`src/lib/navigation.ts:41,48`), mais une URL directe contourne le menu. Les services filtrent par organisation/site, mais **pas par permission de module**. Un responsable site client, qui n'a ni `procedure:read`, ni `anomaly:read`, ni `equipment:read`, ni `stats:read`, peut donc ouvrir ces pages et voir des données internes de son site.

À l'inverse, `/validations`, `/reports`, `/authorizations` et `/admin` appliquent bien une permission (`validations/page.tsx:13-14`, `reports/page.tsx:26-27`, `authorizations/page.tsx:33-34`, `admin/page.tsx:39-40`). L'incohérence confirme le défaut.

**Correction :** garde de route centralisé ou `requirePermission` explicite sur chaque page, avec tests négatifs par rôle. Effort : moyen.

**Correctif appliqué :** gardes explicites sur toutes les pages de lecture et de détail concernées, tests E2E ajoutés. Voir `docs/P0_RBAC_CORRECTION_REPORT.md`.

### Autres constats sécurité

| Constat | Preuve | Gravité |
|---|---|---|
| CRUD utilisateur/rôle — **CORRIGÉ** | Administration locale livrée : création, rôles, sites, suspension, réinitialisation, audit transactionnel | P1 |
| Pas de SSO/MFA/SCIM | better-auth email/mot de passe uniquement | P1 |
| Sauvegarde/restauration — **PARTIEL** | Dump vérifié SHA-256, drill et garde-fous livrés (`npm run test:backup`) ; ordonnanceur, offsite et PITR Neon non testés | P1 |
| Supervision — **PARTIEL** | `/api/health` enrichi (latence, migrations, uptime) et sonde `npm run healthcheck` ; alerting externe à brancher | P1 |
| Pas d'antivirus sur les fichiers | validation MIME/magic bytes seulement (`s3.ts:54-68`) | P1 |
| Audit parfois absorbé — **CORRIGÉ** | L'échec d'audit fait désormais échouer l'action (`procedures.ts:96-113`, `catalog.ts:105-122`) ; atomicité transactionnelle encore à faire | P2 |
| Seed production insuffisamment gardé — **CORRIGÉ** | Garde-fou `scripts/seed-guard.ts` : production refusée, Neon sans `APP_ENV=demo` refusé, tests unitaires | P1 |
| Pas de CSP — **CORRIGÉ** | `Content-Security-Policy` ajoutée (`next.config.ts:5-21,30`) ; nonce encore à ajouter | P2 |
| Pas de limitation de débit applicative | hors better-auth | P2 |
| Pas de rétention/DPO | aucune politique de conservation/export/suppression | P1 |
| Isolation multi-organisations limitée | premier membership actif (`actor.ts:89`) | P2 |
| Catégories globalement uniques | `equipment_categories_code_unique` sur `code` seul (`schema.ts:576`) | P2 |
| Dépendances modérées | 4 vulnérabilités transitives `better-auth`/`drizzle-kit`/`esbuild` | P3 |

### Points forts sécurité

- Documents privés, hors `public/`, clé aléatoire, SHA-256.
- Téléchargement contrôlé par permission et périmètre, audité.
- Rapports contrôlés par `report:read` et périmètre.
- Audit append-only avec trigger et privilèges SQL.
- En-têtes de sécurité de base.
- Refus du stockage local sur Vercel.
- Validation d'environnement stricte.

**Statut global : P0 à corriger, P1 à traiter avant pilote réel.**

---

## 8. Audit des tests

### Exécutés pendant l'audit

- `check:ecc` : OK.
- `typecheck` : OK.
- `lint` : OK.
- `test:unit` : 21 fichiers, **131 tests réussis**.
- `npm audit --omit=dev` : 4 vulnérabilités modérées.

### Non rejoués pendant l'audit

- Tests d'intégration : dernière campagne documentée **56 tests**.
- Tests E2E : **32 tests** locaux et **32/32** préproduction.
- Build : **41 routes**.
- Sauvegarde/restauration : drill de 56 tables réussi.
- Couverture : seuils unitaires bloquants, couverture d'intégration publiée.

### Manques restants

- Couverture d'intégration non bloquante et faible sur `catalog`, `quality`, `portfolio`.
- Pas de tests de concurrence sur les anomalies/procédures.
- Pas de tests de performance.
- Pas de tests d'accessibilité (axe).
- E2E Chromium uniquement.
- Pas de SAST, SBOM ni scan de dépendances bloquant.

**Statut : couverture mesurée et seuils unitaires en place ; angles morts restants sur l'intégration et la performance.**

---

## 9. Audit UX/UI

### Points forts

- Design system cohérent (`src/components/ui.tsx`).
- Navigation desktop et mobile, bannière prototype, libellés français.
- Responsive testé sur plusieurs écrans, dont mobile 390 px.
- Formulaires avec labels, messages d'erreur, focus visibles.
- Pages métier riches : dashboard, interventions, exécution, modes opératoires.

### Points faibles

- **Densité** : page version de procédure et fiche intervention très longues, beaucoup de sections/détails ; navigation par onglets ou ancres manquante.
- **Doublon Dashboard/Stats** : deux entrées de navigation pour des données largement identiques.
- **Filtres Stats** : libellé « Filtres du tableau de bord » sur `/stats` (`dashboard-filters.tsx:24`).
- **Pas d'états de chargement** (`loading.tsx` absent), seulement `error.tsx` et `not-found.tsx`.
- **Pas de pagination/tri** sur les grandes listes.
- **Pas d'export** CSV/Excel.
- **Pas de tests d'accessibilité** automatisés.
- **Pas de mode hors ligne** pour le terrain.
- **Notifications** renvoient vers `/procedures`, pas vers la version précise.
- **Mode opératoire** : éditeur puissant mais dense ; la recette experte devra confirmer l'ergonomie.

**Statut : UI professionnelle pour une démo, à alléger et industrialiser pour un usage quotidien.**

---

## 10. Préparation à une présentation direction

### Ce qui peut être présenté

- Tableau de bord et statistiques.
- Clients, sites, patrimoine, QR.
- Intervention de bout en bout : préparation, exécution, contrôles, mesures, photos, anomalies.
- Mode opératoire versionné : phases, risques, sécurité, revue technique, revue QSE, publication.
- Validation, signature simple, clôture, PDF.
- Notifications et audit.
- Préproduction Neon opérationnelle.

### Ce qui doit être corrigé avant la démo

1. **P0 RBAC des pages** : ne pas montrer qu'un rôle client peut ouvrir `/procedures` ou `/anomalies` par URL directe.
2. **Statistiques** : ne pas présenter des KPI dont les filtres sont incohérents.
3. **Discours** : préciser prototype/pilote, données fictives, validation métier en attente.
4. **Parcours de démo** : mettre à jour `docs/DEMO.md`, qui ne couvre pas encore les modes opératoires, les phases et les notifications.
5. **Plan B** : captures ou vidéo si la démo live échoue.

### Niveau de maturité

**Pilote avancé / démonstration direction : oui.**  
**Production réelle : non.**

---

## 11. Préparation à une intégration SI

| Capacité | État | Commentaire |
|---|---|---|
| API publique | ABSENT | Aucun REST/GraphQL versionné, aucune OpenAPI |
| SSO | ABSENT | Email/mot de passe uniquement |
| MFA | ABSENT | À ajouter |
| Provisioning utilisateurs | ABSENT | Pas de SCIM/import |
| Gestion clients/sites | PARTIEL | CRUD interne, pas d'import/export |
| Stockage documentaire | CONFIRMÉ | S3-compatible privé, pas d'URL signée |
| Hébergement | PARTIEL | Next.js/Vercel + Neon, pas d'IaC |
| Sauvegardes | PARTIEL | PITR Neon, restauration non testée |
| Supervision | PARTIEL | `/api/health` seulement |
| Journalisation | CONFIRMÉ | Audit append-only, pas d'export SIEM |
| Isolation | PARTIEL | Org/site, mais P0 route RBAC |
| Interopérabilité | ABSENT | Pas de webhooks/événements/API |

### Informations à demander à la DSI

- IdP et protocole : OIDC, SAML, MFA, SCIM.
- Référentiel clients/sites/équipements maître et formats d'import.
- API gateway, réseau, hébergement, résidence des données.
- SIEM, rétention des logs, supervision.
- Sauvegarde/RPO/RTO et plan de reprise.
- Gestion documentaire, antivirus, DLP, rétention.
- Politique de données personnelles et DPO.
- Contraintes de signature électronique.
- Exigences de disponibilité, performance et support.

---

## 12. Constats classés P0 / P1 / P2 / P3

### P0 — Bloquant

**P0-1 — Contrôle d'accès module absent sur les pages de lecture. — CORRIGÉ le 12 décembre 2026.**
- Preuve initiale : pages `/stats`, `/procedures`, `/anomalies`, `/equipment`, `/clients` avec `requireActor()` seul.
- Conséquence : accès par URL directe à des données internes pour des rôles non autorisés.
- Correction appliquée : gardes de permission sur les pages de lecture et de détail, plus quatre tests E2E négatifs/positifs (`tests/e2e/rbac.spec.ts`).
- Détail : `docs/P0_RBAC_CORRECTION_REPORT.md`.
- Effort : moyen.

### P1 — Prioritaire

1. **Administration utilisateurs/rôles — CORRIGÉ le 12 décembre 2026** : création locale, rôles, entité, sites, suspension, réinitialisation de mot de passe, audit transactionnel et protections anti-verrouillage. Voir `docs/P1_ADMIN_USERS_REPORT.md`. Restent SSO/SCIM, MFA et libre-service mot de passe.
2. **Statistiques non fiables — CORRIGÉ** : bornes de période, contrôles non renseignés et filtres client/site corrigés, tests unitaires ajoutés (`docs/P1_STATS_SEED_SECURITY_REPORT.md`). Effort moyen.
3. **Pas de SSO/MFA/SCIM** : incompatible avec une intégration SI sérieuse. Effort élevé.
4. **Pas d'API publique/OpenAPI/webhooks** : intégration SI impossible en l'état. Effort élevé.
5. **Sauvegarde/restauration — PARTIEL** : dump vérifié, drill 56 tables et garde-fous livrés ; planification, stockage offsite et drill PITR restent à faire. Voir `docs/P1_BACKUP_SUPERVISION_REPORT.md`.
6. **Supervision — PARTIEL** : sonde enrichie et healthcheck livrés ; alerting externe à brancher. Voir `docs/EXPLOITATION.md`.
7. **Antivirus absent** : upload de fichiers non scannés. Effort moyen.
8. **Rétention/DPO absents** : pas de politique de conservation/export/suppression. Effort moyen.
9. **Seed production insuffisamment gardé — CORRIGÉ** : garde-fou `scripts/seed-guard.ts`, `APP_ENV=demo` requis sur Neon, 5 tests unitaires. Effort faible.
10. **Audit absorbé — CORRIGÉ** : l'échec d'audit fait échouer l'action ; transaction mutations + audit encore à ajouter. Effort faible.
11. **CI/CD — PARTIEL** : workflow GitHub Actions fourni et commande `npm run ci` livrée ; workflow non exécuté faute de dépôt distant, aucun déploiement. Effort moyen.
12. **Couverture — PARTIEL** : seuils unitaires bloquants (90,88 % statements) et couverture d'intégration publiée (61,05 %) ; modules `catalog`, `quality`, `portfolio` à renforcer. Effort moyen.
13. **Migration production et déploiement non réalisés** : préproduction seulement. Effort moyen.

### P2 — Important

- Pagination/tri des listes.
- Édition des anomalies et actions correctives.
- Suppression/archivage/versionnement des documents.
- Filtres et exports des rapports.
- Règles de validation éditables dans l'UI.
- Timeline unifiée par intervention.
- Import/export clients, sites, équipements.
- Sélection multi-organisations.
- Notifications e-mail/push et préférences.
- Accessibilité automatisée.
- Tests de performance.
- CSP stricte.
- Limitation de débit applicative.
- QR signé.
- `vercel.json`/IaC.
- Pages denses à structurer en onglets/ancres.
- `loading.tsx` et états de chargement.

### P3 — Évolution

- Mode sombre.
- Internationalisation.
- Personnalisation du tableau de bord.
- Graphiques avancés.
- SBOM et politique de dépendances.
- Optimisations UX secondaires.

---

## 13. Fonctionnalités terminées, incomplètes, absentes

### Terminées et testées

- Authentification et sessions.
- RBAC et périmètres (sauf garde de route P0).
- Clients, sites, équipements, documents privés, QR.
- Interventions, affectations, exécution, mesures, photos, signatures.
- Modes opératoires versionnés, phases, risques, sécurité, ressources, revues, publication, suspension.
- Checklists, snapshots, règles conditionnelles.
- Anomalies critiques, actions correctives, autorisations, points d'arrêt.
- Validation multi-niveaux, PDF, audit, notifications.
- Stockage S3 et préproduction Neon.

### Incomplètes

- Statistiques.
- Administration utilisateurs/rôles.
- Édition anomalies/actions correctives.
- Gestion documentaire (suppression, remplacement, rétention).
- Rapports (filtres, exports).
- Règles de validation (création/édition).
- Multi-organisations.
- Exécution hors ligne.
- Timeline d'historique.

### Absentes

- API publique/OpenAPI.
- SSO/SAML/OIDC, MFA, SCIM.
- Webhooks/événements.
- Sauvegarde/restauration automatisées.
- Supervision/APM/SIEM.
- Antivirus/DLP.
- PWA/offline.
- Import/export de données.
- Accessibilité et performance outillées.
- CI/CD et IaC.

---

## 14. Feuille de route recommandée

1. ✅ **Corriger le P0 RBAC** sur toutes les pages de lecture + tests négatifs.
2. ✅ **Sécuriser l'exploitation** : garde du seed, audit non absorbé et CSP faits le 12 décembre 2026 ; rate limiting restant.
3. ✅ **Fiabiliser les statistiques** : bornes de période, contrôles non renseignés et filtres corrigés, tests ajoutés ; KPI de tendance restant.
4. ✅ **Administration locale des utilisateurs/rôles** livrée le 12 décembre 2026 ; SSO/SCIM encore à préparer.
5. ✅ **Sauvegarde/restauration** drillées et **sonde de supervision** livrée le 14 décembre 2026 ; planification, offsite et alerting restant.
6. ✅ **CI/CD** : workflow GitHub Actions et couverture à seuils livrés le 14 décembre 2026 ; déploiement et SAST restant.
7. **API versionnée/OpenAPI** et contrat d'intégration DSI.
8. **SSO/MFA** et provisioning.
9. **Antivirus, rétention, DPO**.
10. **Migration production**, smoke tests, test de reprise, puis démonstration direction.

---

## 15. Conditions pour considérer le projet livrable

- P0 RBAC corrigé et testé.
- Administration des accès disponible, ou SSO/SCIM validé.
- Statistiques fiables et testées.
- API et sécurité d'intégration validées par la DSI.
- Sauvegarde/restauration et supervision opérationnelles.
- Antivirus et politique de rétention validés.
- Tests de charge et de sécurité réalisés.
- Modes opératoires, risques, seuils et signatures validés par des experts.
- Migration production et plan de retour arrière validés.
- Documentation d'exploitation, support et formation.

---

## 16. Réponses aux cinq questions

### 1. Qu'est-ce qui fonctionne réellement aujourd'hui ?

Le socle métier et la préproduction : authentification, périmètres, clients/sites/équipements, interventions, modes opératoires versionnés avec phases/risques/sécurité, exécution, anomalies, validation, PDF, audit, stockage S3 et notifications. Les E2E préproduction couvrent 26 scénarios.

### 2. Qu'est-ce qui reste à développer ?

L'API d'intégration, le SSO/MFA/SCIM, le libre-service mot de passe, les exports, la gestion documentaire avancée, l'édition des anomalies/actions correctives, le mode hors ligne, la timeline, l'ordonnancement des sauvegardes offsite, l'alerting et la migration production.

### 3. Qu'est-ce qui doit être corrigé ?

En priorité : le **P0 RBAC des pages de lecture**, les calculs et filtres statistiques, le garde-fou du seed production, l'audit absorbé, l'indicateur des contrôles non renseignés, l'absence de CSP/rate limiting et l'absence d'antivirus.

### 4. Qu'est-ce qui doit être amélioré avant présentation à la direction ?

La crédibilité des statistiques, la clarté des pages denses, le parcours de démonstration des modes opératoires, la stabilité de la démo, le discours « prototype/pilote », et la correction du P0 pour éviter de montrer une faille d'accès.

### 5. Quelles sont les dix prochaines actions, dans l'ordre ?

1. Corriger le P0 RBAC et ajouter les tests négatifs.
2. Sécuriser le seed production et l'audit.
3. Refaire le service statistiques et ses tests.
4. ✅ Administration locale des utilisateurs/rôles livrée le 12 décembre 2026 ; SSO/SCIM à préparer.
5. Mettre en place sauvegarde/restauration et supervision.
6. ✅ CI/CD et couverture de tests livrés le 14 décembre 2026, workflow à activer sur un dépôt distant.
7. Concevoir l'API versionnée/OpenAPI avec la DSI.
8. Préparer SSO/MFA/SCIM.
9. Traiter antivirus, rétention et DPO.
10. Migrer la production, exécuter les smoke tests et la recette direction.

---

**Rapport remis en lecture seule. Aucun fichier n'a été modifié pendant l'audit.**
