# Compte, profil, réglages et identité de l'app

Complète `docs/SPEC.md`. Ce sont les bases attendues de toute application : à livrer au lot 1, avant les séances.

## 1. Connexion par email et mot de passe (Supabase Auth)

Écrans et parcours :

| Écran                  | Contenu                                                                        | Règles                                                                                         |
| ---------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Accueil non connecté   | Icône, nom, « Créer un compte », « J'ai déjà un compte »                       | Affiché seulement sans session                                                                 |
| Inscription            | Email, mot de passe (afficher/masquer), case consentement (voir §5)            | Mot de passe 8 caractères min. avec lettres et chiffres ; message clair si l'email existe déjà |
| Confirmation email     | « Un lien t'a été envoyé à … », bouton « Renvoyer » (désactivé 60 s)           | Confirmation obligatoire avant la première connexion                                           |
| Connexion              | Email, mot de passe, « Mot de passe oublié ? »                                 | Erreur unique « Email ou mot de passe incorrect » (ne pas dire lequel)                         |
| Mot de passe oublié    | Email → envoi du lien                                                          | Même message que l'email existe ou non                                                         |
| Nouveau mot de passe   | Ouvert depuis le lien reçu                                                     | Puis connexion automatique                                                                     |
| Compte (dans Réglages) | Changer d'email, changer de mot de passe, se déconnecter, supprimer mon compte | Suppression : double confirmation, efface toutes les données (cascade)                         |

Comportements :

- Session conservée : on reste connecté à la réouverture de l'app (rafraîchissement automatique du jeton).
- Hors connexion : si une session existe, l'app fonctionne normalement et synchronise au retour du réseau.
- Liens des emails : redirigent vers l'URL de prod (`https://astoul1512-lang.github.io/app-sport/`) et vers `http://localhost:5173` en dev. Les déclarer dans Supabase > Authentication > URL Configuration.
- Un profil vide est créé automatiquement à l'inscription (trigger SQL sur `auth.users`), puis l'onboarding s'ouvre.

Réglages Supabase à faire (Adrien, guidé par Claude Code) :

- Activer la confirmation d'email et la protection contre les mots de passe divulgués.
- **Configurer un SMTP personnalisé (Brevo ou Resend, gratuits) avant d'inviter qui que ce soit** : sans lui, Supabase n'envoie qu'aux membres de l'équipe du projet, avec une limite de 2 emails par heure. Pour les tests d'Adrien seul, le service par défaut suffit.
- Personnaliser les emails en français (inscription, mot de passe oublié, changement d'email).

## 2. Onboarding (premier lancement après inscription)

4 étapes avec barre de progression, chacune passable sauf la 1 :

1. Prénom, sexe, année de naissance, taille, poids, tour de taille.
2. Silhouette actuelle et silhouette visée, 1 à 3 zones prioritaires.
3. Niveau : tests guidés (pompes max, squats en 1 min, gainage max, course continue), ou « je ne sais pas » = débutant.
4. Disponibilités (jours, durée par séance), matériel, douleurs, questionnaire santé (§5).

À la fin : premier programme généré et écran d'accueil.

## 3. Personnalisation : écran Réglages

| Section         | Réglages                                                                                                                                                                   |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Profil          | Prénom, avatar (initiales sur couleur au choix), données physiques, objectif, zones, disponibilités, matériel. Toute modification propose de régénérer le programme        |
| Séances         | Voix on/off, voix (liste des voix françaises du téléphone), volume des bips, durée de repos par défaut (30 à 180 s), durée de préparation (5 à 15 s), démos animées on/off |
| Course          | Annonces tous les X km ou X minutes, écran maintenu allumé on/off                                                                                                          |
| Rappels         | Notifications de séance (jours et heure), avec demande d'autorisation au moment de l'activation                                                                            |
| Affichage       | Thème sombre (défaut) / clair / automatique, unités (kg et cm par défaut), premier jour de la semaine                                                                      |
| Compte          | Voir §1                                                                                                                                                                    |
| Confidentialité | Exporter mes données (fichier JSON), politique de confidentialité, conditions d'utilisation, supprimer mon compte                                                          |
| À propos        | Version (déjà en place), crédits, sources scientifiques                                                                                                                    |

Stockage : réglages d'appareil (voix, volume) en local ; réglages liés à la personne dans `profiles.settings` (jsonb) pour les retrouver sur un autre appareil.

## 4. Icône et identité

- **Garder l'icône existante** dans `public/icons/` : ne pas la redessiner ni la remplacer.
- Vérifier qu'elle est bien branchée partout : manifeste (192, 512, maskable), `apple-touch-icon` dans `index.html`, favicon de l'onglet. Après installation sur iPhone et Android, c'est elle qui doit apparaître sur l'écran d'accueil.
- Écran de démarrage iOS : `background_color` cohérent (#0F1115) avec l'icône centrée si possible.
- Le nom « App Sport » est provisoire : le centraliser dans `src/i18n/fr.ts` et dans le manifeste pour pouvoir le changer en une fois.

## 5. Données de santé et RGPD

Poids, mensurations et questionnaire santé sont des données de santé : consentement explicite à l'inscription (case non pré-cochée, texte court + lien vers la politique), données visibles par le seul utilisateur (RLS), export et suppression en libre-service, aucune donnée transmise à un tiers. Politique de confidentialité et conditions d'utilisation : pages statiques dans l'app, en français.

## 6. Tests attendus

- Unitaires : validation des formulaires, garde de navigation (non connecté → écran d'accueil, profil incomplet → onboarding).
- E2E (Playwright, 390×844) : inscription → onboarding → accueil ; connexion / déconnexion ; mot de passe oublié jusqu'à l'écran de confirmation. Utiliser une base de test ou des appels Supabase simulés : jamais de vrais emails envoyés en CI.
