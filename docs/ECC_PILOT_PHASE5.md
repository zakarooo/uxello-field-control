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
| `npm run test:unit` | 7 fichiers, 39 tests réussis |
| `npm run test:integration` | 6 fichiers, 37 tests réussis |
| `npm run test:e2e` | 19 tests réussis |
| `npm run build` | Compilation réussie, 40 routes |
| `npm run verify` | Chaîne complète réussie |

## Constats encore ouverts

- **Stockage local incompatible Vercel** : non corrigé, relève de la phase déploiement.
- **Génération de rapport** : écriture DB désormais transactionnelle avec audit ; le fichier est stocké avant la transaction et supprimé si la transaction échoue.
- **Audit non atomique sur certaines actions non critiques** : le catch silencieux a été retiré, mais l'audit reste séparé de la mutation.
- **Tests des actions `create/resolve/validate/closeAnomalyAction`** : non ajoutés ; seuls les garde-fous DB et le blocage de clôture sont testés.
- **`role_code` DEMO** : mécanisme appliqué mais règles DEMO non restrictives.
- **Isolation objet par objet des documents/PDF** : non modifiée.

## Décision

- **GO** pour conserver les agents en lecture seule.
- **GO** pour la suite des corrections ciblées.
- **NO GO** pour la production, le déploiement Vercel, l'élargissement des droits d'écriture ou une validation métier automatisée tant que le stockage, les tests d'actions et l'isolation objet par objet ne sont pas traités.
