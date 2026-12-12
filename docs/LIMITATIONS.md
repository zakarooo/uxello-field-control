# Limites connues — Lots 0 à 5

## Périmètre fonctionnel

Le lot 0 est une tranche verticale de pilotage. Le lot 1 ajoute la gestion du patrimoine et des documents. Le lot 2 ajoute le référentiel versionné et la génération de checklists. Le lot 3 ajoute l'exécution terrain, les mesures et les photos. Le lot 4 ajoute les anomalies, actions correctives, autorisations et points d'arrêt. Le lot 4.5 ajoute la génération intelligente par équipement, les règles conditionnelles, les commentaires proposés, les anomalies préremplies, les pièces jointes et le blocage de clôture. Le lot 5 ajoute la validation multi-niveaux, les signatures simples, les rapports PDF archivés et les indicateurs de conformité.

Encore non développé :

- Signature électronique qualifiée et archivage probant certifié.
- PWA, mode hors ligne, synchronisation et résolution de conflits.
- Notifications.
- Multi-organisations avec sélection de l'organisation active.

## Limites des modes opératoires — incréments 1 à 4

- Le parcours complet multi-utilisateurs est couvert par les tests d'intégration, pas par un E2E navigateur multi-sessions.
- L'affichage par phases est couvert en intégration et par un E2E sur checklist historique ; il n'existe pas encore d'E2E avec une procédure phaseée publiée et utilisée sur une intervention.
- Les versions `validated` héritées sans revues technique/QSE peuvent nécessiter une nouvelle version ou une reprise manuelle.
- Les notifications sont applicatives ; aucun e-mail ni push n'est envoyé.
- La branche Neon de production n'a pas été migrée ; seule la branche `preproduction` l'est.
- L'exemple Q-Fuel est un brouillon fictif à compléter par un expert ; il ne contient aucune séquence universelle de neutralisation.
- Les signatures de revue sont des signatures simples tracées, non qualifiées.

## Limites du lot 5

- La signature est une signature simple tracée (nom, rôle, horodatage, empreinte SHA-256, IP/UA), non qualifiée au sens eIDAS.
- L'archivage PDF utilise le stockage configuré (local ou objet) avec hash et immuabilité applicative ; il ne constitue pas un archivage probant certifié.
- Les règles de validation DEMO sont fictives et administrées en base ; aucun seuil réglementaire réel n'est fourni.
- Les validateurs ne reçoivent pas encore de notification automatique.
- La réouverture d'une intervention clôturée n'est pas exposée dans l'interface.
- Les rapports sont générés en français, sans modèle client personnalisable.
- La PWA et le mode hors ligne restent hors périmètre.

## Limites du lot 4.5

- La signature de contrôle est une signature simple tracée (nom, horodatage, empreinte SHA-256) ; le module complet de signature électronique reste au lot 5.
- Les règles conditionnelles couvrent le résultat d'un contrôle précédent et l'état de l'équipement ; les combinaisons booléennes complexes ne sont pas encore configurables.
- La matrice de gravité est indicative et doit être confirmée par le technicien ; elle ne remplace pas une analyse de risque métier.
- Les demandes de fiche manquante sont tracées et visibles sur l'intervention, sans notification automatique ni workflow d'affectation.
- Les pièces jointes utilisent le stockage configuré et ne sont pas encore analysées par un antivirus.
- Les seuils de mesure restent dépendants d'une configuration validée ; sans seuil, le résultat est indéterminé.
- Les rapports PDF, la PWA et le mode hors ligne restent hors périmètre.

## Limites du lot 4

- La déclaration d'anomalie depuis un contrôle non conforme est proposée par un lien, sans création automatique.
- Une anomalie non critique peut être clôturée après résolution sans validation distincte ; seule la criticité impose la validation.
- Les autorisations sont approuvées directement en statut actif ; il n'existe pas encore de statut approuvé séparé avant activation.
- La levée d'un point d'arrêt et la remise en service d'une autorisation sont deux actions distinctes, non automatiquement liées.
- Les preuves sont des textes libres, sans pièce jointe dédiée.
- Pas d'analyse de risque structurée, de matrice de criticité ou de règles de délégation.
- Pas de notification automatique des responsables ou des approbateurs.
- Pas de historique dédié par anomalie en dehors de l'audit global.
- Les actions correctives ne sont pas encore liées à un plan de charge ou à une intervention corrective.

## Limites du lot 3

- Un résultat non conforme ne crée pas encore automatiquement une anomalie ; ce workflow arrive au lot 4.
- Les points d'arrêt sont contrôlés à la clôture mais leur levée n'est pas encore saisissable.
- Les signatures requises par une étape ne sont pas encore recueillies ; la complétion les ignore temporairement.
- Les seuils de mesure ne sont pas configurables dans l'interface ; sans seuil validé, le résultat reste indéterminé.
- Les mesures ne sont pas encore modifiables ou supprimables.
- Les photos ne sont pas encore supprimables.
- La validation finale et la clôture définitive seront livrées au lot 5.
- Le formulaire de création d'intervention n'ajoute pas encore les équipements en une seule étape ; ils sont ajoutés depuis la fiche intervention.
- Les affectations multiples et la notion d'équipe ne sont pas encore modélisées finement.

## Limites du lot 2

- Les checklists sont générées mais leurs points de contrôle ne sont pas encore exécutables.
- La génération choisit la dernière version publiée applicable ; il n'existe pas encore de règles d'application avancées par type de site ou de risque.
- Les seuils de mesure sont modélisés mais pas encore saisis ni validés dans l'interface.
- Une version validée peut encore être modifiée en base ; l'interface limite l'édition aux statuts brouillon et en revue.
- Les documents de procédure ne sont pas encore supprimables.
- Le versionnement ne gère pas encore les motifs de changement, les approbations multiples ou les dates d'effet planifiées.
- Les familles d'équipements sont propres à l'organisation et ne disposent pas encore d'import ou de référentiel national.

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

- En-têtes de sécurité de base configurés (nosniff, frame, referrer, permissions, HSTS) ; CSP stricte non encore configurée.
- Pas de MFA ni de SSO.
- Pas d'antivirus sur les fichiers téléversés.
- Signature électronique simple, non qualifiée.
- Le rôle applicatif peut insérer dans l'audit ; l'intégrité repose sur le chaînage et les privilèges, pas sur un service externe.
- Le stockage local reste adapté au développement local, mais il est refusé sur Vercel (`VERCEL=1`).
- Pas de sauvegarde automatisée ni de test de restauration.
- Les tests de concurrence des actions anomalies ne sont pas écrits.

## Données et métier

- Toutes les données, procédures et seuils sont fictifs.
- Aucun seuil réglementaire n'est fourni ni inventé.
- Les dates de démonstration sont relatives à la date du seed.
- Le seed DEMO tronque le journal d'audit de la base ciblée.
- Le choix de l'organisation active est simplifié au premier membership.
- La clôture des interventions et les workflows complets seront implémentés avec les modules d'écriture.

## Environnement

- Le cluster PostgreSQL isolé est prévu pour le développement et la démonstration locale, pas pour la production.
- Le stockage objet a été validé contre le bucket Neon `uxello-documents` (upload, lecture, suppression, migration).
- Le port 55432 et les identifiants générés sont locaux.
- Les tests E2E s'exécutent sur Chromium uniquement pour limiter l'empreinte disque/RAM.
- `npm audit --omit=dev` signale 4 vulnérabilités modérées transitives (`better-auth` → `drizzle-kit` → `esbuild`). Elles concernent l'outillage de développement, pas le runtime Next, mais doivent être suivies lors des mises à jour.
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
