# P1 — Sauvegarde, restauration et supervision

Date : 14 décembre 2026  
Branche : `feat/modes-operatoires-inc4`  
Référence : audit global, constats P1 « sauvegarde/restauration non testées » et « supervision/alerting absents ».

## 1. Livré

| Capacité | Fichier / commande | État |
|---|---|---|
| Sauvegarde logique vérifiée | `scripts/backup.ts`, `npm run backup` | CONFIRMÉ local |
| Métadonnées et empreinte SHA-256 | `<dump>.json` | CONFIRMÉ |
| Restauration avec garde-fous | `scripts/restore.ts`, `npm run restore` | CONFIRMÉ local |
| Comparaison table par table | `scripts/backup-db.ts` | CONFIRMÉ, 56 tables |
| Drill automatisé | `scripts/backup-restore-test.ts`, `npm run test:backup` | CONFIRMÉ |
| Sonde applicative enrichie | `src/app/api/health/route.ts` | CONFIRMÉ |
| Sonde externe | `scripts/healthcheck.ts`, `npm run healthcheck` | CONFIRMÉ sur préproduction |
| Runbook | `docs/EXPLOITATION.md` | LIVRÉ |

## 2. Garde-fous de restauration

- `--confirm` obligatoire ;
- `APP_ENV=production` refusé ;
- liste blanche de cibles (`TEST_DATABASE_URL`, `TEST_APP_DATABASE_URL`, `DEMO_DATABASE_URL`, `RESTORE_DATABASE_URL`) ;
- nom de base évoquant la production refusé ;
- cible identique à la source refusée ;
- cible Neon refusée sans `--allow-neon` ;
- SHA-256 comparé avant restauration ;
- métadonnées absentes : restauration refusée.

## 3. Preuves d’exécution

### Drill local

```
Tables comparées : 56
Lignes restaurées : 512
Migrations : 15
Exercice réussi en 7,0 s
```

La base DEV a été sauvegardée puis restaurée dans TEST, avec égalité exacte des comptes de lignes sur les 56 tables (512 lignes après un seed propre ; 565 lignes lors d'un drill précédent avec artefacts E2E).

### Sonde préproduction

```
OK http://localhost:3200/api/health · 1233 ms · base 956 ms · stockage s3 · migrations 15 · uptime 4 s
```

### Limite rencontrée sur Neon

Le dump logique de la préproduction a échoué car le client local est `pg_dump 15.18` et la branche Neon est en PostgreSQL `18.7`. Le script produit désormais un message explicite. Le runbook impose un client PostgreSQL 18 (`PG_BIN`) pour ce dump. Le PITR Neon reste la sauvegarde principale de la préproduction.

## 4. Tests

| Vérification | Résultat |
|---|---|
| `npm run test:unit` | 18 fichiers, **113 tests** |
| `npm run test:integration` | 11 fichiers, **66 tests** |
| `npm run test:e2e` local | **32 tests** |
| E2E Neon préproduction | **32 tests** |
| `npm run test:backup` | **succès**, 56 tables comparées |
| `npm run healthcheck` sur préproduction | **succès** |

## 5. Limites restantes

- Aucun ordonnanceur de sauvegarde installé.
- Aucun stockage offsite ni chiffrement de l’archive.
- Aucun drill PITR Neon exécuté.
- Pas d’alerting natif : la sonde doit être branchée à un outil de supervision.
- RPO/RTO proposés (24 h / 4 h) non validés métier.
- Pas de supervision des files de notifications ni des échecs d’audit en temps réel.
