# App Sport : démarrage

Guide pas à pas pour Adrien (Mac). Compter environ 30 minutes la première fois.

## 1. Créer le dépôt sur GitHub

Sur https://github.com/new, connecté en **astoul1512-lang** :

- Nom : `app-sport`
- Visibilité : **Public** si tu veux héberger gratuitement sur GitHub Pages (comme Mes Séries), **Private** sinon (on hébergera alors sur Cloudflare Pages ou Vercel)
- Ne coche **rien** dans « Initialize this repository » (pas de README, pas de .gitignore, pas de licence) : le kit les fournit
- Clique sur « Create repository »

## 2. Installer les outils (une seule fois)

Dans le Terminal :

```bash
# Node 22 et pnpm
brew install node@22 gh
corepack enable
# Claude Code
npm install -g @anthropic-ai/claude-code
# Connexion GitHub
gh auth login
```

Si `brew` n'existe pas : installe d'abord Homebrew depuis https://brew.sh.

## 3. Mettre le kit dans le dépôt

```bash
cd ~/Desktop
mkdir app-sport && cd app-sport
# dézippe ici le contenu du ZIP app-sport-kit (dossiers .claude, .github, docs, supabase…)
git init -b main
git add .
git commit -m "chore: kit de démarrage"
git remote add origin https://github.com/astoul1512-lang/app-sport.git
git push -u origin main
```

## 4. Protéger la branche main

Sur GitHub : Settings > Branches > Add branch ruleset (ou « Add rule ») pour `main` :

- Require a pull request before merging
- Require status checks to pass : `check` (disponible après la première PR)
- Block force pushes

Ainsi, rien n'arrive en prod sans PR verte, même si Claude Code se trompe.

## 5. Brancher la revue automatique

Dans le dossier du projet :

```bash
claude
```

Puis dans Claude Code : `/install-github-app`, choisis l'abonnement Claude (pas de clé API) et refuse la création des workflows : ils sont déjà dans le kit. Le secret `CLAUDE_CODE_OAUTH_TOKEN` est ajouté au dépôt.

Optionnel, pour que Claude Code lise la base : `claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=tgmsumtwkyjotzqsxgjn&read_only=true"`.

## 6. Lancer le premier lot

Copie le fichier `.env.example` en `.env`, puis dans Claude Code :

> Lis CLAUDE.md et les fichiers de docs/. On attaque le lot 0 de la ROADMAP avec le skill nouveau-lot. Guide-moi pas à pas, je ne connais pas le terminal.

Ensuite, un lot à la fois : « On attaque le lot 1 ».

## Comment le contrôle qualité fonctionne

| Moment | Qui vérifie | Ce qui est vérifié |
| --- | --- | --- |
| À chaque fichier écrit | Hook Prettier | Mise en forme |
| Avant que Claude rende la main | Hook `pnpm check` | Lint, types, tests unitaires |
| Avant la PR | Agent `code-reviewer` | Sécurité, conformité à la spec, tests, mobile |
| À chaque PR | CI GitHub | Lint, types, tests, build, tests mobiles, secrets |
| À chaque PR | Revue Claude sur GitHub | Commentaires ligne par ligne |
| Avant la fusion | Toi | Essai sur téléphone, migration appliquée |
