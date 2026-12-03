# Rapport de livraison — Lot 1

## Objet

Deuxième lot de **UXELLO FIELD CONTROL** : gestion des clients, sites, bâtiments, zones, contacts, équipements, QR codes, documents privés et historique équipement.

> Prototype indépendant – non affilié à Uxello ou VINCI Energies. Données, procédures et documents fictifs.

## Réalisé

### Clients et sites

- Liste des clients/sites filtrée par périmètre.
- Création d'un client avec code unique, entité, contacts et adresse.
- Modification d'un client.
- Fiche client avec sites rattachés et contacts.
- Création et modification d'un site avec informations d'accès.
- Fiche site avec bâtiments, zones, équipements et contacts.
- Ajout de bâtiments, zones et contacts depuis la fiche site.
- Filtrage des entités et clients selon le périmètre de l'utilisateur.

### Équipements

- Création et modification d'un équipement.
- Rattachement site / bâtiment / zone avec contrôle serveur de cohérence.
- Référence interne normalisée et unique par organisation.
- État, marque, modèle, numéro de série, date d'installation et localisation.
- Fiche équipement complète.

### QR codes

- Génération automatique d'un `qr_token` opaque à la création.
- QR code PNG généré côté serveur.
- Téléchargement du QR.
- Route `/e/[token]` authentifiée, avec contrôle de périmètre, redirigeant vers la fiche équipement.

### Documents privés

- Upload de PDF, JPEG, PNG, WebP et TXT.
- Limite de 10 Mo, corps Server Action limité à 12 Mo.
- Contrôle du type MIME et de la signature binaire.
- Nom de fichier assaini et clé de stockage aléatoire.
- Stockage sous `var/storage/`, hors de `public/`.
- Empreinte SHA-256 enregistrée.
- Téléchargement via `/api/documents/[id]` après contrôle de session, d'organisation et de site.
- En-têtes `Content-Disposition`, `nosniff` et `no-store`.
- Téléchargement journalisé dans l'audit.

### Historique équipement

- Interventions liées à l'équipement.
- Anomalies détectées.
- Documents téléversés.
- Chronologie triée par date.

## Preuves de vérification

| Vérification | Résultat | Statut |
|---|---|---|
| `npm run typecheck` | Aucune erreur | **CONFIRMÉ** |
| `npm run lint` | Aucune erreur | **CONFIRMÉ** |
| `npm run test:unit` | 3 fichiers, 19 tests réussis | **CONFIRMÉ** |
| `npm run test:integration` | 2 fichiers, 16 tests réussis | **CONFIRMÉ** |
| `npm run build` | Build réussi, 26 routes | **CONFIRMÉ** |
| `npm run test:e2e` | 7 tests Chromium réussis | **CONFIRMÉ** |
| `npm run verify` | Chaîne complète réussie | **CONFIRMÉ** |

Les tests d'intégration couvrent notamment le stockage privé : PDF valide, MIME interdit, signature incohérente et dépassement de taille.

Un parcours manuel complet a également été exécuté : création client → site → bâtiment → équipement → upload d'un document, puis remise à zéro du seed DEMO.

## Limites connues

- Suppression/remplacement de document non disponibles.
- Stockage local, non adapté à un déploiement multi-instances.
- Pas d'antivirus sur les fichiers.
- QR code opaque mais non signé cryptographiquement.
- Pas de galerie photo ni de miniatures.
- Le changement de site dans le formulaire équipement ne recharge pas dynamiquement les bâtiments/zones ; une localisation incohérente est rejetée côté serveur.
- Pas d'import en masse ni de pièces jointes d'anomalies.

## Décisions attendues

1. Politique de suppression/archivage des documents.
2. Cible de stockage objet et stratégie de rétention.
3. Besoin de signature cryptographique des QR codes.
4. Niveau d'antivirus exigé selon l'environnement de déploiement.

## Prochain lot recommandé

**Lot 2 — Référentiel métier et checklists** :

- édition et versionnement des procédures ;
- étapes et critères de contrôle ;
- génération dynamique des checklists ;
- seuils de mesure configurables et validation expert ;
- tests de versionnement et de génération.
