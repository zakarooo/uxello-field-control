---
description: Implémentation UXELLO encadrée, sans migration ni déploiement
agent: uxello-developer
---
Implémente la demande suivante dans le périmètre autorisé : `src/**`, `tests/**`, `docs/**`, `README.md`.

Contraintes : pas de `scripts/**`, pas de migration, pas de dépendance, pas de seed, pas de test E2E, pas de commit, pas de push, pas de déploiement. Utilise uniquement le wrapper externe : `C:\ProgramData\UXELLO\bin\uxello-test.exe check typecheck` et `C:\ProgramData\UXELLO\bin\uxello-test.exe check lint`. Ne lance jamais `npm run`, `node`, `npx`, `tsx`, ni les tests unitaires/intégration/build.

Demande : $ARGUMENTS