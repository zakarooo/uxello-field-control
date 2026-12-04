# Rapport de livraison — Lot 3

## Objet

Quatrième lot de **UXELLO FIELD CONTROL** : création et planification des interventions, exécution des checklists, mesures, photos et terminaison terrain.

> Prototype indépendant – non affilié à Uxello ou VINCI Energies. Données, procédures et documents fictifs.

## Réalisé

### Ordres de travail

- Création d'une intervention avec site, type, priorité, titre, description, date prévue et responsable.
- Référence générée automatiquement.
- Modification des interventions non clôturées.
- Affectation et retrait d'utilisateurs.
- Rattachement d'équipements du site.

### Cycle d'exécution

- Démarrage : `planifiée`/`affectée` → `en cours`.
- Saisie des contrôles uniquement en cours.
- Terminaison : `en cours` → `en attente de validation`.
- Blocage si un contrôle obligatoire manque.
- Blocage si un point d'arrêt bloquant reste ouvert.
- Blocage si aucune checklist n'existe.

### Checklists

- Résultats : conforme, non conforme, non applicable, non testé.
- Justification obligatoire pour non applicable et non testé.
- Commentaire libre.
- Enregistrement de l'auteur et de l'horodatage.
- Mise à jour idempotente par point de contrôle.

### Mesures

- Valeur, unité, instrument, référence d'instrument et commentaire.
- Rattachement à la réponse, à l'intervention et à l'équipement.
- Résultat calculé uniquement si un seuil validé existe.
- Sans seuil validé, résultat **indéterminé** — aucun seuil réglementaire inventé.

### Photos

- Ajout de photos JPEG, PNG ou WebP sur un point de contrôle.
- Stockage privé hors de `public/`, empreinte SHA-256.
- Affichage et téléchargement via une route authentifiée.
- Contrôle du périmètre de l'intervention.

## Preuves de vérification

| Vérification | Résultat | Statut |
|---|---|---|
| `npm run typecheck` | Aucune erreur | **CONFIRMÉ** |
| `npm run lint` | Aucune erreur | **CONFIRMÉ** |
| `npm run test:unit` | 4 fichiers, 23 tests réussis | **CONFIRMÉ** |
| `npm run test:integration` | 3 fichiers, 19 tests réussis | **CONFIRMÉ** |
| `npm run build` | Build réussi, 35 routes | **CONFIRMÉ** |
| `npm run test:e2e` | 11 tests Chromium réussis | **CONFIRMÉ** |
| `npm run verify` | Chaîne complète réussie | **CONFIRMÉ** |

Un parcours manuel complet a été exécuté :

**génération de checklist → démarrage → quatre contrôles → mesure → photo → tentative de clôture bloquée par point d'arrêt → clôture réussie sur une intervention sans point d'arrêt.**

## Limites connues

- Un contrôle non conforme ne crée pas encore automatiquement une anomalie (lot 4).
- Les points d'arrêt sont contrôlés mais leur levée n'est pas encore saisissable (lot 4).
- Les signatures requises ne sont pas encore recueillies (lot 5).
- La validation finale n'est pas encore disponible (lot 5).
- Les seuils de mesure ne sont pas configurables dans l'interface.
- Les mesures et photos ne sont pas supprimables.
- Le formulaire de création d'intervention n'ajoute pas les équipements en une seule étape.
- Les affectations multiples ne sont pas encore organisées en équipes.

## Décisions attendues

1. Valider les règles de clôture et les points d'arrêt obligatoires.
2. Définir les niveaux de validation finaux.
3. Fournir les seuils de mesure réels et leur source.
4. Statuer sur la suppression/archivage des photos et mesures.
5. Valider les règles de réouverture d'une intervention terminée.

## Prochain lot recommandé

**Lot 4 — Qualité et sécurité** :

- anomalie créée depuis un contrôle non conforme ;
- actions correctives et échéances ;
- autorisations d'opérations sensibles ;
- levée des points d'arrêt avec preuve ;
- remise en service ;
- tests des invariants critiques.
