# Ajustements après le lot 1 (retours d'Adrien du 29/11)

Trois problèmes constatés sur le lot 1, à corriger dans le **lot 1 bis**, avant la séance guidée. Complète `docs/SPEC.md` et `docs/SPEC-COMPTE.md`, et prime sur eux en cas de contradiction.

## 1. Après l'onboarding, on doit arriver dans une vraie application

Constat : après les réglages, l'accueil ne propose qu'un message « à venir » et un lien vers Réglages.

Attendu :

- **Barre de navigation en bas**, présente sur tous les écrans connectés : Accueil, Séances, Courir, Progrès, Profil (icônes en trait + libellé, onglet actif en vert #C6F432). Voir la maquette (écran Accueil).
- **Accueil** :
  - la semaine en cours (L à D) avec les jours prévus, faits et de repos ;
  - la carte « Séance du jour » (ou « Prochaine séance : jeudi ») avec type, durée et zones ;
  - le bouton **« + Ajouter une séance »** (voir §3) ;
  - les jauges de la semaine (renfo et cardio OMS), même à zéro.
- **Séances, Courir, Progrès** : tant que leur lot n'est pas livré, un état vide clair qui dit ce qui arrive (« Les séances guidées arrivent bientôt »), sans écran blanc ni lien cassé. Exception : la **déclaration d'une activité déjà faite** (sport, date, durée, effort 1-10) fonctionne dès maintenant et alimente les jauges.
- **Profil** : résumé du profil (objectif, silhouettes, zones), boutons « Modifier mon profil » et « Réglages ».
- Fin de l'onboarding : arrivée sur l'Accueil avec la première semaine planifiée, et 3 bulles d'aide facultatives (« Ta séance du jour », « Ajoute une séance », « Ton profil »), qu'on peut passer.

## 2. Un choix de silhouette parlant

Constat : les silhouettes actuelles ne permettent pas de comprendre ce qu'on vise.

Attendu, dans l'étape « Objectif » de l'onboarding (et dans Modifier mon profil) :

1. **Objectif principal**, en cartes avec une ligne d'explication (un seul choix, un second facultatif) :
   - Perdre du gras : « Affiner la silhouette, réduire le tour de taille »
   - Prendre du muscle : « Plus de volume et de force »
   - Me tonifier : « Muscles plus visibles, sans prendre de volume »
   - Être en forme : « Énergie, santé, régularité »
   - Courir mieux : « Courir plus longtemps ou plus vite »
2. **Silhouette avec deux curseurs**, au lieu de 5 vignettes :
   - une silhouette dessinée (de face, adaptée au sexe choisi, avec les contours musculaires visibles, sans visage) qui **change en direct** quand on bouge les curseurs ;
   - curseur « Masse grasse » : Très faible, Faible, Moyenne, Élevée, Très élevée ;
   - curseur « Muscle » : Très peu, Peu, Moyen, Développé, Très développé ;
   - on règle d'abord « Aujourd'hui », puis « Mon objectif » ;
   - écran de résumé : les deux silhouettes côte à côte (« Aujourd'hui » / « Objectif ») et une phrase claire générée à partir de l'écart, par exemple « Tu veux surtout perdre du gras et prendre un peu de muscle. Ton programme : 3 séances maison et 2 sorties course par semaine. »
   - 25 variantes (5 × 5) générées par un composant SVG paramétrique (épaisseurs du tronc, des bras, des cuisses, du ventre, définition des muscles), pas 25 images.
   - Mention sous le résumé : « C'est une direction, pas une promesse : le résultat dépend aussi de l'alimentation, du sommeil et de la régularité. »
3. **Zones prioritaires sur la carte du corps** : on touche les zones sur la silhouette (face et dos, 1 à 3 zones), au lieu d'une liste de mots.

## 3. Choisir le type de séance et ajouter une séance en plus

Constat : on choisit des jours, mais ni le type d'activité de chaque jour, ni la possibilité d'ajouter une séance.

### Planning par jour (onboarding étape 4 et Réglages)

Pour chaque jour coché : type **Maison sans matériel**, **Course** ou **Au choix le jour même**, et durée (15, 20, 30, 45, 60 min). Le programme se construit à partir de ce planning.

Sur une séance prévue (carte de l'accueil) :

- Démarrer ;
- Changer de type (maison ↔ course) ;
- Déplacer à un autre jour ;
- Passer (sans culpabiliser : « Pas de souci, on adapte la suite »).

### « + Ajouter une séance » (accueil, et onglets Séances et Courir)

1. **Type** : Maison sans matériel / Course / J'ai déjà fait une activité.
2. **Maison sans matériel** :
   - durée : 10, 20, 30 ou 45 min ;
   - ciblage : Selon mon programme (recommandé), Haut du corps, Bas du corps, Abdos et gainage, Corps entier, Cardio (HIIT) ;
   - intensité : Douce, Normale, Intense ;
   - aperçu : liste des exercices, durée totale, zones allumées sur la carte du corps ;
   - boutons « Démarrer maintenant » ou « Ajouter au planning » (choix du jour).
3. **Course** :
   - type : Footing facile, Marche/course, Fractionné, Sortie libre ;
   - objectif en durée ou en distance ;
   - « Démarrer maintenant » ou « Ajouter au planning ».
4. **Activité déjà faite** : le formulaire de déclaration (§1).

Règles du moteur pour une séance en plus :

- elle compte dans les totaux de la semaine (séries par zone, minutes de cardio) ;
- « Selon mon programme » choisit les zones les moins travaillées de la semaine et évite les muscles sollicités dans les dernières 48 h ;
- si elle fait monter la charge de la semaine de plus de 30 % par rapport à la semaine précédente, message d'avertissement (sans bloquer) ;
- les séances prévues suivantes s'ajustent (moins de séries sur les zones déjà travaillées).

Tant que le lot Séance guidée n'est pas livré, « Démarrer maintenant » affiche l'aperçu et l'état « bientôt disponible » ; « Ajouter au planning » fonctionne.

## 4. Données (nouvelle migration, ne pas modifier les existantes)

- `profiles` : ajouter `goal_main text`, `goal_secondary text`, `fat_level_now`, `muscle_level_now`, `fat_level_goal`, `muscle_level_goal` (smallint 0 à 4). Reprendre `silhouette_now` et `silhouette_goal` dans les nouveaux champs, puis ne plus les utiliser (suppression dans un lot ultérieur).
- `profiles.availability` : tableau `[{ "day": 1, "type": "strength" | "run" | "any", "minutes": 30 }]` (1 = lundi). Documenter le format dans un type TypeScript partagé.
- `sessions` : ajouter `origin text check (origin in ('planned', 'extra'))` et `focus text` (ciblage choisi).

## 5. Tests attendus

- E2E : inscription → onboarding complet (objectif, curseurs, zones sur la carte, planning par jour) → Accueil avec barre de navigation et semaine planifiée.
- E2E : « + Ajouter une séance » → Maison 20 min, Haut du corps → Ajouter au planning → la séance apparaît dans la semaine.
- E2E : déclarer une activité → la jauge cardio augmente.
- Unitaires (`src/domain`) : phrase de résumé selon l'écart des curseurs, choix des zones « selon mon programme », règle des 48 h, alerte +30 %.
- Chaque onglet de la barre ouvre un écran (aucun écran blanc).
