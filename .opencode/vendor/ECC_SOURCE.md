# ECC vendor source — UXELLO FIELD CONTROL

## Source épinglée

- Dépôt : `https://github.com/affaan-m/ECC`
- Commit : `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`
- Date du commit : 2026-11-19
- Version ECC observée : 2.2.3
- Licence : MIT

## Contenu vendorisé

Skills copiées intégralement depuis le commit ci-dessus :

- `coding-standards`
- `security-review`
- `tdd-workflow`
- `e2e-testing`
- `verification-loop`
- `nextjs-turbopack`
- `postgres-patterns`
- `database-migrations`

## Contenu volontairement exclu

- Plugin ECC et hooks runtime.
- Mémoire, instincts et continuous learning.
- MCP.
- Agents ECC génériques non adaptés au métier.
- Scripts d'installation ECC.
- Toute connexion à la production.

## Règles de mise à jour

1. Choisir un commit ECC explicite et vérifier sa provenance.
2. Mettre à jour ce fichier avec le nouveau SHA.
3. Recopier uniquement les skills listées.
4. Relire les diffs des skills avant commit.
5. Exécuter les tests et la vérification de configuration OpenCode.
6. Ne jamais remplacer la configuration par une installation ECC globale.

## Retour arrière

Supprimer `.opencode/` ou revenir au commit précédent de la branche. Aucun état global OpenCode n'est modifié par cette intégration.
