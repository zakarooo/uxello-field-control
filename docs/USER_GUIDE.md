# Guide utilisateur — Lot 0

## Se connecter

1. Ouvrir `/login`.
2. Saisir un compte de démonstration, par exemple `admin@demo.local`.
3. Mot de passe : `Demo!2026`.
4. Valider « Se connecter ».

Les comptes et les données sont fictifs. Le bandeau supérieur rappelle en permanence que le prototype est indépendant et non affilié à Uxello ou VINCI Energies.

## Comprendre le périmètre

Chaque utilisateur ne voit que les données autorisées par :

- son rôle ;
- son organisation ;
- son entité (business unit) ;
- ses sites affectés ;
- ses interventions affectées.

Exemples :

- **Administrateur** : toutes les données de l'organisation, administration et audit.
- **Responsable d'affaires** : interventions de son entité, clients et patrimoine associés.
- **Technicien** : uniquement les interventions qui lui sont affectées. Il ne voit pas les autres interventions du même site.
- **Responsable du site client** : uniquement les sites qui lui sont affectés, sans création d'anomalie ni administration.

Une ressource hors périmètre renvoie une page 404 ; une page interdite renvoie une page 403.

## Tableau de bord

Le tableau de bord affiche :

- le nombre d'interventions ;
- les interventions planifiées ou affectées ;
- les interventions en cours ;
- les interventions en attente de validation ;
- le taux de réalisation ;
- les anomalies ouvertes ;
- les anomalies critiques ;
- les actions correctives en retard.

Les filtres permettent de choisir la période, le client, le site, l'activité et le responsable. Les indicateurs sont calculés côté serveur à partir de la base.

Le taux de réalisation mesure l'avancement des interventions. Il ne mesure **pas** la conformité des contrôles ni la conformité globale d'une installation.

## Navigation

| Écran | Contenu du lot 0 |
|---|---|
| Clients & sites | Liste des sites visibles, équipements et anomalies ouvertes |
| Patrimoine | Inventaire des équipements et états |
| Interventions | Liste filtrée des ordres de travail |
| Fiche intervention | Statut, progression, informations, équipements, anomalies, affectations, validations et points d'arrêt |
| Anomalies | Registre, gravité, statut, échéance |
| Procédures | Référentiel versionné, mentions fictives |
| Rapports | Rapports PDF versionnés, empreinte SHA-256 et téléchargement authentifié |
| Statistiques | Avancement, conformité des contrôles, anomalies et actions |
| Administration | Utilisateurs, rôles, permissions et audit récent |

## Clients, sites et patrimoine (lot 1)

Les rôles disposant des permissions de gestion peuvent :

- créer et modifier un client ;
- créer et modifier un site, avec informations d'accès ;
- ajouter un bâtiment, une zone et un contact ;
- créer et modifier un équipement, avec rattachement site/bâtiment/zone.

Les autres rôles conservent un accès en lecture selon leur périmètre.

### QR code

Chaque équipement possède un QR code opaque. Après connexion, scanner le QR code ouvre la fiche de l'équipement si celui-ci est dans le périmètre de l'utilisateur. Le QR peut être téléchargé depuis la fiche équipement.

### Documents privés

Les gestionnaires d'équipement peuvent téléverser un document (PDF, JPEG, PNG, WebP ou TXT, 10 Mo maximum). Le fichier est stocké hors de `public/`, contrôlé par type et signature binaire, puis téléchargeable uniquement par les utilisateurs autorisés.

Le lot 1 ne permet pas encore de supprimer ou remplacer un document.

### Historique équipement

La fiche équipement agrège :

- les interventions liées ;
- les anomalies détectées ;
- les documents téléversés.

## Procédures et checklists (lot 2)

Les rôles QSE et administrateur peuvent :

- gérer les familles d'équipements ;
- créer une procédure et sa première version brouillon ;
- ajouter, modifier et supprimer des étapes ;
- renseigner un critère de contrôle, une mesure, une photo ou une signature requis ;
- soumettre une version en revue, la valider, la publier ou l'archiver ;
- créer une nouvelle version par clonage des étapes ;
- ajouter des documents à une version.

