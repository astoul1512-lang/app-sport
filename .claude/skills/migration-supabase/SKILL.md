---
name: migration-supabase
description: Modifier le schéma de la base Supabase d'App Sport (nouvelle table, colonne, politique RLS). À utiliser pour toute évolution de la base, jamais de modification directe dans le tableau de bord.
---

# Migration Supabase

1. Créer un nouveau fichier `supabase/migrations/<AAAAMMJJHHMM>_<description>.sql`. Ne jamais modifier une migration déjà appliquée.
2. Toute nouvelle table : `alter table … enable row level security;` + politiques explicites `to authenticated` utilisant `(select auth.uid()) = user_id`. Index sur `user_id` et sur les colonnes filtrées.
3. Fonctions SQL : `set search_path = ''`, pas de `security definer` sans justification écrite dans la PR.
4. Migrations non destructives par défaut (ajouter plutôt que renommer/supprimer). Une suppression de colonne se fait en deux lots : arrêter de l'utiliser, puis la supprimer.
5. Régénérer les types : `pnpm db:types`, committer `src/lib/database.types.ts`.
6. Décrire la migration dans la PR et demander à Adrien de l'appliquer (`npx supabase db push`, qui demande confirmation) **avant** la fusion du code.
7. Après application : vérifier le Security Advisor Supabase (aucune alerte « RLS disabled » ou « policy always true »).
