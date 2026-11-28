# App Sport : démarrage

Guide pas à pas pour Adrien (Mac). Compter environ 30 minutes la première fois.

## 1. Créer le dépôt sur GitHub

Sur https://github.com/new, connecté en **astoul1512-lang** :

- Nom : `app-sport`
- Visibilité : **Public** si tu veux héberger gratuitement sur GitHub Pages (comme Mes Séries), **Private** sinon (on hébergera alors sur Cloudflare Pages ou Vercel)
- Ne coche **rien** dans « Initialize this repository » (pas de README, pas de .gitignore, pas de licence) : le kit les fournit
- Clique sur « Create repository »

## 2. Installer les outils (une seule fois)

Dans le Terminal, avec Homebrew :

```bash
# Node 22 et pnpm
brew install node@22 gh
corepack enable
# Claude Code
npm install -g @anthropic-ai/claude-code
# Connexion GitHub
gh auth login --hostname github.com --git-protocol https --web --scopes workflow
```

Si `brew` n'existe pas, inutile de l'installer : ce chemin ne demande aucun droit administrateur. C'est celui qui a été suivi sur le Mac d'Adrien.

```bash
# 1. nvm, s'il n'est pas déjà là (sinon, passer directement à l'étape 2)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash

# 2. charger nvm à chaque ouverture du Terminal, et figer Node 22
cat >> ~/.zshrc <<'EOF'
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
command -v nvm >/dev/null && nvm use default --silent
EOF
source ~/.zshrc
nvm install 22 && nvm alias default 22

# 3. pnpm et Claude Code
npm install -g pnpm @anthropic-ai/claude-code

# 4. gh, téléchargé dans ~/.local/bin (pas de sudo)
#    remplacer macOS_amd64 par macOS_arm64 sur un Mac Apple Silicon
GH_VERSION=$(curl -s https://api.github.com/repos/cli/cli/releases/latest | sed -nE 's/.*"tag_name": *"v?([^"]+)".*/\1/p')
curl -sL -o /tmp/gh.zip "https://github.com/cli/cli/releases/download/v${GH_VERSION}/gh_${GH_VERSION}_macOS_amd64.zip"
unzip -q -o /tmp/gh.zip -d /tmp
mkdir -p ~/.local/bin && cp /tmp/gh_*/bin/gh ~/.local/bin/gh && chmod +x ~/.local/bin/gh
grep -q '.local/bin' ~/.zshrc || echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc

# 5. connexion GitHub
gh auth login --hostname github.com --git-protocol https --web --scopes workflow
```

Trois pièges rencontrés :

- `nvm` doit être **chargé dans `~/.zshrc`** (étape 2), sinon chaque nouvelle fenêtre de Terminal repart sur une autre version de Node que celle de la CI, et `nvm: command not found` à la première commande.
- `~/.local/bin` doit être **dans le `PATH`**, sinon `gh: command not found` juste après l'installation.
- Le `--scopes workflow` est indispensable : sans lui, GitHub refuse l'envoi des fichiers `.github/workflows/`.

Le fichier `.nvmrc` à la racine fige Node 22 pour ce projet : un `nvm use` dans le dossier suffit à s'aligner sur la CI, utile si la version par défaut de nvm a été changée depuis. C'est aussi ce fichier que lit la CI, via `node-version-file`, pour qu'il n'y ait qu'une seule version de référence.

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

Sur GitHub : Settings > Rules > Rulesets > New branch ruleset, ciblant la branche par défaut :

- Require a pull request before merging — avec **0 approbation** requise (sinon, seul contributeur, tu ne peux plus fusionner tes propres PR)
- Block force pushes
- Restrict deletions

Ainsi, rien n'arrive en prod sans PR verte, même si Claude Code se trompe.

Le status check `check` ne peut être rendu obligatoire **qu'après le lot 0** : tant qu'il n'y a pas de `package.json`, le job CI ne tourne pas et un check obligatoire qui ne remonte jamais bloquerait toutes les fusions.

## 5. Brancher la revue automatique

Dans le dossier du projet :

```bash
claude
```

Puis dans Claude Code : `/install-github-app`. Installe l'app sur le dépôt depuis le navigateur, puis :

- « Set up GitHub Actions workflows » → **Not now** : ils sont déjà dans le kit.
- « Save your API key as the secret `ANTHROPIC_API_KEY` » → **No, cancel** : c'est la voie facturée à l'usage, et ce n'est pas le nom de secret attendu par les workflows.

L'assistant ne crée donc pas le secret. On le fait à la main, avec l'abonnement :

```bash
claude setup-token
# copier le jeton affiché (il tient sur deux lignes à l'écran), puis :
pbpaste | tr -d ' \n' | gh secret set CLAUDE_CODE_OAUTH_TOKEN --repo astoul1512-lang/app-sport
```

Le `tr -d ' \n'` recolle les deux lignes : collé tel quel, le jeton serait invalide. Ne jamais coller ce jeton dans une conversation ; en cas de fuite, le révoquer sur https://claude.ai/settings/claude-code et en regénérer un.

Optionnel, pour que Claude Code lise la base : `claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=tgmsumtwkyjotzqsxgjn&read_only=true"`.

## 6. Lancer le premier lot

Copie le fichier `.env.example` en `.env`, puis dans Claude Code :

> Lis CLAUDE.md et les fichiers de docs/. On attaque le lot 0 de la ROADMAP avec le skill nouveau-lot. Guide-moi pas à pas, je ne connais pas le terminal.

Ensuite, un lot à la fois : « On attaque le lot 1 ».

## Comment le contrôle qualité fonctionne

| Moment                         | Qui vérifie             | Ce qui est vérifié                                |
| ------------------------------ | ----------------------- | ------------------------------------------------- |
| À chaque fichier écrit         | Hook Prettier           | Mise en forme                                     |
| Avant que Claude rende la main | Hook `pnpm check`       | Lint, types, tests unitaires                      |
| Avant la PR                    | Agent `code-reviewer`   | Sécurité, conformité à la spec, tests, mobile     |
| À chaque PR                    | CI GitHub               | Lint, types, tests, build, tests mobiles, secrets |
| À chaque PR                    | Revue Claude sur GitHub | Commentaires ligne par ligne                      |
| Avant la fusion                | Toi                     | Essai sur téléphone, migration appliquée          |
