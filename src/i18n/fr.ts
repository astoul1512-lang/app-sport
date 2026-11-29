import type { GoalSummary } from "../domain/silhouette";

// Verbes du résumé de silhouette, déclinés selon la force de l'écart.
const VERBES_ECART = {
  "fat-down": { strong: "perdre du gras", light: "perdre un peu de gras" },
  "fat-up": { strong: "reprendre du poids", light: "reprendre un peu de poids" },
  "muscle-up": { strong: "prendre du muscle", light: "prendre un peu de muscle" },
  "muscle-down": {
    strong: "alléger le volume musculaire",
    light: "alléger un peu le volume musculaire",
  },
} as const;

export const fr = {
  app: {
    nom: "App Sport",
    accroche: "Séances guidées, course et progression.",
    version: (version: string) => `Version ${version}`,
  },
  miseAJour: {
    disponible: "Nouvelle version disponible",
    recharger: "Mettre à jour",
  },
  commun: {
    chargement: "Chargement…",
    retour: "Retour",
    continuer: "Continuer",
    enregistrer: "Enregistrer",
    annuler: "Annuler",
    passerEtape: "Passer cette étape",
    erreurInattendue: "Une erreur est survenue. Réessaie dans un instant.",
    ajouterSeance: "+ Ajouter une séance",
    declarerActivite: "J'ai déjà fait une activité",
    bientotDisponible: "Bientôt disponible",
  },
  champs: {
    email: "Email",
    motDePasse: "Mot de passe",
    afficherMotDePasse: "Afficher le mot de passe",
    masquerMotDePasse: "Masquer le mot de passe",
  },
  erreursFormulaire: {
    emailInvalide: "Entre une adresse email valide.",
    motDePasse: {
      "too-short": "Au moins 8 caractères.",
      "needs-letter": "Au moins une lettre.",
      "needs-digit": "Au moins un chiffre.",
    },
    profil: {
      "display-name-required": "Entre ton prénom.",
      "birth-year-range": "Année de naissance entre 1920 et 2020.",
      "height-range": "Taille entre 100 et 250 cm.",
      "weight-range": "Poids entre 30 et 300 kg.",
      "waist-range": "Tour de taille entre 40 et 200 cm.",
    },
  },
  bienvenue: {
    creerCompte: "Créer un compte",
    dejaCompte: "J'ai déjà un compte",
  },
  inscription: {
    titre: "Créer un compte",
    aideMotDePasse: "8 caractères minimum, avec lettres et chiffres.",
    consentementDebut: "J'accepte que mes données de santé (poids, mensurations, questionnaire) ",
    consentementSuite:
      "soient enregistrées pour personnaliser mon programme. Elles restent privées et je peux les exporter ou les supprimer à tout moment.",
    lirePolitique: "Politique de confidentialité",
    lireCgu: "Conditions d'utilisation",
    consentementRequis: "Coche la case de consentement pour continuer.",
    emailDejaUtilise: "Un compte existe déjà avec cet email. Connecte-toi plutôt.",
    bouton: "Créer mon compte",
  },
  confirmationEmail: {
    titre: "Confirme ton email",
    corps: (email: string) => `Un lien de confirmation t'a été envoyé à ${email}.`,
    consigne: "Ouvre-le sur ce téléphone pour activer ton compte.",
    renvoyer: "Renvoyer l'email",
    renvoyerDans: (s: number) => `Renvoyer l'email (${s} s)`,
    renvoye: "Email renvoyé.",
  },
  connexion: {
    titre: "Connexion",
    bouton: "Se connecter",
    motDePasseOublie: "Mot de passe oublié ?",
    erreur: "Email ou mot de passe incorrect.",
  },
  motDePasseOublie: {
    titre: "Mot de passe oublié",
    consigne: "Entre ton email : si un compte existe, tu recevras un lien de réinitialisation.",
    bouton: "Envoyer le lien",
    envoye: "C'est fait. Si un compte existe avec cet email, le lien arrive d'ici une minute.",
  },
  nouveauMotDePasse: {
    titre: "Nouveau mot de passe",
    bouton: "Changer le mot de passe",
    lienInvalide: "Ce lien n'est plus valide. Redemande un email de réinitialisation.",
    redemander: "Redemander un lien",
  },
  onboarding: {
    titre: "Ton profil",
    etape: (n: number, total: number) => `Étape ${n} sur ${total}`,
    etape1: {
      titre: "Parle-nous de toi",
      prenom: "Prénom",
      sexe: "Sexe",
      homme: "Homme",
      femme: "Femme",
      anneeNaissance: "Année de naissance",
      taille: "Taille (cm)",
      poids: "Poids (kg)",
      tourDeTaille: "Tour de taille (cm)",
      aideTourDeTaille: "Mesure au niveau du nombril, ventre relâché.",
    },
    etape2: {
      titre: "Ta silhouette",
      actuelle: "Silhouette actuelle",
      visee: "Silhouette visée",
      silhouettes: ["Mince", "Plutôt mince", "Moyenne", "Plutôt forte", "Forte"],
      zones: "Zones à muscler en priorité (1 à 3)",
      zonesListe: {
        epaules: "Épaules",
        bras: "Bras",
        poitrine: "Poitrine",
        dos: "Dos",
        ventre: "Ventre et gainage",
        fessiers: "Fessiers",
        cuisses: "Cuisses",
        mollets: "Mollets",
      },
      zonesMax: "3 zones maximum : décoche-en une d'abord.",
    },
    etape3: {
      titre: "Ton niveau",
      consigne: "Réponds de tête, sans faire les tests maintenant.",
      pompes: "Pompes d'affilée (maximum)",
      squats: "Squats en 1 minute",
      gainage: "Gainage sans poser (secondes)",
      course: "Course sans t'arrêter (minutes)",
      jeNeSaisPas: "Je ne sais pas",
      niveauCalcule: {
        beginner: "On démarre en douceur : niveau débutant.",
        intermediate: "Bonne base : niveau intermédiaire.",
        advanced: "Solide : niveau avancé.",
      },
    },
    etape4: {
      titre: "Tes disponibilités",
      jours: "Jours d'entraînement",
      joursListe: ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"],
      duree: "Durée par séance",
      durees: { 15: "15 min", 20: "20 min", 30: "30 min", 45: "45 min" },
      materiel: "Matériel disponible",
      materielListe: {
        tapis: "Tapis",
        elastiques: "Élastiques",
        halteres: "Haltères",
        barreTraction: "Barre de traction",
      },
      douleurs: "Douleurs ou zones fragiles (facultatif)",
      douleursExemple: "Exemple : genou droit, bas du dos…",
      sante: "Questionnaire santé",
      santeQuestions: {
        cardiaque: "Un médecin t'a-t-il déjà parlé d'un problème cardiaque ?",
        douleurPoitrine: "As-tu des douleurs à la poitrine pendant l'effort ?",
        vertiges: "T'arrive-t-il de perdre l'équilibre ou de t'évanouir ?",
        traitement: "Prends-tu un traitement pour la tension ou le cœur ?",
      },
      oui: "Oui",
      non: "Non",
      santeAlerte:
        "Vu tes réponses, parles-en à un médecin avant de commencer. L'app reste accessible, mais vas-y doucement.",
      terminer: "Terminer",
    },
  },
  accueil: {
    bonjour: (prenom: string) => `Bonjour ${prenom}`,
    bonjourSansPrenom: "Bonjour",
    semaine: "Ta semaine",
    joursCourts: ["L", "M", "M", "J", "V", "S", "D"],
    statuts: {
      done: "fait",
      planned: "prévu",
      missed: "manqué",
      skipped: "passé",
      rest: "repos",
    },
    seanceDuJour: "Séance du jour",
    prochaineSeance: (jour: string) => `Prochaine séance : ${jour}`,
    aucuneSeance: "Rien de prévu cette semaine. Ajoute une séance ou règle ton planning.",
    erreurChargement: "Impossible de charger ta semaine. Vérifie ta connexion et réessaie.",
    erreurAction: "Impossible d'enregistrer ce changement. Vérifie ta connexion et réessaie.",
    demarrer: "Démarrer",
    changerType: "Changer de type",
    deplacer: "Déplacer",
    deplacerVers: "Déplacer à quel jour ?",
    passer: "Passer",
    passee: "Pas de souci, on adapte la suite.",
    jauges: {
      titre: "Tes jauges de la semaine",
      renfo: "Renforcement",
      cardio: "Cardio",
      renfoDetail: (fait: number, cible: number) =>
        `${fait} séance${fait > 1 ? "s" : ""} sur ${cible}`,
      cardioDetail: (min: number, cible: number) => `${min} min sur ${cible}`,
    },
    aide: {
      etapes: [
        {
          titre: "Ta séance du jour",
          corps: "Ta prochaine séance t'attend ici, avec son type, sa durée et ses zones.",
        },
        {
          titre: "Ajoute une séance",
          corps: "Envie d'en faire plus ? « + Ajouter une séance » complète ta semaine.",
        },
        {
          titre: "Ton profil",
          corps: "Objectif, silhouette et zones se modifient à tout moment dans l'onglet Profil.",
        },
      ],
      suivant: "Suivant",
      passer: "Passer l'aide",
      fin: "C'est parti",
    },
  },
  onglets: {
    accueil: "Accueil",
    seances: "Séances",
    courir: "Courir",
    progres: "Progrès",
    profil: "Profil",
  },
  objectifs: {
    "lose-fat": {
      titre: "Perdre du gras",
      detail: "Affiner la silhouette, réduire le tour de taille",
    },
    "gain-muscle": { titre: "Prendre du muscle", detail: "Plus de volume et de force" },
    tone: { titre: "Me tonifier", detail: "Muscles plus visibles, sans prendre de volume" },
    fitness: { titre: "Être en forme", detail: "Énergie, santé, régularité" },
    "run-better": { titre: "Courir mieux", detail: "Courir plus longtemps ou plus vite" },
  },
  silhouette: {
    masseGrasse: "Masse grasse",
    muscle: "Muscle",
    grasNiveaux: ["Très faible", "Faible", "Moyenne", "Élevée", "Très élevée"],
    muscleNiveaux: ["Très peu", "Peu", "Moyen", "Développé", "Très développé"],
    aujourdHui: "Aujourd'hui",
    monObjectif: "Mon objectif",
    apercu: "Silhouette dessinée",
    reglageAujourdHui: "Règle ta silhouette d'aujourd'hui",
    reglageObjectif: "Règle la silhouette que tu vises",
    resumeTitre: "Ton cap",
    resume: (s: GoalSummary): string => {
      if (s.kind === "maintain") {
        return "Tu veux garder ta silhouette actuelle et entretenir ta forme.";
      }
      if (s.kind === "single") {
        return `Tu veux ${VERBES_ECART[s.change.target][s.change.strength]}.`;
      }
      const surtout = s.main.strength === "strong" ? "surtout " : "";
      return `Tu veux ${surtout}${VERBES_ECART[s.main.target][s.main.strength]} et ${VERBES_ECART[s.secondary.target][s.secondary.strength]}.`;
    },
    programme: (maison: number, course: number, auChoix: number): string | undefined => {
      const parts = [
        maison > 0 && `${maison} séance${maison > 1 ? "s" : ""} maison`,
        course > 0 && `${course} sortie${course > 1 ? "s" : ""} course`,
        auChoix > 0 && `${auChoix} séance${auChoix > 1 ? "s" : ""} au choix`,
      ].filter((p): p is string => typeof p === "string");
      if (parts.length === 0) return undefined;
      const liste =
        parts.length > 1
          ? `${parts.slice(0, -1).join(", ")} et ${parts[parts.length - 1]}`
          : parts[0];
      return `Ton programme : ${liste} par semaine.`;
    },
    prudence:
      "C'est une direction, pas une promesse : le résultat dépend aussi de l'alimentation, du sommeil et de la régularité.",
  },
  carteCorps: {
    face: "Face",
    dos: "Dos",
  },
  objectifEtape: {
    titre: "Ton objectif",
    consigne: "Choisis ton objectif principal. Tu peux en ajouter un second.",
    principal: "Principal",
    secondaire: "Secondaire",
  },
  zonesEtape: {
    titre: "Tes zones prioritaires",
    consigne: "Touche 1 à 3 zones à muscler, sur la face ou le dos.",
  },
  planning: {
    titre: "Ton planning",
    consigne: "Pour chaque jour coché, choisis le type de séance et la durée.",
    types: {
      strength: "Maison sans matériel",
      run: "Course",
      any: "Au choix le jour même",
    },
    typesCourts: {
      strength: "Maison",
      run: "Course",
      any: "Au choix",
    },
    duree: "Durée",
  },
  profilModifier: {
    titre: "Modifier mon profil",
    enregistre: "Profil enregistré.",
  },
  seanceAjout: {
    titre: "Ajouter une séance",
    typeTitre: "Quel type de séance ?",
    duree: "Durée",
    ciblage: "Ciblage",
    ciblages: {
      auto: "Selon mon programme (recommandé)",
      upper: "Haut du corps",
      lower: "Bas du corps",
      core: "Abdos et gainage",
      full: "Corps entier",
      hiit: "Cardio (HIIT)",
    },
    intensite: "Intensité",
    intensites: { douce: "Douce", normale: "Normale", intense: "Intense" },
    apercu: "Aperçu",
    apercuExercices: "La liste détaillée des exercices arrive avec les séances guidées.",
    zonesTravaillees: "Zones travaillées",
    demarrer: "Démarrer maintenant",
    ajouterPlanning: "Ajouter au planning",
    choisirJour: "Quel jour ?",
    ajoutee: "Séance ajoutée au planning.",
    alerteCharge:
      "Ça fait nettement plus que la semaine dernière (plus de 30 %). Rien ne bloque, mais écoute-toi et garde une marge.",
    courseTypes: {
      easy: "Footing facile",
      "walk-run": "Marche/course",
      intervals: "Fractionné",
      free: "Sortie libre",
    },
    objectif: "Objectif",
    objectifDuree: "En durée",
    objectifDistance: "En distance",
    dureeMin: "Durée (minutes)",
    distanceKm: "Distance (km)",
  },
  seance: {
    titre: "Séance",
    formats: {
      express: "Express",
      circuit: "Circuit dense",
      supersets: "Supersets",
      complete: "Séance complète",
    },
    eclairs: (n: number) => `Intensité ${n} sur 5`,
    duree: (min: number) => `${min} min`,
    exercices: "Exercices",
    avertissement48h: "Ces muscles ont déjà travaillé il y a moins de 48 h : vas-y doucement.",
    phases: {
      warmup: "Échauffement",
      technique: "Bloc technique",
      main: "Exercice",
      finisher: "Finisher",
      cooldown: "Retour au calme",
    },
    echauffementConsigne:
      "Bouge librement : montées de genoux douces, cercles de bras, squats lents.",
    retourAuCalmeConsigne: "Marche sur place, souffle, étire ce qui a travaillé.",
    repos: "Repos",
    ensuite: (nom: string) => `Ensuite : ${nom}`,
    repsCible: (n: number) => `${n} répétitions`,
    rirConsigne: (rir: string) => `Garde ${rir} répétition(s) en réserve`,
    serieFaite: "Ta série :",
    repsFaites: "Répétitions faites",
    rirFaite: "Répétitions encore possibles (RIR)",
    pause: "Pause",
    reprendre: "Reprendre",
    plus15: "+15 s",
    passerEtape: "Passer",
    arreter: "Arrêter la séance",
    annonceTravail: (nom: string, reps?: number) =>
      reps !== undefined ? `${nom}, ${reps} répétitions.` : `${nom}.`,
    annonceRepos: (s: number, suivant?: string) =>
      suivant ? `Repos, ${s} secondes. Ensuite : ${suivant}.` : `Repos, ${s} secondes.`,
    annonceEchauffement: "C'est parti pour l'échauffement.",
    annonceFin: "Séance terminée, bravo !",
    terminee: "Séance terminée !",
    bravo: (min: number) => `${min} minutes d'effort, c'est fait. Tes jauges sont à jour.`,
    erreurEnregistrement:
      "Impossible d'enregistrer la séance pour le moment. Vérifie ta connexion et réessaie.",
    reessayer: "Réessayer l'enregistrement",
    retourAccueil: "Retour à l'accueil",
  },
  declarer: {
    titre: "J'ai déjà fait une activité",
    sport: "Sport",
    sportExemple: "Exemple : vélo, foot, natation…",
    date: "Date",
    dureeMin: "Durée (minutes)",
    effort: "Effort (1 à 10)",
    champsRequis: "Renseigne le sport, la durée et la date.",
    enregistree: "Activité enregistrée. Tes jauges sont à jour.",
  },
  seancesOnglet: {
    titre: "Séances",
    aVenir: "Les séances guidées arrivent bientôt.",
    detail:
      "En attendant, tu peux ajouter une séance à ton planning ou déclarer une activité déjà faite.",
  },
  courirOnglet: {
    titre: "Courir",
    aVenir: "La course avec GPS arrive bientôt.",
    detail: "En attendant, tu peux planifier une sortie ou déclarer une course déjà faite.",
  },
  progresOnglet: {
    titre: "Progrès",
    aVenir: "Tes courbes et records arrivent bientôt.",
    detail: "Chaque séance faite ou déclarée est déjà comptée dans tes jauges de la semaine.",
  },
  profilOnglet: {
    titre: "Profil",
    objectif: "Objectif",
    sansObjectif: "Pas encore d'objectif choisi.",
    silhouettes: "Ta silhouette",
    zones: "Zones prioritaires",
    sansZones: "Aucune zone choisie.",
    modifier: "Modifier mon profil",
    reglages: "Réglages",
  },
  reglages: {
    titre: "Réglages",
    profil: {
      titre: "Profil",
      enregistre: "Profil enregistré.",
    },
    planningSection: {
      titre: "Planning de la semaine",
      enregistre: "Planning enregistré.",
      semaineProchaine:
        "La semaine en cours garde son programme : le changement s'applique à partir de lundi prochain.",
    },
    seancesSection: {
      titre: "Séances",
      voix: "Annonces vocales",
      voixOn: "Activées",
      voixOff: "Coupées",
      volume: "Volume des bips",
      volumes: { coupe: "Coupé", moyen: "Moyen", fort: "Fort" },
      preparation: "Décompte avant chaque séance",
    },
    affichage: {
      titre: "Affichage",
      theme: "Thème",
      themes: { dark: "Sombre", light: "Clair", auto: "Automatique" },
      unites: "Unités : kilogrammes et centimètres.",
    },
    compte: {
      titre: "Compte",
      email: "Changer d'email",
      emailActuel: (email: string) => `Email actuel : ${email}`,
      nouvelEmail: "Nouvel email",
      emailEnvoye: "Un lien de confirmation a été envoyé au nouvel email.",
      motDePasse: "Changer de mot de passe",
      nouveauMotDePasse: "Nouveau mot de passe",
      motDePasseChange: "Mot de passe changé.",
      deconnexion: "Se déconnecter",
      suppression: "Supprimer mon compte",
      suppressionAvertissement:
        "Toutes tes données (profil, mesures, séances) seront effacées définitivement. Cette action est irréversible.",
      suppressionConfirmer: "Oui, supprimer définitivement",
      suppressionAnnuler: "Garder mon compte",
    },
    confidentialite: {
      titre: "Confidentialité",
      exporter: "Exporter mes données (JSON)",
      exportErreur: "Export impossible pour le moment. Réessaie plus tard.",
      politique: "Politique de confidentialité",
      cgu: "Conditions d'utilisation",
    },
    aPropos: {
      titre: "À propos",
      credits: "Conçu par Adrien, développé avec Claude Code.",
      sources: "Repères scientifiques : OMS 2020, ACSM 2026, NICE. Détails dans docs/SPEC.md.",
    },
  },
} as const;
