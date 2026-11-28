# App Sport

PWA de sport personnelle (puis multi-utilisateurs) : séances maison sans matériel guidées (chrono, voix, silhouettes animées), course à pied avec GPS, carte du corps, programme adapté au profil.

- Spécifications fonctionnelles et bases scientifiques : `docs/SPEC.md` (source de vérité, à lire avant toute fonctionnalité).
- Architecture, modèle de données, choix techniques : `docs/ARCHITECTURE.md`.
- Plan de livraison par lots : `docs/ROADMAP.md`.
- Maquette de référence (5 écrans) : lien dans `docs/SPEC.md`.

## Stack

Vite + React + TypeScript (strict) · vite-plugin-pwa (Workbox) · Dexie (IndexedDB, offline-first) · Supabase (Auth + Postgres + RLS) · Vitest + Testing Library · Playwright · ESLint + Prettier · pnpm.

## Commandes

- `pnpm dev` : serveur local
- `pnpm check` : lint + typecheck + tests unitaires (doit passer avant tout commit)
- `pnpm test:e2e` : tests Playwright (mobile 390×844)
- `pnpm build` : build de prod
- `pnpm db:types` : régénère `src/lib/database.types.ts` depuis Supabase

## Règles de travail (non négociables)

1. **Un lot = une branche = une PR.** Jamais de commit direct sur `main`. Nom de branche : `feat/…`, `fix/…`, `chore/…`. Commits au format Conventional Commits, en français.
2. **Plan d'abord.** Pour toute tâche de plus de ~30 lignes, écrire le plan (fichiers touchés, tests prévus) et le faire valider par Adrien avant de coder.
3. **Tests d'abord pour la logique métier** (`src/domain/**` : moteur de programme, progression, calculs RFM/WHtR, charge hebdo). Couverture visée ≥ 90 % sur `src/domain`.
4. **`pnpm check` vert avant chaque commit.** Ne jamais désactiver une règle ESLint, un test ou un type (`any`, `@ts-ignore`, `.skip`) pour faire passer.
5. **Base de données : uniquement par migrations** dans `supabase/migrations/`. Chaque table a RLS activé avec des politiques. Le SQL part en prod avant la fusion du code qui l'utilise.
6. **Aucun secret dans le dépôt.** Seules la clé publishable et l'URL Supabase vont côté client (`.env`, jamais commité). Jamais de clé `service_role` dans le front.
7. **Avant d'ouvrir la PR :** lancer l'agent `code-reviewer` sur le diff et corriger ce qu'il remonte de « bloquant ».
8. Explique à Adrien ce que tu fais en français simple, sans jargon : il ne code pas et veut être guidé pas à pas dans le terminal.

## Conventions de code

- `src/domain/` : logique pure, sans React ni I/O, entièrement testée. `src/features/<module>/` : écrans et composants. `src/lib/` : clients (Supabase, Dexie, audio, GPS, wake lock).
- Composants fonctionnels, hooks, pas de classes. Pas de dépendance ajoutée sans le justifier dans la PR.
- Textes de l'interface en français, centralisés dans `src/i18n/fr.ts`.
- Accessibilité : vrais `<button>`, cibles ≥ 44 px, contraste AA, `aria-label` sur les boutons-icônes.
- Pas d'emoji dans l'UI, icônes SVG en trait.

## Pièges connus (iOS / PWA)

- Son et synthèse vocale : ne démarrent qu'après un geste utilisateur. Créer l'`AudioContext` et faire un premier `speechSynthesis.speak('')` dans le handler du bouton « Démarrer ».
- GPS : `watchPosition` s'arrête si l'écran se verrouille. Demander le Wake Lock pendant une course et le redemander sur `visibilitychange`.
- Pas d'API Vibration sur iPhone : le son reste le signal principal.
- Le chrono ne doit pas dériver : calculer le temps restant à partir de `performance.now()`, jamais en décrémentant un compteur toutes les secondes.
