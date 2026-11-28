# Plan de livraison

Chaque lot = une PR, testée, relue automatiquement, fusionnée par Adrien.

| Lot                              | Contenu                                                                                                                | Fini quand                                                |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 0. Socle                         | Projet Vite/React/TS, PWA installable, ESLint/Prettier, Vitest, Playwright, CI verte, déploiement d'une page « Hello » | L'app s'installe sur le téléphone depuis l'URL de prod    |
| 1. Séance guidée                 | Moteur de chrono, écran Séance, bips + voix, 10 exercices avec animation, séance codée en dur                          | Une séance complète se fait sur le téléphone, son compris |
| 2. Bibliothèque + carte du corps | Catalogue 40+ exercices, échelles de progression, composant BodyMap                                                    | Chaque exercice a sa fiche et ses zones                   |
| 3. Profil + programme            | Onboarding, indicateurs (WHtR, RFM), moteur de programme 4 semaines, progression RIR                                   | Le programme change selon le profil et les résultats      |
| 4. Course                        | GPS, Wake Lock, plans marche/course, annonces vocales                                                                  | Une sortie de 30 min est enregistrée écran allumé         |
| 5. Compte + synchro              | Auth Supabase, migrations, synchro Dexie ↔ Supabase                                                                    | Les données passent d'un appareil à l'autre               |
| 6. Progrès                       | Carte de chaleur hebdo, jauges OMS, records, courbes                                                                   | L'écran Progrès reflète les vraies données                |
| 7. Multi-utilisateurs            | Ouverture à d'autres comptes, revue sécurité Supabase                                                                  | Security Advisor sans alerte                              |
