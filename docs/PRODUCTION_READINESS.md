# Préparation production — UXELLO FIELD CONTROL

Date : 11 décembre 2026  
Branche : `feat/ecc-pilot`  
Statut : **préparation technique terminée, déploiement non exécuté**.

> Ce document décrit les conditions à remplir avant une mise en production.
> Aucun push, merge, déploiement ou migration réelle n'a été effectué par un agent.

## 1. Ce qui est prêt

| Élément | État | Preuve |
|---|---|---|
| Isolation documentaire | Prêt | `src/server/services/documents.ts`, tests d'intégration |
| Abstraction de stockage `local`/`s3` | Prêt | `src/server/storage/`, tests unitaires S3 mockés |
| Validation stricte de l'environnement | Prêt | `src/lib/env.ts`, `tests/unit/env.test.ts` |
| Refus du stockage local sur Vercel | Prêt | `src/server/storage/index.ts`, test dédié |
| En-têtes de sécurité HTTP | Prêt | `next.config.ts`, `tests/unit/next-config.test.ts` |
| Sonde de santé | Prêt | `GET /api/health` |
| Migration local → objet | Prêt | `scripts/migrate-storage.ts` |
| Rollback documenté | Prêt | section 7 |
| Bucket Neon | **Non créé** | — |
| Migration réelle des fichiers | **Non exécutée** | — |
| Tests de concurrence métier | **Non couverts** | voir section 8 |
| Sauvegarde / restauration testée | **Non couverte** | voir section 8 |

## 2. Prérequis Neon Object Storage

Neon Object Storage est en beta publique, disponible uniquement sur un **nouveau projet** dans la région **`us-east-2`**.

1. Créer un nouveau projet Neon en `us-east-2`.
2. Déclarer le bucket privé dans `neon.ts` (fichier à créer lors de la mise en production) :

```typescript
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  preview: {
    buckets: {
      "uxello-documents": {},
    },
  },
});
```

3. Appliquer et récupérer les variables :

```bash
neon config plan
neon deploy
neon env pull
```

Neon injecte `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3` et `AWS_REGION`.
Le nom du bucket reste à fournir via `S3_BUCKET` ou `NEON_BUCKET`.

## 3. Variables d'environnement de production

| Variable | Obligatoire | Rôle |
|---|---|---|
| `DATABASE_URL` | Oui | PostgreSQL de production |
| `BETTER_AUTH_SECRET` | Oui | Secret ≥ 32 caractères |
| `BETTER_AUTH_URL` | Oui | URL publique HTTPS |
| `STORAGE_DRIVER` | Oui | `s3` en production Vercel |
| `S3_BUCKET` ou `NEON_BUCKET` | Oui | Bucket privé |
| `S3_ACCESS_KEY_ID` ou `AWS_ACCESS_KEY_ID` | Oui | Identifiant S3 |
| `S3_SECRET_ACCESS_KEY` ou `AWS_SECRET_ACCESS_KEY` | Oui | Secret S3 |
| `S3_ENDPOINT` ou `AWS_ENDPOINT_URL_S3` | Recommandé | Endpoint de la branche Neon |
| `S3_REGION` ou `AWS_REGION` | Recommandé | `us-east-2` |
| `S3_FORCE_PATH_STYLE` | Optionnel | Forcé à `true` avec un endpoint personnalisé |
| `VERCEL` | Fourni par Vercel | Bloque le stockage local |

Ne jamais committer de secret. Les clés exposées doivent être révoquées et remplacées.

## 4. Séquence de mise en production

À exécuter par une personne autorisée, jamais par un agent :

1. Créer le bucket Neon privé.
2. Renseigner les variables dans l'environnement local, sans les coller dans un chat.
3. Vérifier les fichiers locaux :

```powershell
npm run storage:verify
```

4. Copier sans supprimer les originaux :

```powershell
npm run storage:migrate
```

5. Vérifier le bucket :

```powershell
npm run storage:check
```

6. Renseigner les mêmes variables dans Vercel (`STORAGE_DRIVER=s3`).
7. Déployer une préproduction.
8. Exécuter les tests de fumée de la section 6.
9. Conserver les fichiers locaux jusqu'à validation complète.

## 5. Migration et garanties

`scripts/migrate-storage.ts` :

- inventorie `attachments` et `report_versions` ;
- vérifie taille et SHA-256 locaux ;
- copie avec la **même clé de stockage** ;
- vérifie taille et empreinte distantes ;
- ne supprime jamais les fichiers locaux.

Modes :

| Commande | Mode | Écriture |
|---|---|---|
| `npm run storage:verify` | dry-run local | Aucune |
| `npm run storage:check` | vérification distante | Aucune |
| `npm run storage:migrate` | copie vers le bucket | Oui, jamais de suppression |

## 6. Tests de fumée après déploiement

- `GET /api/health` retourne `200` avec `database: ok` et `storage: s3`.
- Connexion administrateur et technicien.
- Téléversement d'un document, téléchargement authentifié, empreinte SHA-256.
- Génération et téléchargement d'un rapport PDF.
- Création, résolution et validation QSE d'une anomalie critique.
- Refus d'accès à un document hors périmètre.
- Vérification des en-têtes de sécurité sur une réponse HTML et sur un téléchargement.

## 7. Retour arrière

| Situation | Action | Effet |
|---|---|---|
| Incident applicatif | Redéployer la version précédente | Le bucket et les objets restent intacts |
| Incident de stockage | Conserver `s3`, corriger l'endpoint ou les droits | Pas de perte de fichiers |
| Auto-hébergement | Repasser `STORAGE_DRIVER=local` | Possible car le disque est persistant |
| Vercel | `local` est **refusé** | Le disque Vercel n'est pas persistant |

Les fichiers locaux ne sont jamais supprimés par la migration. Aucune opération de migration n'est irréversible.

## 8. Blocages avant GO production

- Bucket Neon non créé et non testé.
- Migration réelle non exécutée.
- Tests de concurrence des actions anomalies non écrits.
- Sauvegarde et restauration de la base non testées.
- Signature simple, non qualifiée au sens eIDAS.
- Aucun antivirus sur les fichiers téléversés.
- Absence de MFA/SSO.
- Budget plafonné à **20 $US/mois** ; tout dépassement exige une nouvelle autorisation.

## 9. Décision

**GO** pour la préparation production et les tests locaux.  
**NO GO** pour le déploiement public tant que le bucket, la migration réelle, les tests de fumée et la sauvegarde ne sont pas validés.