Une version publiée ou archivée est immuable. Toute évolution passe par une nouvelle version.

### Génération de checklist

Sur une fiche intervention, un utilisateur habilité peut générer les checklists à partir de la procédure publiée applicable. Une checklist est créée par équipement compatible. Une nouvelle génération ne duplique pas les checklists existantes.

Les points de contrôle générés sont visibles sur la fiche intervention. Leur exécution sera disponible au lot 3.

## Exécution terrain (lot 3)

Les utilisateurs habilités peuvent :

- créer une intervention et l'affecter à un responsable ;
- affecter des techniciens et rattacher des équipements du site ;
- démarrer l'intervention ;
- renseigner chaque point de contrôle : conforme, non conforme, non applicable ou non testé ;
- justifier les résultats non applicables et non testés ;
- ajouter des commentaires ;
- saisir des mesures avec unité, instrument et référence ;
- ajouter des photos ;
- terminer la saisie et envoyer l'intervention en attente de validation.

La terminaison est bloquée si un contrôle obligatoire, une mesure ou une signature requise manque (la photo reste optionnelle), ou si un point d'arrêt bloquant reste ouvert.

## Validation, signature et rapports (lot 5)

- Les interventions terminées passent en attente de validation et un cycle de validation est créé.
- Le validateur approuve ou rejette chaque niveau dans l'ordre défini.
- Une approbation enregistre une signature simple avec nom, rôle, horodatage et empreinte SHA-256.
- Un rejet motivé renvoie l'intervention en cours ; une nouvelle soumission crée un nouveau cycle.
- Après validation complète, l'intervention peut être clôturée si aucune anomalie critique n'est ouverte.
- Un rapport PDF peut être généré, versionné et téléchargé ; chaque version archivée est immuable.
- Les rapports et signatures sont accessibles selon les permissions et le périmètre site.

## Qualité et sécurité (lot 4)

### Anomalies

- Déclaration depuis une intervention, un contrôle non conforme ou un équipement.
- Gravité, priorité, responsable et échéance.
- Prise en compte, traitement, résolution avec preuve, validation et clôture.
- Une anomalie critique ne peut pas être clôturée sans validation explicite.

### Actions correctives

- Ajout d'une action corrective avec responsable et échéance.
- Mise à jour : planifiée, en cours, réalisée, annulée.
- Vérification par un rôle habilité.

### Autorisations

- Demande pour une opération sensible : neutralisation, inhibition, mise hors service, essai, remise en service.
- Justification et mesures compensatoires obligatoires.
- Approbation ou refus par un responsable habilité.
- Remise en service avec preuve.

### Points d'arrêt

- Création d'un point d'arrêt bloquant.
- Levée avec preuve obligatoire.
- La clôture de l'intervention reste bloquée tant qu'un point d'arrêt n'est pas levé.

## Fiche intervention

La fiche est en lecture seule dans le lot 0. Elle montre :

- l'étape du workflow ;
- les alertes de point d'arrêt bloquant et d'anomalie critique ;
- les équipements concernés ;
- les affectations ;
- les validations ;
- les points d'arrêt.

L'exécution des contrôles, les photos et les signatures seront ajoutées au lot 3.

## Anomalies critiques

Une anomalie critique ne peut pas être considérée comme résolue par la simple clôture de l'intervention. Elle exige une résolution explicite, un validateur et une preuve.

## Administration

Accessible uniquement à l'administrateur général :

- liste des utilisateurs, rôles et entités ;
- nombre de permissions par rôle ;
- journal d'audit récent.

Le journal d'audit est append-only. Il ne peut pas être modifié ou supprimé depuis l'interface.

## Se déconnecter

Le bouton de déconnexion est en haut à droite. La session est fermée côté serveur et l'action est journalisée.

## Bonnes pratiques de démonstration

- Ne jamais saisir de données personnelles ou clients réelles.
- Ne pas présenter les procédures ou seuils comme réglementaires.
- Conserver la mention « Prototype indépendant » visible.
- Pour réinitialiser les données : `npm run db:seed`.
