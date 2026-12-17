# Parcours de démonstration — Lot 0

## Préparation

```powershell
npm run db:start
npm run db:migrate
npm run db:seed
npm run dev
```

Ouvrir <http://localhost:3000>. Mot de passe commun : `Demo!2026`.

## Scénario 1 — Pilotage et qualité (5 minutes)

1. **Connexion administrateur** : `admin@demo.local`.
2. **Tableau de bord** : montrer les 14 interventions, le taux de réalisation, les anomalies critiques et les actions en retard.
3. **Filtrer** : choisir l'agence ou un site, puis une période de 30 jours. Les indicateurs et l'activité récente se recalculent.
4. **Ouvrir une intervention** : cliquer sur `WO-2026-0005` « Défaut de supervision sur la centrale SSI ».
5. **Montrer les alertes** : anomalie critique ouverte, point d'arrêt bloquant, validation en attente.
6. **Ouvrir les anomalies** : filtrer sur `Critique`, montrer `ANO-2026-001`.
7. **Administration** : montrer les 10 rôles, les permissions et le journal d'audit contenant la connexion.
8. **Anomalie critique** : expliquer qu'elle ne peut pas être fermée par la clôture de l'intervention, et qu'une preuve + validation sont exigées.

## Scénario 2 — Terrain et périmètre (5 minutes)

1. **Connexion technicien** : `technicien@demo.local`.
2. **Tableau de bord** : 4 interventions affectées seulement.
3. **Interventions** : vérifier que les interventions non affectées du même site ne sont pas visibles.
4. **Tenter `/admin`** : accès refusé (403).
5. **Connexion responsable client** : `client@demo.local`.
6. **Clients & sites** : seul le site « Résidence Les Tilleuls (fictif) » est visible.
7. **Tenter une intervention d'un autre site** : elle n'est pas accessible.

## Scénario 3 — Référentiel (3 minutes)

1. **Connexion QSE** : `qse@demo.local`.
2. **Procédures** : montrer les versions publiées et la mention « Exemple fictif – validation métier requise ».
3. **Statistiques** : montrer la distinction entre avancement des interventions et conformité des contrôles.
4. **Rapports** : ouvrir le registre des rapports générés et les versions archivées.

## Scénario 4 — Patrimoine et document (5 minutes)

1. **Connexion administrateur**.
2. **Clients & sites** : ouvrir « Laiterie du Val Clair (fictif) ».
3. **Site de production Val Clair** : montrer les bâtiments, zones et équipements.
4. **SPR-VAL-001** : montrer la fiche équipement, le QR code et l'historique.
5. **Document privé** : télécharger le plan fictif et vérifier qu'il passe par `/api/documents/...`.
6. **Ajouter un document** : téléverser un fichier texte fictif, constater le message de succès.
7. **QR code** : ouvrir `/e/qr-spr-val-001` et vérifier la redirection vers la fiche équipement.
8. **Technicien** : vérifier qu'il peut consulter l'équipement de son périmètre mais pas le modifier ni accéder à `/clients/new`.

## Scénario 5 — Procédures et génération de checklist (6 minutes)

1. **Connexion QSE** : `qse@demo.local`.
2. **Procédures** : ouvrir `PROC-SSI-001`.
3. **Version publiée** : ouvrir `v4`, montrer les étapes, critères et exigences.
4. **Nouvelle version** : créer une version, ajouter une étape, la soumettre en revue, la valider puis la publier.
5. **Immutabilité** : constater que les formulaires d'édition disparaissent après publication.
6. **Familles** : ouvrir `/procedures/categories` et montrer les familles d'équipements.
7. **Génération** : se connecter en administrateur, ouvrir l'intervention `WO-2026-0005`, générer les checklists.
8. **Idempotence** : relancer la génération et constater qu'aucune checklist n'est dupliquée.

## Scénario 6 — Exécution terrain et fiche intelligente (8 minutes)

