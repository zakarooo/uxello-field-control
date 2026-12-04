# Rapport de livraison — Lot 2

## Objet

Troisième lot de **UXELLO FIELD CONTROL** : référentiel métier versionné, familles d'équipements, étapes de contrôle, documents de procédure et génération de checklists.

> Prototype indépendant – non affilié à Uxello ou VINCI Energies. Données, procédures et documents fictifs.

## Réalisé

### Familles d'équipements

- Liste des familles avec code, nom, famille métier et nombre d'équipements.
- Création et modification d'une famille.
- Les familles alimentent les équipements et les procédures.

### Procédures

- Création d'une procédure et de sa version 1 brouillon.
- Modification des métadonnées.
- Liste des versions avec statut, auteur, validateur, date et nombre d'étapes.
- Page de version dédiée.

### Versionnement

Workflow implémenté :

**brouillon → en revue → validée → publiée → archivée**

- Soumission en revue.
- Validation avec enregistrement du validateur.
- Publication avec archivage automatique des versions précédemment publiées.
- Archivage.
- Création d'une nouvelle version par clonage des étapes.
- Une version publiée ou archivée ne peut plus être modifiée.
- Les étapes et documents d'une version publiée ou archivée sont également protégés par des triggers PostgreSQL.

### Étapes de contrôle

- Ajout, modification et suppression d'étapes.
- Titre, description, critère de contrôle.
- Type : visuel, mesure, essai fonctionnel, documentaire.
- Exigences : obligatoire, mesure avec unité, photo, signature.
- Renumérotation après suppression.

### Documents de procédure

- Upload de documents privés sur une version en brouillon ou en revue.
- Mêmes contrôles que les documents d'équipement : taille, MIME, signature binaire, SHA-256.
- Téléchargement authentifié avec permission `procedure:read`.
- Audit des téléchargements.

### Génération de checklists

- Génération depuis la fiche intervention.
- Utilisation de la version liée à l'intervention si elle est publiée.
- Sinon, recherche de la dernière version publiée correspondant au type d'intervention et à la famille des équipements.
- Une checklist par équipement compatible.
- Snapshot des étapes dans les points de contrôle.
- Génération idempotente : pas de doublon pour le même équipement et la même version.
- Affichage de la progression (points répondus / total) sur la fiche intervention.

## Preuves de vérification

| Vérification | Résultat | Statut |
|---|---|---|
| `npm run typecheck` | Aucune erreur | **CONFIRMÉ** |
| `npm run lint` | Aucune erreur | **CONFIRMÉ** |
| `npm run test:unit` | 3 fichiers, 20 tests réussis | **CONFIRMÉ** |
| `npm run test:integration` | 3 fichiers, 19 tests réussis | **CONFIRMÉ** |
| `npm run build` | Build réussi, 32 routes | **CONFIRMÉ** |
| `npm run test:e2e` | 9 tests Chromium réussis | **CONFIRMÉ** |
| `npm run verify` | Chaîne complète réussie | **CONFIRMÉ** |

Un parcours manuel complet a été exécuté :

**création procédure → ajout étape → soumission en revue → validation → publication → nouvelle version avec étape clonée → génération de checklist → nouvelle génération sans doublon.**

Les données de test ont ensuite été réinitialisées par `npm run db:seed`.

## Limites connues

- Les checklists générées ne sont pas encore exécutables.
- Pas encore de seuils de mesure saisis ou validés dans l'interface.
- Une version validée reste modifiable en base ; l'interface limite l'édition aux statuts brouillon et en revue.
- Pas de motif de changement, d'approbation multiple ni de date d'effet planifiée.
- Les documents de procédure ne sont pas supprimables.
- Les règles d'application des procédures restent simples (type d'intervention + famille).
- Pas d'import de référentiel national ou de procédures existantes.

## Décisions attendues

1. Valider les règles d'application des procédures par site, risque ou contrat.
2. Définir les niveaux d'approbation des procédures.
3. Valider la politique de conservation des versions et documents.
4. Fournir les procédures et critères réels à intégrer.
5. Statuer sur les seuils de mesure et leur validation expert.

## Prochain lot recommandé

**Lot 3 — Exécution des interventions** :

- exécution des checklists générées ;
- réponses conforme / non conforme / non applicable / non testé ;
- justifications obligatoires ;
- saisie des mesures et photos ;
- progression et horodatage ;
- tests de workflow et de permissions.
