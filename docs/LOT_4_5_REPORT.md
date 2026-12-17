# Lot 4.5 — Moteur intelligent des fiches de contrôle

Branche : `feat/uxello-field-control`  
Date : **4 décembre 2026**  
Périmètre : génération automatique par équipement, règles conditionnelles, commentaires proposés, préremplissage d'anomalie, pièces jointes, blocage de clôture, UX mobile terrain.

## 1. Bilan fonctionnel

| Exigence | Implémentation | Statut |
|---|---|---|
| Identifier tous les équipements de l'intervention | `generateChecklistsForWorkOrder` parcourt `work_order_equipment` | **CONFIRMÉ** |
| Une checklist par équipement | Génération et index d'unicité par intervention + équipement | **CONFIRMÉ** |
| Résolution de la procédure publiée applicable | Dernière version publiée par famille et type d'intervention, ou version explicitement choisie | **CONFIRMÉ** |
| Intervention multi-familles | Une checklist par famille (sprinkler, SSI, désenfumage) | **CONFIRMÉ** |
| Absence de procédure | Aucune sélection arbitraire ; équipements listés comme manquants | **CONFIRMÉ** |
| Idempotence | Aucune duplication à la relance | **CONFIRMÉ** |
| Demande de fiche manquante | Formulaire tracé par équipement et intervention (`procedure_requests`) | **CONFIRMÉ** |
| Procédure publiée non modifiable | Triggers d'immutabilité existants conservés | **CONFIRMÉ** |
| Règles conditionnelles | `condition_rule` sur étapes et contrôles, statuts `applicable` / `pending` / `skipped` | **CONFIRMÉ** |
| Justification d'un contrôle ignoré | `skip_reason` et libellé de règle conservés | **CONFIRMÉ** |
| Jamais conforme automatiquement | Un contrôle ignoré n'a pas de résultat conforme | **CONFIRMÉ** |
| Commentaires proposés | Modèles par résultat, rendus avec libellé et référence équipement | **CONFIRMÉ** |
| Commentaire modifiable | Formulaire client éditable avant enregistrement | **CONFIRMÉ** |
| Aucune observation inventée | Les modèles décrivent le contrôle, pas un défaut non constaté | **CONFIRMÉ** |
| Anomalie préremplie | Lien avec intervention, équipement, réponse, titre, description, gravité et priorité | **CONFIRMÉ** |
| Confirmation par le technicien | Le formulaire d'anomalie reste soumis à validation humaine | **CONFIRMÉ** |
| Anti-doublon anomalie | Index unique `anomalies_checklist_response_unique` + redirection vers l'anomalie existante | **CONFIRMÉ** |
| Lien anomalie ↔ contrôle | `checklist_response_id` et affichage du contrôle d'origine | **CONFIRMÉ** |
| Pièces jointes de contrôle | Photos et documents privés, formats contrôlés, SHA-256, audit | **CONFIRMÉ** |
| Pièces jointes de mesure | Justificatif rattaché à la mesure | **CONFIRMÉ** |
| Pièces jointes d'anomalie | Upload et téléchargement authentifié | **CONFIRMÉ** |
| Pièces jointes d'action corrective | Upload et téléchargement authentifié | **CONFIRMÉ** |
| Blocage de clôture | Contrôles obligatoires, mesures, signatures, points d'arrêt, anomalies critiques (photo optionnelle) | **CONFIRMÉ** |
| UX mobile | Vue 390 px testée, boutons de résultat, progression, photos caméra, liste des contrôles restants | **CONFIRMÉ** |
| Tests demandés | Unitaires, intégration et E2E exécutés | **CONFIRMÉ** |

## 2. Détail technique

### Base de données

- `checklist_applicability` : statut d'applicabilité d'un contrôle.
- `procedure_steps.condition_rule`, `condition_label`, `comment_templates`.
- `checklist_items.condition_rule`, `condition_label`, `applicability_status`, `skip_reason`, `comment_templates`.
- `anomaly_severity_rules` : matrice de gravité indicative par famille.
- `anomaly_attachments`, `corrective_action_attachments`.
- Index unique sur `anomalies.checklist_response_id`.
- `procedure_requests` : demande tracée d'une fiche manquante.
- Migrations : `drizzle/0006_intelligent_checklists.sql`, `drizzle/0007_left_goliath.sql`.

### Services et actions

- `src/lib/checklist-rules.ts` : modèle de règles, évaluation, modèles de commentaires.
- `src/server/services/procedures.ts` : génération par équipement, couverture, demandes de fiche.
- `src/server/services/execution.ts` : espace d'exécution, recalcul conditionnel, blocages de clôture.
- `src/server/actions/execution.ts` : génération automatique, réponses, mesures, photos, signatures, demandes de fiche.
- `src/server/actions/quality.ts` : anomalies préremplies, anti-doublon, pièces jointes, matrice de gravité.
- `src/server/services/quality.ts` : suggestion de gravité et liens contrôle/anomalie.
- `src/components/checklist-response-form.tsx` : formulaire client avec commentaire proposé.

### Interface

- Espace d'exécution : un bloc par équipement, progression, contrôles conditionnels, mesures, photos, signatures.
- Fiche intervention : équipements sans fiche, demande tracée, génération des checklists manquantes.
- Anomalie : préremplissage depuis le contrôle, contrôle d'origine cliquable, pièces jointes.
- Actions correctives : pièces jointes et vérification.
- Paramétrage : matrice de gravité accessible aux rôles habilités.

## 3. Preuves d'exécution

Campagne finale `npm run verify` du 4 décembre 2026 :

| Étape | Résultat |
|---|---|
| `npm run typecheck` | Aucune erreur |
| `npm run lint` | Aucune erreur, aucun avertissement |
| `npm run test:unit` | 5 fichiers, 29 tests réussis |
| `npm run test:integration` | 4 fichiers, 29 tests réussis |
| `npm run build` | Compilation réussie, 38 routes |
| `npm run test:e2e` | 16 tests réussis |
| `npm run verify` | Chaîne complète réussie |

Tests directement liés au lot :

- génération mono-équipement, même famille, familles mixtes ;
- absence de procédure et demande de fiche ;
- idempotence ;
- règles conditionnelles et contrôles ignorés ;
- commentaires proposés ;
- anomalie préremplie et anti-doublon ;
- upload photo et document ;
- blocage pour contrôle, mesure, photo et signature manquants ;
- mobile 390 px sans débordement horizontal.

## 4. Limites et points non vérifiés

| Sujet | Statut |
|---|---|
| Signature électronique complète, certificats et validation finale | **NON VÉRIFIÉ** — hors lot 4.5, prévu lot 5 |
| Rapports PDF et archivage | **NON VÉRIFIÉ** — hors périmètre |
| PWA, hors ligne et synchronisation | **NON VÉRIFIÉ** — hors périmètre |
| Notifications automatiques des demandes de fiche | **NON VÉRIFIÉ** — la demande est tracée mais sans notification |
| Seuils de mesure configurables depuis l'interface | **EN COURS** — moteur existant, configuration à compléter |
| Validation métier des seuils et règles de sécurité réelles | **NON VÉRIFIÉ** — aucune valeur réglementaire inventée |

## 5. Décision

Le lot 4.5 est implémenté, vérifié et prêt à être commité sur la branche de travail.  
Le lot 5 **n'a pas été démarré**. Aucun push, merge ou déploiement n'a été effectué.
