# Architecture

## Vue d'ensemble

- **Front** : PWA Vite + React + TypeScript, installable, fonctionne hors connexion.
- **Données locales d'abord** : tout est écrit dans IndexedDB (Dexie) puis synchronisé vers Supabase quand l'utilisateur est connecté et en ligne. Une séance ou une course ne doit jamais être perdue faute de réseau.
- **Supabase** (projet « App Sport », ref `tgmsumtwkyjotzqsxgjn`, région eu-west-3) : Auth (lien magique par email), Postgres avec RLS, migrations versionnées dans `supabase/migrations/`.
- **Hébergement** : voir `docs/DEPLOY.md` (GitHub Pages si dépôt public, sinon Cloudflare Pages ou Vercel).

## Arborescence cible

```
src/
  domain/        logique pure testée : programme, progression, charge, indicateurs
  features/      onboarding, home, workout, run, progress, library, activities
  components/    UI partagée (BodyMap, Ring, ExerciseAnimation, Button…)
  lib/           supabase.ts, db.ts (Dexie), sync.ts, audio.ts, speech.ts, gps.ts, wakelock.ts
  data/          exercises.ts (catalogue + échelles de progression)
  i18n/fr.ts
supabase/migrations/
e2e/
```

## Modèle de données (Postgres)

Voir `supabase/migrations/0001_init.sql`. Toutes les tables utilisateur portent `user_id uuid references auth.users` et une politique RLS « chacun ne voit et ne modifie que ses lignes ». Le catalogue `exercises` est en lecture seule pour tous les utilisateurs connectés.

| Table          | Rôle                                                                  |
| -------------- | --------------------------------------------------------------------- |
| `profiles`     | profil, objectif, silhouettes, zones prioritaires, disponibilités     |
| `measurements` | poids, tour de taille et mensurations datés                           |
| `exercises`    | catalogue (zones principales/secondaires, échelle, clé d'animation)   |
| `programs`     | programme généré (4 semaines), paramètres du moteur                   |
| `sessions`     | séance prévue ou faite (renfo, course, activité déclarée), durée, RPE |
| `set_logs`     | séries réalisées : exercice, reps ou secondes, RIR                    |
| `runs`         | données GPS d'une course : distance, durée, tracé (GeoJSON)           |

## Modules techniques sensibles

- **Chrono** : machine à états (`prep → work → rest → … → done`) dans `src/domain/timer.ts`, temps calculé depuis `performance.now()`, testée sans navigateur.
- **Audio** : bips générés par Web Audio (aucun fichier), voix par `speechSynthesis` en `fr-FR`, débloqués au premier tap.
- **GPS** : `watchPosition` haute précision, filtrage des points aberrants (précision > 30 m, vitesse > 25 km/h), distance par Haversine.
- **Animations d'exercices** : composants SVG + CSS keyframes, une clé par exercice, respect de `prefers-reduced-motion`.
- **Carte du corps** : SVG face/dos, 14 zones, couleur selon le ratio séries faites / objectif.
