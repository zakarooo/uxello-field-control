# P1 — Administration des utilisateurs et des rôles

Date : 12 décembre 2026  
Branche : `feat/modes-operatoires-inc4`  
Référence : audit global, constat P1 « administration utilisateurs/rôles absente ».

## 1. Périmètre livré

Administration locale des comptes, sans dépendance à un fournisseur d'identité :

- création d'un compte rattaché à l'organisation active ;
- attribution d'un ou plusieurs rôles du référentiel ;
- rattachement facultatif à une entité ;
- périmètre explicite de sites autorisés ;
- modification du nom, de la fonction, du statut, des rôles et des sites ;
- suspension immédiate : adhésion inactive et sessions supprimées ;
- réinitialisation du mot de passe avec invalidation des sessions.

## 2. Fichiers

| Élément | Fichier |
|---|---|
| Validation | `src/lib/validation.ts` (`userCreateFormSchema`, `userUpdateFormSchema`, `userPasswordResetFormSchema`) |
| Service métier | `src/server/services/user-admin.ts` |
| Actions serveur | `src/server/actions/admin-users.ts` |
| Formulaire partagé | `src/components/admin/user-account-form.tsx` |
| Création | `src/app/(app)/admin/users/new/page.tsx` |
| Modification | `src/app/(app)/admin/users/[id]/page.tsx` |
| Liste et lien d'édition | `src/app/(app)/admin/page.tsx` |
| Tests unitaires | `tests/unit/user-admin-validation.test.ts` |
| Tests d'intégration | `tests/integration/user-admin.test.ts` |
| Tests E2E | `tests/e2e/admin-users.spec.ts` |

## 3. Règles de sécurité appliquées

- Toutes les pages et actions exigent `admin:manage`.
- Le service revérifie la permission, même appelé hors action.
- Un e-mail est unique, comparé en minuscules.
- Au moins un rôle est requis ; un rôle inconnu est refusé.
- Seul un administrateur peut attribuer le rôle `admin`.
- Un administrateur ne peut ni désactiver son propre compte ni retirer son propre rôle administrateur.
- Le dernier administrateur actif de l'organisation ne peut pas être retiré ou suspendu.
- Un utilisateur hors de l'organisation de l'acteur est refusé.
- Les sites attribués sont vérifiés dans l'organisation.
- Le mot de passe est haché par `hashPassword` de better-auth ; il n'est jamais journalisé ni renvoyé.
- La création, la modification et la réinitialisation écrivent l'audit **dans la même transaction** que la mutation (`writeAuditTx`).

## 4. Effet sur la liste d'administration

`getAdminOverview` ne filtre plus les adhésions inactives : un compte suspendu reste visible et peut être réactivé. Le statut est affiché en français (« Actif », « Suspendu »).

## 5. Tests

| Vérification | Résultat |
|---|---|
| `npm run typecheck` | Aucune erreur |
| `npm run lint` | Aucune erreur |
| `npm run test:unit` | 16 fichiers, **96 tests** |
| `npm run test:integration` | 11 fichiers, **66 tests** |
| `npm run build` | Compilation réussie, 41 routes |
| `npm run test:e2e` local | **32 tests** |
| E2E Neon préproduction | **32 tests** |

## 6. Limites restantes

- Pas d'envoi d'e-mail d'invitation : le mot de passe temporaire doit être transmis par un canal sécurisé.
- Pas de changement de mot de passe en libre-service pour l'utilisateur.
- Pas de MFA, SSO, SAML/OIDC ni SCIM.
- Pas de suppression de compte : suspension uniquement, pour préserver la traçabilité.
- Pas de rôles personnalisés créés depuis l'interface ; le référentiel reste système.
- Pas de journal dédié aux changements de rôles au-delà de l'audit append-only.
- La protection du dernier administrateur ne couvre que l'organisation active.
