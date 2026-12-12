# Recette métier — modes opératoires sur préproduction

Date : 12 décembre 2026  
Environnement : branche Neon `preproduction` (`br-aged-rain-bgz7b92b`) + bucket `uxello-documents`  
Application : `http://localhost:3200` (`npm run start:preprod`)
Statut : **recette technique automatisée validée ; validation métier experte en attente**.

## 0. Session de recette

L'application de recette tourne sur `http://localhost:3200`, connectée à la base et au bucket **preproduction**. La production n'est pas utilisée.

```powershell
npm run start:preprod
```

Contrôle de santé :

```powershell
Invoke-RestMethod http://localhost:3200/api/health
```

Attendu : `status: ok`, `database: ok`, `storage: s3`.

Les experts doivent utiliser les comptes DEMO ci-dessous et consigner leurs observations dans la section 4. Aucun agent ne prononce la validation métier.

## 1. Rôles et comptes de démonstration

Mot de passe commun : `Demo!2026`.

| Rôle | Compte | Usage recette |
|---|---|---|
| QSE / auteur | `qse@demo.local` | Rédaction, revue QSE si non auteur |
| Responsable d'affaires | `affaires@demo.local` | Revue technique |
| Administrateur | `admin@demo.local` | Revue QSE de secours, contrôle global |
| Directeur | `directeur@demo.local` | Publication, suspension, archivage |
| Technicien | `technicien@demo.local` | Exécution terrain |
| Responsable site client | `client@demo.local` | Lecture seule du site |

## 2. Légende

- **Vérifié auto** : couvert par un test unitaire, d'intégration ou E2E.
- **À valider expert** : le comportement technique est vérifié, mais la pertinence métier, la conformité ou la sécurité réelle doit être validée par une personne compétente.

## 3. Scénarios

### S1 — Rédaction d'un mode opératoire

**Acteur :** QSE.  
**Support :** brouillon `PROC-SPR-QFUEL-001`.

1. Ouvrir le brouillon Q-Fuel.
2. Vérifier le cadrage : objectif, périmètre, type d'installation, prérequis, conditions de sécurité et de remise en service.
3. Vérifier les cinq phases.
4. Vérifier les risques, mesures de sécurité et ressources.
5. Ajouter une étape et la rattacher à la phase Exécution.
6. Enregistrer.

**Attendu :** l'étape apparaît avec sa phase, son type et l'absence de point d'arrêt par défaut.  
**Statut :** **Vérifié auto** (E2E recette).  
**À valider expert :** pertinence des risques, des mesures et des critères.

### S2 — Revue technique

**Acteur :** responsable d'affaires.

1. Ouvrir la version soumise.
2. Approuver la revue technique.

**Attendu :** passage en revue QSE, signature simple et notification aux validateurs QSE.  
**Statut :** **Vérifié auto** (E2E + intégration).  
**À valider expert :** cohérence technique du mode opératoire.

### S3 — Revue QSE

**Acteur :** QSE distinct de l'auteur, ou administrateur.

1. Ouvrir la version en revue QSE.
2. Approuver ou refuser avec motif.

**Attendu :** passage en `validated` ou `to_correct`, signature et notification.  
**Statut :** **Vérifié auto**.  
**À valider expert :** conformité documentaire, risques et mesures de prévention.

### S4 — Publication

**Acteur :** directeur.

1. Ouvrir la version validée.
2. Publier.

**Attendu :** version publiée, ancienne version publiée archivée, notification à l'auteur et aux validateurs.  
**Statut :** **Vérifié auto** (E2E recette et intégration).  
**À valider expert :** autorisation de diffusion.

### S5 — Séparation des responsabilités

1. L'auteur tente la revue technique de sa version.
2. Le validateur technique tente la revue QSE.
3. L'auteur ou le validateur QSE tente la publication.

**Attendu :** refus serveur explicite dans les trois cas.  
**Statut :** **Vérifié auto** (intégration).  
**À valider expert :** adéquation avec l'organisation réelle des responsabilités.

### S6 — Complétude avant publication

1. Tenter de publier une version sans objectif, phase, étape, risque, mesure de sécurité ou ressource.
2. Tenter de publier sans les deux revues approuvées.

**Attendu :** publication bloquée avec la liste des éléments manquants.  
**Statut :** **Vérifié auto** (intégration).  
**À valider expert :** caractère suffisant de la liste d'exigences.

### S7 — Exécution par phases

**Acteur :** technicien.

