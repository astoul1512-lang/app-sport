# Mise en production

Ordre immuable : **le SQL d'abord, la fusion ensuite.**

1. La PR est verte (CI + revue Claude traitée).
2. Si la PR contient une migration : Adrien lance `npx supabase db push` (Claude Code le propose, Adrien confirme), puis vérifie le Security Advisor.
3. Adrien fusionne la PR sur GitHub.
4. Le déploiement part automatiquement depuis `main` (workflow ajouté au lot 0) :
   - dépôt **public** : GitHub Pages (gratuit, comme Mes Séries) ;
   - dépôt **privé** : Cloudflare Pages ou Vercel (gratuits avec dépôt privé ; GitHub Pages ne l'est pas).
5. Vérifier que la nouvelle version est servie : le numéro de version affiché dans Profil > À propos doit correspondre au commit.
6. Sur le téléphone : l'app propose « Nouvelle version disponible » (service worker), un tap recharge.

## Revenir en arrière

Sur GitHub, « Revert » sur la PR fusionnée : le déploiement repart avec la version précédente. Une migration ne se défait pas : écrire une migration corrective.
