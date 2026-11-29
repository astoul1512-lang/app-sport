# Séance adaptative : la durée choisie règle le contenu et l'intensité

Specs complémentaires, à livrer avec ou juste après le lot « Séance guidée ». Prime sur `docs/SPEC.md` pour la génération de séances maison.

## 1. Le principe

L'utilisateur choisit une durée (curseur de 5 à 60 min, par pas de 5) et, s'il le veut, un ciblage et une intensité (`SPEC-AJUSTEMENTS-1.md` §3). Le générateur construit **la séance la plus efficace possible dans ce temps** :

- **moins de temps = plus de densité**, pas forcément plus de difficulté : moins de repos, exercices enchaînés par paires ou en circuit, uniquement des mouvements polyarticulaires, travail corps entier ;
- **plus de temps = plus de volume et de qualité** : plus de séries, repos plus longs (meilleurs pour la force), plus d'exercices dont certains ciblés, bloc technique (progressions de calisthénie), retour au calme.

L'aperçu se recalcule en direct quand on bouge le curseur : nom du format, liste des exercices, durée réelle, niveau d'intensité (1 à 5 éclairs), zones allumées sur la carte du corps.

## 2. Ce que disent les études (base des règles)

| Constat                                                                                                                                                                                                                        | Règle dans l'app                                                                                                                  | Source                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Prioriser les mouvements bilatéraux et polyarticulaires, au minimum une poussée jambes, un tirage et une poussée haut du corps ; ≥ 4 séries par groupe et par semaine ; 15 à 40 répétitions possibles si on va près de l'échec | Toute séance corps entier ≥ 10 min contient jambes + poussée + tirage                                                             | Iversen et al., Sports Med 2021          |
| Superset, série dégressive et rest-pause divisent environ par deux le temps de séance à volume égal                                                                                                                            | Formats denses pour les séances courtes                                                                                           | Iversen et al. 2021                      |
| Les supersets raccourcissent la séance sans perte de force ni de muscle à long terme ; les paires agoniste-antagoniste permettent même plus de répétitions                                                                     | Paires poussée/tirage ou haut/bas, jamais deux exercices du même muscle d'affilée en superset                                     | Méta-analyse supersets, Sports Med 2024  |
| La série dégressive donne des gains comparables à l'entraînement classique, en moins de temps                                                                                                                                  | Version poids du corps : enchaîner variante dure → moyenne → facile sans repos (ex. pompes déclinées → pompes → pompes inclinées) | Méta-analyses drop sets 2023 et 2026     |
| Pompes et développé couché, à effort comparable, donnent des gains de force et de muscle similaires                                                                                                                            | Le poids du corps suffit si la variante est assez dure : progression par variantes                                                | Calatayud 2015 ; Kikuchi & Nakazato 2017 |
| 4 min de 8 × 20 s d'un exercice au poids du corps (burpees, jumping jacks…) / 10 s de repos, 4 fois par semaine : gains cardio comparables à 30 min de course, plus l'endurance musculaire                                     | Format « Express » de 5 à 9 min                                                                                                   | McRae et al. 2012                        |
| Des « exercise snacks » de ≤ 5 min, plusieurs fois par jour, améliorent la condition cardio des inactifs                                                                                                                       | Accepter et comptabiliser les très petites séances                                                                                | Méta-analyse BJSM 2025                   |
| Échauffement : se limiter à un échauffement spécifique aux exercices ; étirements seulement si l'objectif est la souplesse                                                                                                     | Échauffement court et spécifique, proportionnel à la durée                                                                        | Iversen et al. 2021                      |

## 3. Formats par tranche de durée

| Durée     | Format                       | Structure                                                                                                                                      | Repos                   | Exercices         |
| --------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ----------------- |
| 5-9 min   | **Express** (Tabata ou EMOM) | 1 min de mise en route, puis 8 × 20 s / 10 s (1 ou 2 exercices alternés), ou EMOM 6-8 min                                                      | Intégré                 | 1-2, corps entier |
| 10-19 min | **Circuit dense**            | 2 min d'échauffement, 2-3 supersets (poussée/tirage, haut/bas) × 2-3 tours, ou AMRAP                                                           | 30-45 s entre supersets | 4-6               |
| 20-34 min | **Supersets + finisher**     | 4 min d'échauffement, 3 supersets × 3 tours, finisher 4 min facultatif (Tabata ou série dégressive)                                            | 45-75 s                 | 6-7               |
| 35-60 min | **Séance complète**          | 6-8 min d'échauffement, bloc technique 5-10 min (progression de calisthénie), 5-8 exercices en séries classiques de 3-4, retour au calme 3 min | 60-120 s                | 6-9               |

Le ciblage (« Haut du corps », « Abdos et gainage »…) change le choix des exercices, pas la logique de format. « Cardio (HIIT) » utilise le format Express ou des circuits 30/30 quelle que soit la durée.

