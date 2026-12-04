# Sécurité

## Mesures implémentées dans le lot 0

### Authentification

- Email / mot de passe via better-auth.
- Hachage scrypt fourni par better-auth, jamais de mot de passe en clair.
- Cookie de session `httpOnly`, `sameSite=lax`, `secure` en production.
- Expiration de session et renouvellement.
- Limitation de débit better-auth sur les routes d'authentification.
- Messages d'erreur de connexion génériques, sans révéler l'existence d'un compte.

### Autorisation

- 10 rôles et permissions `resource:action`.
- Vérification côté serveur dans les pages et services.
- `requireActor()` dans le layout applicatif.
- `requirePermission()` / `requireAnyPermission()` sur les pages sensibles.
- Périmètre par organisation, business unit, site et affectation.
- Distinction stricte entre visibilité d'un site et visibilité d'une intervention.
- Test d'accès direct : une intervention non affectée renvoie 404 pour un technicien.

### Base de données

- Rôle `uxello_app` limité aux droits DML.
- Rôle `uxello_migrator` séparé pour les migrations et seeds.
- `audit_logs` : `SELECT` + `INSERT` uniquement pour le rôle applicatif.
- Trigger `audit_logs_no_update_delete`.
- Contraintes métier pour les anomalies critiques, points d'arrêt, contrôles non testés et seuils.
- Migrations versionnées et testées depuis zéro.

### Journal d'audit

- Chaîne de hash SHA-256 par organisation.
- Verrou consultatif PostgreSQL pour sérialiser les écritures.
- Acteur, action, objet, avant/après, IP et user-agent.
- Connexions, échecs de connexion et déconnexions journalisés.
- Aucune modification ou suppression possible depuis l'interface.

### Données et secrets

- `.env.local` et `.pgdata/` ignorés par Git.
- `.env.example` sans secret réel.
- Aucun secret dans le code source.
- Validation Zod des variables d'environnement.
- Données de démonstration entièrement fictives.
- Aucun logo ou document officiel Uxello.

### Documents privés

- Stockage hors de `public/`, sous `var/storage/<organisation>/<uuid>.<ext>`.
- Taille limitée à 10 Mo et corps Server Action limité à 12 Mo.
- Types autorisés : PDF, JPEG, PNG, WebP, TXT.
- Vérification de la signature binaire (magic bytes) en plus du type MIME déclaré.
- Nom de fichier assaini, clé de stockage aléatoire, pas de chemin fourni par le client.
- Empreinte SHA-256 enregistrée en base.
- Téléchargement via `/api/documents/[id]` après contrôle de session, d'organisation et de périmètre site.
- En-têtes `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`.
- Téléchargement journalisé dans l'audit.
- Les documents de procédure sont accessibles avec la permission `procedure:read`, après contrôle de l'organisation.
- Les photos d'exécution sont accessibles si la réponse appartient à une intervention du périmètre de l'utilisateur.
- Les étapes et documents d'une version publiée ou archivée sont protégés par des triggers PostgreSQL.

### Qualité, autorisations et points d'arrêt

- Déclaration d'anomalie contrôlée par `anomaly:create` ou `anomaly:manage` et par le périmètre du site.
- Résolution et clôture contrôlées par `anomaly:manage` ou `work_order:manage`.
- Validation de résolution contrôlée par `validation:perform`.
- Une anomalie critique ne peut être clôturée qu'au statut validé.
- Demande d'autorisation contrôlée par `work_order:execute` ou `work_order:manage`.
- Approbation et remise en service contrôlées par `authorization:approve`.
- Levée d'un point d'arrêt contrôlée par `work_order:manage` ou `authorization:approve`, avec preuve obligatoire.
- Le registre des autorisations est filtré par site.

### Requêtes et rendu

- Drizzle ORM avec requêtes paramétrées.
- Aucune concaténation SQL à partir d'entrées utilisateur.
- React échappe le contenu rendu.
- Pas de `dangerouslySetInnerHTML`.
- Filtres validés et bornés côté serveur.

## Mesures prévues mais non encore livrées

| Sujet | Statut | Lot cible |
|---|---|---|
| Téléversement privé de photos/documents | **Implémenté (lot 1)** | Lot 1 |
| Vérification MIME et magic bytes | **Implémenté (lot 1)** | Lot 1 |
| Antivirus sur fichiers | Non implémenté | Selon cible de déploiement |
| CSP stricte et en-têtes de sécurité complets | Non implémenté | Lot sécurité transverse |
| Téléchargement PDF authentifié | **Implémenté (lot 5)** | Lot 5 |
| Signature électronique simple | **Implémenté (lot 5), non qualifié** | Lot 5 |
| PWA et stockage hors ligne | Non implémenté | Lot 6 |
| Chiffrement des données IndexedDB | À décider | Lot 6 |
| MFA / SSO | Non implémenté | Hors périmètre prototype |
| Sauvegarde automatisée et test de restauration | Procédure à définir | Avant déploiement |

## Modèle de menace simplifié

| Menace | Réponse actuelle |
|---|---|
| Accès à une intervention d'un autre site | Conditions SQL de périmètre + test d'accès direct |
| Élévation de privilèges via l'interface | Permissions vérifiées côté serveur, navigation non suffisante |
| Modification de l'audit | Privilèges SQL + trigger |
| Vol de session | Cookie httpOnly, secure en production, expiration |
| Force brute | Limitation better-auth + audit des échecs |
| Injection SQL | Drizzle paramétré, aucune concaténation |
| XSS | Rendu React échappé, pas de HTML brut |
| Fuite de secrets | `.env.local` ignoré, `.env.example` neutre |
| Données réelles dans la démo | Seeds fictifs, `APP_ENV=production` refusé |
| Clôture d'une anomalie critique par effet de bord | Contrainte SQL + absence de cascade métier |

## Limites et avertissements

- La signature électronique du prototype est **simple**, non qualifiée. Elle ne doit pas être présentée comme ayant une valeur légale probante sans validation juridique.
- Les seuils et procédures sont fictifs. Aucune conformité réglementaire n'est calculée.
- Le rôle applicatif peut insérer des entrées d'audit : la protection porte sur la modification et la suppression, pas sur l'authenticité de l'application elle-même. En production, un service d'audit externe ou une signature serveur serait recommandé.
- Le stockage local du lot 0 ne convient pas à un déploiement multi-instances. Une abstraction vers un stockage objet privé est prévue.
- Les sauvegardes/restaurations ne sont pas automatisées dans le prototype.
- Les données de démonstration sont publiques par conception. Ne jamais y placer de données personnelles ou clients réelles.
