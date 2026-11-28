---
name: nouveau-lot
description: Déroulé complet pour livrer un lot ou une fonctionnalité d'App Sport, de la branche à la PR. À utiliser dès qu'Adrien dit « on attaque le lot X », « ajoute telle fonctionnalité » ou « corrige tel bug ».
---

# Livrer un lot

1. **Partir de main à jour** : `git switch main && git pull`, puis `git switch -c feat/<nom-court>`.
2. **Relire** la ligne du lot dans `docs/ROADMAP.md` et les sections concernées de `docs/SPEC.md`.
3. **Plan** : liste des fichiers créés/modifiés, tests prévus, migration éventuelle, risques iOS. L'envoyer à Adrien en français simple et attendre son accord.
4. **Tests d'abord** pour tout ce qui va dans `src/domain/` (ils doivent échouer avant le code).
5. **Coder par petits commits** (Conventional Commits en français : `feat: chrono de séance`), `pnpm check` vert à chaque commit.
6. **Tester comme un utilisateur** : `pnpm test:e2e` (viewport 390×844), puis donner à Adrien l'URL de `pnpm dev --host` pour un essai sur son téléphone si le lot touche au son, au GPS ou aux animations.
7. **Revue** : lancer l'agent `code-reviewer`, corriger tout le « Bloquant ».
8. **PR** : `git push -u origin <branche>` puis `gh pr create` avec le modèle `.github/pull_request_template.md` rempli (quoi, pourquoi, comment tester, captures d'écran mobile).
9. **Attendre** la CI verte et la revue automatique Claude sur GitHub, traiter ses commentaires, puis dire à Adrien que la PR est prête à fusionner. Ne jamais fusionner soi-même.

## Pièges fréquents

- Un lot qui touche la base : suivre le skill `migration-supabase` AVANT d'ouvrir la PR.
- Ne pas mélanger deux lots dans une PR : si une idée hors périmètre apparaît, la noter dans une issue GitHub.
