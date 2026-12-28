# Tanko

Lecteur de mangas personnel : on lui donne des PDF (ou des CBZ), il les range par série, les lit
et retrouve la page sur tous les appareils. Installable sur téléphone et ordinateur, utilisable hors
connexion.

En ligne : https://astoul1512-lang.github.io/app-sport/

## Ce qu'il fait

- **Import** : plusieurs fichiers à la fois, série et numéro devinés d'après le nom, doublons
  signalés, PDF protégés par mot de passe, scans JPEG 2000 et JBIG2.
- **Lecture** : droite à gauche, gauche à droite ou bande verticale ; page simple ou double ; zoom,
  rognage des marges, luminosité, papier jauni ; vignettes, marque-pages annotés, raccourcis clavier
  (touche `?`), passage au tome suivant.
- **Synchronisation** : pages, progression et marque-pages, avec un compte. Sans compte, tout reste
  sur l'appareil.
- **Activité** : temps de lecture, pages, jours d'affilée, historique.

## Limites à connaître

- L'offre gratuite de Supabase donne 1 Go : l'app s'arrête d'envoyer à 950 Mo, les tomes suivants
  restent sur l'appareil.
- Supabase met en pause un projet gratuit inutilisé pendant une semaine. La lecture hors ligne
  continue ; pour la synchro, relancer le projet depuis le tableau de bord Supabase.
- Les inscriptions sont fermées de fait : seuls les comptes de `private.manga_members` ont accès.

## Développer

```bash
pnpm install
cp .env.example .env   # puis renseigner la clé publishable
pnpm dev
pnpm check             # style, types, tests unitaires
pnpm test:e2e          # parcours complets, avec un faux serveur
```

L'ancienne App Sport est dans la branche `archive/app-sport`, et ses données dans le schéma
`archive_sport` de la base.
