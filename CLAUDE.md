# Tanko

Lecteur de mangas personnel (PWA). Vite, React, TypeScript strict, IndexedDB, Supabase, pdf.js.

## Organisation

- `src/domain/` : logique pure et testée (noms de fichiers, doubles pages, marges, statistiques).
- `src/lib/` : stockage local (`db`, `store`), synchro des lignes (`sync`), fichiers en ligne
  (`cloud`), import (`source`, `importer`), images affichées (`pageCache`).
- `src/features/` : écrans. Le lecteur est dans `reader/` (`Paged` par page, `Strip` en bande).
- `e2e/` : parcours complets contre `fake-server.ts`, qui imite les règles de la migration.

## Apparence

Même langage que Mes Séries (`astoul1512-lang/mes-series`) : fond `#07070a` à deux lueurs, accent
`#3d8bff`, dégradé sur l'action principale et l'état actif, police système. Thème sombre seulement.
Les jetons sont en tête de `src/styles.css`.

## Principes

- **L'appareil d'abord** : toute écriture va dans IndexedDB puis part au serveur. L'app doit marcher
  sans réseau et sans compte.
- **La modification la plus récente gagne** (`updated_at`), vérifié aussi côté base. Une ligne
  supprimée est marquée `deleted`, jamais retirée, pour que les autres appareils l'apprennent.
- **L'import convertit chaque page en image** (WebP, ou JPEG sur Safari). Le PDF n'est pas gardé.

## Règles

1. `pnpm check` et `pnpm test:e2e` verts avant de livrer. Ne pas désactiver un test ou une règle.
2. Base : uniquement par migrations, RLS sur chaque table, SQL en prod avant le code.
3. Aucun secret dans le dépôt : seules l'URL et la clé publishable vont côté client.
4. Interface en français, sans emoji, cibles de 44 px, `aria-label` sur les boutons-icônes.
5. Expliquer à Adrien en français simple : il ne code pas.

## Dépendances

`scripts/assets.mjs` récupère pdf.js au build, à la version et à l'empreinte notées
dans `scripts/vendor.json`, puis les copie dans `public/` (jamais commité). Les autres dépendances
sont dans `package.json`.

## Pièges

- iPhone : canevas limités à 16 millions de pixels, pas d'écriture WebP, pas de plein écran.
- pdf.js : garder `intent: "print"`, sinon l'import se fige quand l'onglet passe en arrière-plan.
- Ne jamais renvoyer une valeur depuis un `useEffect` par une flèche courte.
