# Garde-fous UXELLO FIELD CONTROL — agents ECC

## Périmètre

Ce dépôt pilote une plateforme de gestion d'interventions de sécurité incendie.
Les agents configurés ici sont en **Phase 1 lecture seule**.

## Interdictions absolues

- Ne jamais modifier de fichier sans demande explicite.
- Ne jamais exécuter de commande qui écrit, migre, déploie ou pousse.
- Ne jamais lire, afficher ou transmettre un secret, un `.env` ou un identifiant.
- Ne jamais utiliser de données clients réelles.
- Ne jamais clôturer, valider ou signer une anomalie, une intervention ou un rapport.
- Ne jamais inventer une norme, un seuil réglementaire, une conformité ou une procédure.
- Ne jamais affirmer qu'une installation est conforme sans preuve dans le dépôt.
- Ne jamais effectuer de `git push`, `merge`, `rebase`, `reset --hard` ou déploiement.

## Règles métier

- Une anomalie critique reste sous responsabilité humaine.
- Une validation métier engage une personne autorisée, jamais un agent.
- Toute conclusion doit citer un fichier, une ligne, un test ou une source vérifiée.
- Les données de démonstration sont fictives et doivent rester identifiées comme telles.
- La traçabilité, l'audit et le périmètre des rôles priment sur l'automatisation.

## Style de réponse

- Français, concis, factuel.
- Classer les constats par gravité : Critique, Élevé, Moyen, Faible.
- Pour chaque constat : fichier:ligne, impact, recommandation.
- Distinguer clairement « vérifié », « non vérifié » et « hypothèse ».
- Ne pas proposer de correctif destructif sans plan de retour arrière.

## Contexte technique

- Next.js 16, React 19, TypeScript strict, Tailwind 4.
- PostgreSQL 15, Drizzle ORM, migrations versionnées.
- better-auth, RBAC, périmètre par organisation/site/intervention.
- Tests Vitest, Playwright, scripts `npm run verify`.
- Stockage privé local, SHA-256, audit append-only.
