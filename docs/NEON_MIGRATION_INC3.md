# Préparation migration Neon — incrément 3

Date : 12 décembre 2026  
Branche : `feat/modes-operatoires-inc3`  
Statut : **migration exécutée et validée sur la branche Neon `preproduction` ; production non modifiée**.

## 0. Résultat de la préproduction

- Branche : `preproduction` (`br-aged-rain-bgz7b92b`), parent `production`.
- Avant migration : **10 migrations**, tables modes opératoires manquantes.
- Après migration : **15 migrations**, tables et triggers **OK**.
- Bucket `uxello-documents` copié sur la branche avec ses objets.
- Seed DEMO exécuté sur la branche.
- E2E complet contre Neon preproduction Postgres + bucket : **25 tests réussis**.
- La branche `production` (`br-ancient-haze-bgljb2wn`) n'a **pas** été migrée.

## 1. État des branches

Sur la branche `preproduction`, la vérification avant migration a signalé **10 migrations** et des tables manquantes ; après migration, elle est verte (15 migrations, tables et triggers OK).

Sur la branche `production`, les migrations `0010` à `0014` ne sont **pas** appliquées. La vérification en lecture seule y signalera encore des tables manquantes :

```powershell
npm run db:check:neon
```

Sortie attendue :

```text
Tables manquantes : technical_domains, procedure_phases, procedure_risks,
procedure_safety_measures, procedure_resources, procedure_reviews
```

## 2. Préconditions

1. Incrément 3 validé localement (`npm run verify` vert).
2. Sauvegarde ou point de restauration Neon disponible.
3. Variables Neon dans `.env.neon.local` (ignoré par Git).
4. Fenêtre de maintenance ou préproduction isolée.
5. Budget respecté : **20 $US/mois maximum**.

## 3. Séquence de migration

À exécuter par une personne autorisée, jamais automatiquement en production :

```powershell
# 1. Vérification avant migration (lecture seule)
npm run db:check:neon

# 2. Application des migrations 0010 à 0014
npm run db:migrate:neon

# 3. Vérification après migration (lecture seule)
npm run db:check:neon

# 4. Tests E2E contre Neon Postgres + Object Storage
npm run test:e2e:neon
```

Après migration, `db:check:neon` doit afficher :

```text
Tables modes opératoires : OK
Triggers d'immuabilité : OK
```

## 4. Données DEMO

`npm run db:seed:neon` charge les données DEMO fictives et réinitialise la base ciblée. Il ne doit être exécuté que si l'environnement est explicitement un environnement de démonstration, jamais sur des données client réelles.

## 5. Retour arrière

- Neon conserve l'historique de branche ; restaurer la branche avant migration depuis la console si nécessaire.
- Les fichiers locaux et le bucket `uxello-documents` ne sont pas supprimés.
- Les migrations sont additives ; aucune table métier existante n'est supprimée.
- En cas d'échec, ne pas exécuter de suppression manuelle : restaurer la branche et analyser le journal.

## 6. Contrôles après migration

- `db:check:neon` : tables et triggers OK.
- `test:e2e:neon` : 25 tests attendus après l'incrément 3.
- Vérifier les triggers d'immuabilité sur une version publiée.
- Vérifier qu'une version suspendue reste immuable dans son contenu.
- Vérifier la génération PDF avec le mode opératoire.
- Vérifier les notifications de revue.

## 7. Décision

**NO GO** tant que la sauvegarde, la fenêtre de migration et la validation de l'incrément 3 ne sont pas confirmées.  
**GO** pour exécuter la séquence ci-dessus après validation humaine.