1. Ouvrir une intervention utilisant une procédure phaseée.
2. Vérifier l'affichage du cadrage, des phases, risques et mesures de sécurité.
3. Tenter de saisir une étape d'exécution avant les étapes de préparation/sécurité obligatoires.
4. Compléter les phases amont puis l'exécution.

**Attendu :** blocage serveur tant que les phases amont obligatoires ne sont pas renseignées ; contrôles groupés par phase.  
**Statut :** **Vérifié auto** pour le service et le regroupement ; **E2E sur checklist historique** pour l'affichage.  
**À valider expert :** sur une procédure phaseée publiée et une intervention réelle de préproduction.

### S8 — Point d'arrêt

1. Vérifier la génération automatique d'un point d'arrêt depuis une étape de type point d'arrêt.
2. Tenter de clôturer sans preuve de levée.
3. Lever avec preuve.

**Attendu :** clôture bloquée puis autorisée après levée.  
**Statut :** **Vérifié auto** (intégration et E2E existants).  
**À valider expert :** pertinence des points d'arrêt et des preuves.

### S9 — Suspension, reprise et archivage

1. Suspendre une version publiée avec motif.
2. Vérifier que le contenu reste immuable.
3. Lever la suspension.
4. Archiver.

**Attendu :** transitions autorisées, contenu immuable, notifications.  
**Statut :** **Vérifié auto** (intégration).  
**À valider expert :** procédure de suspension et de remise en service.

### S10 — Notifications

1. Soumettre une version.
2. Vérifier la notification du validateur technique.
3. Approuver techniquement.
4. Vérifier la notification du validateur QSE.
5. Publier.
6. Vérifier la notification de l'auteur et des validateurs.

**Attendu :** notifications applicatives visibles dans `/notifications`, compteur non lu, lecture unitaire et globale.  
**Statut :** **Vérifié auto** (intégration + E2E).  
**À valider expert :** pertinence des destinataires et des délais.

### S11 — Rapport PDF

1. Générer un rapport sur une intervention clôturée.
2. Télécharger le PDF.
3. Vérifier la présence du cadrage, des phases, des risques, des mesures de sécurité et des points d'arrêt.

**Attendu :** PDF réel, empreinte SHA-256, contenu du mode opératoire présent.  
**Statut :** **Vérifié auto** pour le snapshot et la génération ; contrôle visuel final à faire.  
**À valider expert :** lisibilité et valeur probante.

### S12 — Mobile

1. Se connecter en technicien sur un viewport 390 px.
2. Vérifier l'exécution, les phases, les mesures et les signatures.
3. Vérifier la validation et le téléchargement du PDF.

**Attendu :** pas de débordement horizontal, cibles tactiles utilisables.  
**Statut :** **Vérifié auto** pour les écrans couverts par les E2E mobiles.  
**À valider expert :** ergonomie terrain réelle.

## 4. Points nécessitant une validation métier

L'agent ne valide pas :

- la pertinence des risques, seuils, tolérances et critères d'acceptation ;
- la conformité réglementaire ou normative ;
- les séquences de consignation, neutralisation ou remise en service ;
- la valeur juridique de la signature simple ;
- l'aptitude d'un technicien ou d'une installation ;
- la décision de publier, suspendre ou remettre en service.

## 5. Preuves techniques

| Preuve | Résultat |
|---|---|
| `npm run verify` local | 76 unitaires, 56 intégration, 26 E2E, build 41 routes |
| E2E Neon preproduction | 26/26 |
| `db:check` préproduction | 15 migrations, tables et triggers OK |
| Recette E2E | rédaction → revue technique → revue QSE → publication |

## 6. Décision

**GO technique** pour poursuivre la recette métier avec des experts.  
**Validation métier non prononcée** : elle doit être réalisée par les responsables techniques, QSE et direction sur les scenarios S1 à S12.

## 7. Compte-rendu de recette

| Scénario | Résultat observé | Observation / écart | Validé par | Date |
|---|---|---|---|---|
| S1 — Rédaction | | | | |
| S2 — Revue technique | | | | |
| S3 — Revue QSE | | | | |
| S4 — Publication | | | | |
| S5 — Séparation | | | | |
| S6 — Complétude | | | | |
| S7 — Exécution par phases | | | | |
| S8 — Point d'arrêt | | | | |
| S9 — Suspension / reprise / archivage | | | | |
| S10 — Notifications | | | | |
| S11 — Rapport PDF | | | | |
| S12 — Mobile | | | | |

**Décision de recette :** ☐ GO métier ☐ GO avec réserves ☐ NO GO

**Réserves / actions :**

**Validé par :**
Nom, fonction, date, signature.
