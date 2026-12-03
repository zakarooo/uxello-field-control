# Limites connues — Lot 0

## Périmètre fonctionnel

Le lot 0 est une tranche verticale de pilotage. Le lot 1 ajoute la gestion du patrimoine et des documents.

Encore non développé :

- Édition des procédures et du référentiel.
- Moteur de checklists et exécution terrain.
- Saisie des mesures et des photos.
- Création d'anomalies depuis une intervention.
- Actions correctives en écriture.
- Autorisations et levée de points d'arrêt en écriture.
- Signatures et validations en écriture.
- Génération et archivage PDF.
- PWA, mode hors ligne, synchronisation et résolution de conflits.
- Notifications.
- Multi-organisations avec sélection de l'organisation active.

## Limites du lot 1

- Les documents peuvent être téléversés et téléchargés, mais pas encore supprimés ni remplacés depuis l'interface.
- Le stockage est local (`var/storage`) et ne convient pas à un déploiement multi-instances.
- Aucun antivirus n'est branché sur les fichiers.
- Les QR codes sont opaques et aléatoires, mais pas signés cryptographiquement.
- L'historique équipement est une vue agrégée ; il n'existe pas encore de table d'événements dédiée.
- Les photos d'équipement ne disposent pas encore de galerie ou de miniatures.
- Les imports en masse et les pièces jointes d'anomalies ne sont pas disponibles.
- Un changement de site dans le formulaire équipement ne recharge pas dynamiquement les bâtiments/zones ; l'action serveur rejette une localisation incohérente.

## Sécurité

- CSP stricte et en-têtes de sécurité complets non encore configurés.
- Pas de MFA ni de SSO.
- Pas de téléversement de fichiers, donc pas encore de contrôle MIME/magic bytes ni d'antivirus.
- Signature électronique simple, non qualifiée.
- Le rôle applicatif peut insérer dans l'audit ; l'intégrité repose sur le chaînage et les privilèges, pas sur un service externe.
- Le stockage local n'est pas adapté à un déploiement multi-instances.
- Pas de sauvegarde automatisée ni de test de restauration.

## Données et métier

- Toutes les données, procédures et seuils sont fictifs.
- Aucun seuil réglementaire n'est fourni ni inventé.
- Les dates de démonstration sont relatives à la date du seed.
- Le seed DEMO tronque le journal d'audit de la base ciblée.
- Le choix de l'organisation active est simplifié au premier membership.
- La clôture des interventions et les workflows complets seront implémentés avec les modules d'écriture.

## Environnement

- Le cluster PostgreSQL isolé est prévu pour le développement et la démonstration locale, pas pour la production.
- Le port 55432 et les identifiants générés sont locaux.
- Les tests E2E s'exécutent sur Chromium uniquement pour limiter l'empreinte disque/RAM.
- `npm audit` signale 4 vulnérabilités modérées dans l'outillage de développement (`drizzle-kit` → `esbuild`). Elles ne concernent pas le runtime de production mais doivent être suivies lors des mises à jour.
- Next.js 16 et Tailwind 4 sont récents ; les versions sont épinglées et le build est vérifié à chaque lot.

## Accessibilité et responsive

- Les écrans principaux ont été vérifiés visuellement en desktop et mobile.
- Les tests automatisés d'accessibilité (axe) ne sont pas encore intégrés.
- Les tableaux larges utilisent un défilement horizontal sur mobile.
- La barre de navigation mobile fixe nécessite une marge basse, déjà prévue dans le shell.

## Ce qui doit être validé par le commanditaire

1. Le périmètre exact des 10 rôles et de leurs permissions.
2. La politique de visibilité d'un technicien sur les autres interventions de son site.
3. Le contenu réel des procédures et seuils, à fournir par des experts métier.
4. Le niveau de signature attendu et sa valeur juridique.
5. La cible de déploiement (local, cloud, réseau isolé) et la stratégie de sauvegarde.
6. Le besoin multi-organisations et la notion d'organisation active.
7. Les règles de conservation des photos, rapports et données personnelles.