## 4. Les leviers d'intensité

L'intensité choisie (Douce / Normale / Intense) et la durée agissent sur ces leviers, dans cet ordre :

| Levier                              | Douce                 | Normale       | Intense                                             |
| ----------------------------------- | --------------------- | ------------- | --------------------------------------------------- |
| Répétitions en réserve visées (RIR) | 3-4                   | 2             | 0-1                                                 |
| Ratio effort/repos en intervalles   | 20 s / 40 s           | 30 s / 30 s   | 40 s / 20 s                                         |
| Repos entre séries (renfo)          | haut de la fourchette | milieu        | bas                                                 |
| Niveau de variante                  | niveau actuel − 1     | niveau actuel | niveau actuel (+ série dégressive en fin de séance) |
| Exercices à impact (sauts, burpees) | non                   | si autorisés  | si autorisés                                        |

Le niveau de variante de chaque exercice vient de l'historique (règles de progression RIR de `SPEC.md`), jamais du seul choix d'intensité.

## 5. Algorithme de construction (dans `src/domain/session-generator.ts`)

1. Entrées : durée cible, ciblage, intensité, profil (niveau, contraintes, zones prioritaires, mode silencieux), historique des 7 derniers jours, catalogue d'exercices, graine aléatoire (pour des tests reproductibles).
2. Choisir le format selon la tranche de durée (§3).
3. Choisir les schémas de mouvement à couvrir : poussée horizontale, poussée verticale, tirage horizontal, tirage vertical, squat, charnière de hanche, unilatéral jambes, gainage anti-extension, gainage anti-rotation, cardio. Priorité : ciblage, puis zones les moins travaillées sur 7 jours, puis zones prioritaires du profil ; exclure les muscles fortement sollicités dans les 48 h.
4. Pour chaque schéma, prendre l'exercice du catalogue au bon niveau de l'échelle, compatible avec les contraintes (douleurs, impact, matériel, mode silencieux).
5. Estimer le temps : temps par série = répétitions × durée par répétition (champ du catalogue, ~3 s par défaut) ou durée fixe ; plus les repos et transitions (10 s).
6. Ajuster au temps cible : ajouter ou retirer des tours ou des séries (jamais l'échauffement sous son minimum), puis ajuster les repos dans leur fourchette. Écart final toléré : ± 60 s.
7. Sortie : liste ordonnée d'étapes (`prep`, `work`, `rest`, `transition`) directement lisible par le moteur de chrono, avec zones et séries comptées pour le suivi hebdomadaire.

## 6. Données à ajouter au catalogue d'exercices

Pour chaque exercice : schéma de mouvement, impact (aucun / faible / élevé), bruit (silencieux oui/non), unilatéral, appui nécessaire (chaise, table, porte, mur), durée par répétition, MET estimé, niveau dans l'échelle, variantes plus facile / plus dure, contre-indications. Réglage profil : **mode appartement** (aucun saut).

## 7. Tests attendus

- Pour toutes les durées de 5 à 60 min et les trois intensités : durée calculée dans ± 60 s de la cible.
- Toute séance corps entier ≥ 10 min contient au moins une poussée, un tirage et un exercice de jambes.
- Aucun superset ne fait travailler deux fois le même muscle principal.
- Mode appartement : aucun exercice à impact élevé.
- Muscles travaillés dans les 48 h exclus (sauf si l'utilisateur force le ciblage, avec avertissement).
- Même graine et mêmes entrées : même séance.

## Sources

- Iversen VM et al. No Time to Lift? Designing Time-Efficient Training Programs for Strength and Hypertrophy. Sports Med 2021. https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772
- Superset Versus Traditional Resistance Training Prescriptions: systematic review and meta-analysis. Sports Med 2024. https://digibug.ugr.es/handle/10481/102755
- Sødal LK et al. Effects of Drop Sets on Skeletal Muscle Hypertrophy. Sports Med Open 2023. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10390395/
- Drop-set training meta-analysis, Sports Med Open 2026. https://link.springer.com/article/10.1186/s40798-026-01012-1
- Calatayud J et al. Bench press and push-up at comparable levels of muscle activity results in similar strength gains. JSCR 2015. https://pubmed.ncbi.nlm.nih.gov/24983847/
- Kikuchi N, Nakazato K. Low-load bench press and push-up induce similar muscle hypertrophy and strength gain. 2017. https://pmc.ncbi.nlm.nih.gov/articles/PMC5812864
- McRae G et al. Extremely low volume, whole-body aerobic-resistance training improves aerobic fitness and muscular endurance in females. 2012. https://pubmed.ncbi.nlm.nih.gov/22994393/
- Rodríguez MÁ et al. Effect of exercise snacks on fitness and cardiometabolic health in physically inactive individuals. BJSM 2025. https://research.birmingham.ac.uk/en/publications/effect-of-exercise-snacks-on-fitness-and-cardiometabolic-health-i/