1. **Connexion administrateur** : affecter un technicien et un équipement à une intervention si nécessaire.
2. **Connexion technicien** : ouvrir `WO-2026-0013`.
3. **Exécution** : ouvrir l'espace d'exécution ; constater une fiche distincte par équipement et la progression.
4. **Contrôles** : sélectionner un résultat et constater le commentaire proposé, puis le modifier.
5. **Mesure** : saisir une valeur, une unité et un instrument ; constater le résultat indéterminé sans seuil validé, puis joindre un justificatif.
6. **Photo** : ajouter une photo (ou un document) et vérifier son affichage.
7. **Anomalie préremplie** : sur un contrôle non conforme, ouvrir le lien « Déclarer une anomalie » et constater le titre, la description, la gravité et la priorité proposés.
8. **Anti-doublon** : revenir sur le contrôle et constater que la déclaration renvoie vers l'anomalie déjà liée.
9. **Blocage** : tenter de terminer avec un contrôle, une mesure ou une signature obligatoire manquante ; vérifier que l'absence de photo ne bloque pas.
10. **Terminaison** : sur une intervention complète, terminer et constater le passage en attente de validation.

## Scénario 7 — Fiche manquante et matrice de gravité (4 minutes)

1. **Fiche manquante** : ouvrir `WO-2026-0014`, constater l'équipement sans fiche applicable.
2. **Demande tracée** : saisir une précision et cliquer sur « Demander la fiche » ; constater la confirmation et le statut de la demande.
3. **Aucune sélection arbitraire** : vérifier qu'aucune procédure n'est choisie automatiquement.
4. **Matrice** : en administrateur, ouvrir `/anomalies/rules` et créer une règle indicative par famille.

## Scénario 8 — Anomalie critique, autorisation et point d'arrêt (8 minutes)

1. **Connexion administrateur**.
2. **Anomalies** : ouvrir `ANO-2026-001` « Défaut de supervision persistant ».
3. **Résolution** : constater l'absence de clôture directe, saisir une preuve, marquer résolue, valider puis clôturer.
4. **Action corrective** : ouvrir `ANO-2026-002`, ajouter une action corrective avec responsable et échéance.
5. **Autorisations** : ouvrir le registre, montrer la neutralisation active et sa remise en service avec preuve.
6. **Point d'arrêt** : ouvrir `WO-2026-0005`, constater le point d'arrêt bloquant, saisir une preuve de levée.
7. **Contrôle** : vérifier que la clôture reste bloquée tant que le point d'arrêt n'est pas levé.
8. **Périmètre** : vérifier que le technicien n'accède pas au registre des autorisations.

## Scénario 9 — Validation, signature et rapport PDF (7 minutes)

1. **Connexion QSE** : `qse@demo.local`.
2. **Intervention à valider** : ouvrir `WO-2026-0002`, section « Validation et restitution ».
3. **Approbation** : saisir un commentaire, cliquer sur « Approuver et signer » ; constater la signature simple et l'empreinte.
4. **Clôture** : cliquer sur « Clôturer l'intervention ».
5. **Rapport** : cliquer sur « Générer le rapport PDF » ; constater le numéro `RPT-…`, la version et l'empreinte SHA-256.
6. **Téléchargement** : ouvrir le PDF et vérifier qu'il reprend les contrôles, mesures, anomalies et validations.
7. **Registre** : ouvrir `/reports` et retrouver le rapport.
8. **Rejet** : ouvrir `WO-2026-0011`, saisir un motif et rejeter ; constater le retour en cours.
9. **Matrice** : ouvrir `/validations` et montrer les deux niveaux fictifs.

## Scénarios prévus aux lots suivants

### Sprinkler — du contrôle au rapport

1. Sélectionner un site et son patrimoine.
2. Ouvrir un ordre de travail sprinkler.
3. Affecter un technicien.
4. Générer la checklist depuis la procédure et sa version.
5. Saisir les contrôles, une mesure et une photo.
6. Déclarer une anomalie.
7. Créer une action corrective.
8. Faire valider par le responsable.
9. Générer le PDF et consulter l'historique.

### Désenfumage — autorisation et point d'arrêt

1. Ouvrir une intervention de désenfumage.
2. Demander une autorisation de neutralisation.
3. Renseigner les mesures compensatoires.
4. Lever le point d'arrêt avec preuve.
5. Réaliser les essais et la remise en service.
6. Valider et générer le rapport.

Ces deux parcours seront exécutables lorsque les lots 2 à 5 seront livrés. Le lot 0 fournit les données, le modèle et les invariants nécessaires.

## Remise à zéro

```powershell
npm run db:seed
```

Le seed recrée l'organisation fictive `demo-protect`. Ne jamais utiliser cette commande sur une base contenant des données réelles.
