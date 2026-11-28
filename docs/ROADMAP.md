# Plan de livraison

Chaque lot = une PR, testée, relue automatiquement, fusionnée par Adrien.

| Lot | Contenu | Fini quand |
| --- | --- | --- |
| 0. Socle | Projet Vite/React/TS, PWA installable, ESLint/Prettier, Vitest, Playwright, CI verte, déploiement d'une page « Hello » | Fait (PR #4) |
| 1. Compte, profil et identité | Icône existante vérifiée partout, connexion email + mot de passe, confirmation d'email, mot de passe oublié, onboarding 4 étapes, écran Réglages, suppression et export du compte, pages confidentialité / CGU (voir `docs/SPEC-COMPTE.md`). Migrations : trigger de création de profil, `profiles.settings` | Adrien crée son compte sur le téléphone, remplit son profil, se déconnecte et se reconnecte |
| 2. Séance guidée | Moteur de chrono, écran Séance, bips + voix (réglages du lot 1 appliqués), 10 exercices avec animation | Une séance complète se fait sur le téléphone, son compris |
| 3. Bibliothèque + carte du corps | Catalogue 40+ exercices, échelles de progression, composant BodyMap | Chaque exercice a sa fiche et ses zones |
| 4. Programme | Indicateurs (WHtR, RFM), moteur de programme 4 semaines à partir du profil, progression RIR | Le programme change selon le profil et les résultats |
| 5. Course | GPS, Wake Lock, plans marche/course, annonces vocales | Une sortie de 30 min est enregistrée écran allumé |
| 6. Synchro hors connexion | Dexie ↔ Supabase, file d'attente des écritures hors réseau | Une séance faite en mode avion apparaît sur un autre appareil |
| 7. Progrès | Carte de chaleur hebdo, jauges OMS, records, courbes | L'écran Progrès reflète les vraies données |
| 8. Ouverture à d'autres utilisateurs | SMTP personnalisé, emails en français, revue sécurité Supabase | Security Advisor sans alerte, un proche crée son compte |
