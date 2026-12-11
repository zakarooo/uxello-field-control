# Pilote ECC — Phase 5 : remédiation des constats critiques

Date : 11 décembre 2026  
Branche : `feat/ecc-pilot`  
Objectif : corriger les constats critiques de l'évaluation Phase 4, sans ajouter d'agent ni élargir les droits.

## Corrections livrées

### 1. Isolation multi-organisations

- `src/server/auth/actor.ts` sélectionne l'organisation active de façon déterministe.
- Les permissions, rôles, `isAdmin` et sites sont calculés **uniquement** pour l'organisation active.
- Helper testable : `src/lib/actor-scope.ts`.
- Tests : `tests/unit/actor-scope.test.ts`.

### 2. Contrôles non conformes sans anomalie

- `getWorkOrderClosureBlockers` compte désormais les réponses `non_conforme` sans anomalie liée.
- Le message de blocage est explicite.
- Test : `tests/integration/remediation.test.ts`.

### 3. Clôture et points d'arrêt

- `closeWorkOrderAction` revérifie les points d'arrêt bloquants, les contrôles non conformes sans anomalie et les anomalies critiques.
- Les contrôles de complétude déjà validés ne sont pas rejoués.
- `closedAt` est renseigné.

### 4. RBAC des niveaux de validation

- `canDecideValidationLevel` compare désormais `validation_rules.role_code` aux rôles de l'acteur.
- Test unitaire ajouté.
- Les règles DEMO restent sans `role_code` restrictif ; la configuration peut désormais l'appliquer.

### 5. Validation transactionnelle

- Signature, décision, statut d'intervention et audit sont écrits dans une même transaction.
- Une seconde décision est refusée par mise à jour conditionnelle.
- `validatedAt` est renseigné lors du passage à `validated`.
- L'audit n'est plus absorbé silencieusement sur cette décision.

### 6. Anomalies critiques

- Résolution, validation et clôture utilisent une transaction métier + audit.
- `resolutionValidatedAt` est renseigné.
- Le déclarant ne peut pas valider sa propre anomalie.
- Pour une anomalie critique, le responsable ne peut pas la valider.
- Le validateur de la résolution ne peut pas clôturer lui-même l'anomalie critique.

### 7. Immuabilité et preuves

Migration `0009_dusty_gressill.sql` :

- colonne `anomalies.resolution_validated_at` ;
- trigger d'immuabilité des signatures ;
- garde de transition des validations (`pending` → `approved`/`rejected`, puis immuable) ;
- garde d'insertion des versions non archivées sous un rapport archivé ;
- conservation du trigger d'immuabilité des versions archivées.

### 8. Nettoyage DEMO

- Le seed désactive temporairement les triggers de signatures et validations pour permettre la remise à zéro privilégiée.

## Tests

| Vérification | Résultat |
|---|---|
| `npm run test:unit` | 11 fichiers, 65 tests réussis |
| `npm run test:integration` | 7 fichiers, 42 tests réussis |
| `npm run test:e2e` | 22 tests réussis |
| `npm run build` | Compilation réussie, 41 routes |
| `npm run verify` | Chaîne complète réussie |

## Constats encore ouverts

- **Stockage local incompatible Vercel** : non corrigé, relève de la phase déploiement.
- **Génération de rapport** : écriture DB désormais transactionnelle avec audit ; le fichier est stocké avant la transaction et supprimé si la transaction échoue.
- **Audit non atomique sur certaines actions non critiques** : le catch silencieux a été retiré, mais l'audit reste séparé de la mutation.
- **Tests des actions `create/resolve/validate/closeAnomalyAction`** : non ajoutés ; seuls les garde-fous DB et le blocage de clôture sont testés.
- **`role_code` DEMO** : mécanisme appliqué mais règles DEMO non restrictives.
- **Isolation objet par objet des documents/PDF** : non modifiée.

## Volet P0 — isolation documentaire, stockage et actions anomalies

Voir le rapport détaillé `docs/P0_ECC_REPORT.md`.

- Autorisation documentaire centralisée dans `src/server/services/documents.ts`.
- Permissions métier et périmètre intervention vérifiés pour chaque type de document.
- Rapports PDF filtrés par périmètre intervention.
- Abstraction de stockage `local`/`s3` avec driver S3-compatible activé et testé.
- Fournisseur retenu : **Neon Object Storage**, budget maximal **20 $US/mois**.
- Bucket privé `uxello-documents` créé sur le projet `uxello-field-control`, branche `br-ancient-haze-bgljb2wn`, région `aws-eu-central-1`.
- Migration réelle : **4 objets copiés, 0 échec**, originaux conservés.
- Vérification distante `storage:check` : **4/4** ; aller-retour réel upload/lecture/suppression : **OK**.
- Suite E2E complète avec `STORAGE_DRIVER=s3` : **22 tests réussis**.
- Base Neon PostgreSQL 18.7 migrée : **50 tables**, **8 triggers**, seed DEMO chargé.
- Scripts `db:migrate:neon`, `db:seed:neon`, `test:e2e:neon` ; E2E Neon **22/22**.
- Validation stricte de l'environnement, refus du stockage local sur Vercel.
- En-têtes de sécurité HTTP et sonde `GET /api/health`.
- Runbook de production : `docs/PRODUCTION_READINESS.md`.
- Test E2E du cycle de vie complet d'une anomalie critique avec validation QSE humaine.
- Tests négatifs d'isolation entre organisations, sites et interventions.

## Décision

- **GO** pour conserver les agents en lecture seule.
- **GO** pour le code P0, les tests locaux, le stockage objet Neon, la base PostgreSQL Neon et la migration réelle.
- **NO GO** pour le déploiement public tant que les variables Vercel, les tests de fumée, la sauvegarde/restauration et les tests de concurrence ne sont pas traités.
