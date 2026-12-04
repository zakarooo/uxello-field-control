# Lot 5 — Validation, signatures, rapports PDF et statistiques

Branche : `feat/uxello-field-control`  
Date : **4 décembre 2026**  
Périmètre : validation multi-niveaux, signature simple probante, clôture, rapport PDF archivé, indicateurs de conformité.

## 1. Bilan fonctionnel

| Exigence | Implémentation | Statut |
|---|---|---|
| Règles de validation explicites | Table `validation_rules`, ordre, niveau critique uniquement, activation/désactivation | **CONFIRMÉ** |
| Validation multi-niveaux | Cycle de validation, niveaux ordonnés, approbation séquentielle | **CONFIRMÉ** |
| Deux niveaux pour les interventions critiques | Règle « vérification qualité finale » limitée aux priorités critiques | **CONFIRMÉ** |
| Décision approuvée / rejetée | Action serveur avec contrôle de permission, périmètre et statut | **CONFIRMÉ** |
| Rejet motivé | Commentaire obligatoire, retour en `in_progress` | **CONFIRMÉ** |
| Signature simple | Nom, rôle, horodatage, décision, empreinte SHA-256, IP et user-agent | **CONFIRMÉ** |
| Signature non qualifiée | Libellé explicite, aucune revendication de valeur légale | **CONFIRMÉ** |
| Clôture après validation | Statut `validated` requis, tous les niveaux approuvés, aucune anomalie critique ouverte | **CONFIRMÉ** |
| Rapport PDF réel | Génération serveur `pdf-lib`, contenu complet de l'intervention | **CONFIRMÉ** |
| Archivage versionné | `reports` + `report_versions`, version courante, empreinte SHA-256 | **CONFIRMÉ** |
| Immuabilité d'une version archivée | Trigger PostgreSQL testé | **CONFIRMÉ** |
| Téléchargement authentifié | Route `/api/reports/[versionId]`, permission et périmètre site, audit `download` | **CONFIRMÉ** |
| Indicateurs de conformité | Taux de conformité des contrôles évalués, non testés, non applicables | **CONFIRMÉ** |
| Distinction avancement / conformité | Textes et calculs séparés sur `/stats` | **CONFIRMÉ** |
| Tests unitaires, intégration, E2E | Exécutés et réussis | **CONFIRMÉ** |

## 2. Détail technique

### Base de données — migration `0008_little_ogun.sql`

- `validation_rules` : niveau, libellé, position, rôle optionnel, critique uniquement, activation.
- `validations` : libellé, position, `validation_cycle`, contrainte d'unicité par intervention / niveau / cycle.
- `signatures` : unicité par validation.
- `reports` : unicité par organisation et intervention.
- Trigger `report_versions_immutability` : toute modification ou suppression d'une version archivée est refusée.
- Nettoyage DEMO compatible avec le trigger d'archivage.

### Services et actions

- `src/lib/validation-workflow.ts` : règles applicables, progression, ordre, résumé des résultats, taux de conformité.
- `src/server/services/validation.ts` : règles, état de validation, cycles, progression.
- `src/server/services/reports.ts` : snapshot complet, génération PDF, liste, téléchargement.
- `src/lib/report-pdf.ts` : mise en page A4, sections intervention, contrôles, mesures, anomalies, actions, validations et signatures.
- `src/server/actions/validation.ts` : approbation, rejet, signature, clôture, désactivation de règle.
- `src/server/actions/reports.ts` : génération et versionnement.
- `src/app/api/reports/[versionId]/route.ts` : téléchargement privé audité.
- `src/app/(app)/validations/page.tsx` : matrice active.
- `src/app/(app)/reports/page.tsx` : liste des rapports et versions.
- `src/app/(app)/stats/page.tsx` : indicateurs de conformité.
- `src/app/(app)/work-orders/[id]/page.tsx` : panneau validation, signature, clôture, génération PDF.

### Règles DEMO fictives

1. **Validation responsable d'affaires** — obligatoire pour toutes les interventions.
2. **Vérification qualité finale** — obligatoire uniquement pour les interventions critiques.

Ces règles sont explicitement fictives et administrables dans le prototype. Aucun seuil réglementaire réel n'est fourni.

## 3. Preuves d'exécution

Campagne finale `npm run verify` du 4 décembre 2026 :

| Étape | Résultat |
|---|---|
| `npm run typecheck` | Aucune erreur |
| `npm run lint` | Aucune erreur, aucun avertissement |
| `npm run test:unit` | 6 fichiers, 34 tests réussis |
| `npm run test:integration` | 5 fichiers, 33 tests réussis |
| `npm run build` | Compilation réussie, 40 routes |
| `npm run test:e2e` | 19 tests réussis |
| `npm run verify` | Chaîne complète réussie |

Vérifications ciblées :

- PDF réel avec en-tête `%PDF-`, taille non nulle, SHA-256 identique au fichier stocké.
- Version de rapport archivée non modifiable (trigger PostgreSQL).
- Rejet motivé avec retour en `in_progress`.
- Approbation, signature, clôture et téléchargement authentifié.
- Mobile 390 px sans débordement horizontal.
- Aucun rapport fabriqué ou factice présenté comme définitif.

## 4. Limites

| Sujet | Statut |
|---|---|
| Signature électronique qualifiée / eIDAS | **NON VÉRIFIÉ** — hors périmètre prototype |
| Archivage probant certifié | **NON VÉRIFIÉ** — stockage local, hash et immutabilité applicative |
| Notifications des validateurs | **NON VÉRIFIÉ** — non implémentées |
| PWA, hors ligne, synchronisation | **NON VÉRIFIÉ** — lot suivant |
| Réouverture après clôture | **NON VÉRIFIÉ** — non exposée dans l'interface |
| Seuils métier et règles de sécurité réels | **NON VÉRIFIÉ** — aucune valeur réglementaire inventée |

## 5. Décision

Le lot 5 est implémenté, vérifié et prêt à être commité sur la branche de travail.  
Aucun push, merge ou déploiement n'a été effectué.
