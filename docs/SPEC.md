# Spécifications App Sport

Source complète avec les références scientifiques : document « App Sport : bases scientifiques et cahier des charges » (https://claude.ai/artifact/5cn7PcLaXYwdeYtQQUHn2a).
Maquette des écrans : https://claude.ai/artifact/UBF6eRMviJv5jzztcpPPxk

## Principes produit

- La régularité prime : l'app maximise l'adhésion (séances courtes, progression visible, séries de semaines tenues).
- « Zones à travailler » = zones à muscler. L'app ne promet jamais de perte de gras localisée.
- Les silhouettes (morphotypes) sont un repère visuel, pas une règle de programmation.
- Pas d'objectif de poids ou de calories affiché par défaut. Questionnaire de pré-participation à l'inscription.

## Repères chiffrés (paramètres du moteur)

| Paramètre               | Valeur par défaut                                              | Source                  |
| ----------------------- | -------------------------------------------------------------- | ----------------------- |
| Activité aérobie hebdo  | 150-300 min modérée ou 75-150 min intense                      | OMS 2020                |
| Renforcement            | ≥ 2 jours/semaine, chaque grand groupe ≥ 2×/semaine            | OMS 2020, ACSM 2026     |
| Volume                  | ~10 séries/groupe/semaine (débutant 6-10, intermédiaire 10-15) | ACSM 2026, Pelland 2024 |
| Séries indirectes       | comptent pour 0,5 (méthode « fractionnaire »)                  | Pelland 2024            |
| Effort                  | 1 à 3 répétitions en réserve (RIR)                             | Robinson 2024           |
| Répétitions             | 8-20 débutant, 6-30 selon variante                             | Lopez 2021              |
| Repos entre séries      | 60-120 s                                                       | pratique                |
| Zones prioritaires      | +30 à 50 % de séries                                           | choix produit           |
| Semaine allégée         | toutes les 4-6 semaines, volume −33 %                          | pratique                |
| Course                  | ~80 % du temps en allure facile, 1 fractionné/semaine max      | Oliveira 2024           |
| Hausse du volume course | alerte au-delà de +30 %/semaine                                | Nielsen 2014            |
| Débutant course         | marche/course 9-12 semaines, 3 sorties/semaine                 | Couch-to-5k             |

## Règles de progression (renforcement)

1. Après chaque série : saisie en un tap des répétitions faites et du RIR.
2. RIR > 3 → +2 répétitions la prochaine fois.
3. Haut de la fourchette atteint 2 séances de suite → variante plus dure de l'échelle.
4. RIR < 1 avant le bas de la fourchette → variante plus facile.

## Indicateurs du profil

- Rapport tour de taille / taille : objectif < 0,5 (NICE).
- RFM (masse grasse estimée) = 64 − 20 × (taille / tour de taille) + 12 × sexe (0 homme, 1 femme).
- IMC affiché avec mention de ses limites.

## Modules et écrans

1. **Onboarding / Profil** : sexe, âge, taille, poids, tour de taille (+ mensurations optionnelles), tests de niveau (pompes max, squats 1 min, gainage max, course continue), silhouette actuelle et visée (5 types), 1 à 3 zones prioritaires, jours/durée dispo, matériel, douleurs, questionnaire santé.
2. **Accueil** : semaine (jours faits/prévus), jauges renfo et cardio OMS, séance du jour avec carte des zones, bouton Démarrer, déclarer une activité.
3. **Séance guidée** : silhouette animée de l'exercice (et de l'exercice suivant pendant le repos), anneau de chrono, décompte vocal et bips 3-2-1, annonces vocales (« Repos, 1 minute. Ensuite : squats »), +15 s, Passer, Pause, saisie reps/RIR. Formats : intervalles, Tabata, EMOM, AMRAP, séries + repos.
4. **Course** : GPS (distance, durée, allure, tracé), plans marche/course, footing, fractionné, annonces vocales par intervalle et par km, verrou d'écran intégré, Wake Lock.
5. **Progrès / carte du corps** : silhouettes face/dos colorées par % de séries hebdo vs objectif, zones prioritaires en retard en orange, records, courbes poids/tour de taille.
6. **Bibliothèque** : 40-60 exercices, chacun avec animation de silhouette, 3 consignes max, muscles principaux/secondaires, fourchette, variantes plus facile/plus dure, contre-indications.
7. **Activités** : déclaration manuelle (sport, durée, effort 1-10), convertie en charge (session-RPE = minutes × effort).

## Identité visuelle (maquette)

Fond #0F1115, surfaces #1A1D24, accent effort #C6F432, repos #5AB0FF, alerte #FF9F43, texte #F2F4F7 / #A3A9B6. Titres Space Grotesk, texte Inter. Animations des exercices : SVG en traits, sans visage.
