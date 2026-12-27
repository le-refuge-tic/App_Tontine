import { LONGUEUR_CODE_RETRAIT } from "@/utils/codeRetrait";

/**
 * Tous les libellés visibles par l'utilisateur sont définis ici.
 * Pour en changer un, modifiez uniquement ce fichier.
 */

// ── Général ────────────────────────────────────────────────────────────────
export const LIB_AFFICHER = "Afficher";
export const LIB_MASQUER = "Masquer";
export const LIB_FONDS_CAISSE = "Fonds de caisse";

// ── Cotiser ────────────────────────────────────────────────────────────────
export const LIB_JOURS_SELECTIONNES = "Jours sélectionnés";
export const LIB_TOTAL_SELECTION = "Total à payer";
export const LIB_PAYER_TOUT_LE_CYCLE = "Sélectionner tout le reste du cycle";
export const LIB_TOUT_DESELECTIONNER = "Tout désélectionner";

// ── Projets (épargne) ─────────────────────────────────────────────────────
export const LIB_PROJETS = "Cagnottes";
export const LIB_MES_PROJETS = "Mes projets";
export const LIB_MES_GROUPES = "Mes groupes";
export const LIB_NOUVEAU_PROJET = "Nouveau projet";
export const LIB_NOM_PROJET = "Nom du projet";
export const LIB_OBJECTIF = (devise: string) => `Objectif (${devise})`;
export const LIB_OBJECTIF_AIDE = "Choisis le montant que tu veux atteindre";
export const LIB_MONTANT_INITIAL = (devise: string) => `Premier dépôt (${devise})`;
export const LIB_MONTANT_DEPOT = (devise: string) => `Montant à ajouter (${devise})`;
export const LIB_DEPOSER = "Déposer";
export const LIB_MODIFIER_PROJET = "Modifier le projet";
export const LIB_RETIRER_PROJET = "Retirer";
export const LIB_AUCUN_PROJET = "Aucun projet";
export const LIB_AUCUN_PROJET_MSG = "Créez votre premier projet d'épargne.";

export const LIB_STATUT_ACTIF = "Actif";
export const LIB_STATUT_RETIRE = "Retiré";
export const LIB_STATUT_CLOTURE = "Clôturé";

export const LIB_PROGRESSION = "Progression";
export const LIB_OBJECTIF_COURT = "Objectif";
export const LIB_MONTANT_EPARGNE = "Montant épargné";
export const LIB_RESTE_A_ATTEINDRE = "Reste à atteindre";
export const LIB_OBJECTIF_ATTEINT_BADGE = "Objectif atteint";

export const LIB_APERCU_TITRE = "Aperçu du retrait";
export const LIB_APERCU_MENTION = "Estimation, peut évoluer.";
/** Utilisé dans l'aperçu retrait quand l'objectif est atteint. */
export const LIB_APERCU_RETRAIT_ATTEINT = (taux: string) =>
  `Si tu retires maintenant : frais de ${taux} % (objectif atteint)`;
export const LIB_APERCU_RETRAIT_NON_ATTEINT = (taux: string) =>
  `Si tu retires maintenant : pénalité de ${taux} % (objectif non atteint)`;
export const LIB_FRAIS_RETRAIT = "Frais si retrait maintenant";
export const LIB_PENALITE = "Pénalité si retrait maintenant";
export const LIB_TAUX = "Taux applicable";
export const LIB_NET_ESTIME = "Net estimé";
/** Libellé dans le rapport pour une écriture de type pénalité (objectif non atteint). */
export const LIB_PENALITE_RAPPORT = "Pénalité : objectif non atteint";
export const LIB_OBJECTIF_NON_MODIFIABLE = "L'objectif ne peut plus être modifié après un premier dépôt";

export const LIB_PROJET_CREE = "Projet créé";
export const LIB_PROJET_CREE_ZERO = (zero: string) =>
  `Le paiement n'a pas abouti. Votre projet a été créé avec un solde de ${zero}. Vous pouvez y déposer de l'argent dès maintenant.`;
export const LIB_DEPOT_REUSSI = "Dépôt réussi";
export const LIB_MODIF_REUSSIE = "Modifications enregistrées";

// ── Retrait d'un projet ──────────────────────────────────────────────────
export const LIB_RETIRER_DU_PROJET = "Retirer du projet";
export const LIB_SOLDE_PROJET = "Solde du projet";
export const LIB_RETRAIT_PARTIEL = "Retrait partiel";
export const LIB_TOUT_RETIRER = "Tout retirer";
export const LIB_MONTANT_A_RETIRER = "Montant à retirer";
export const LIB_MAX = "Max";
export const LIB_FRAIS_DE_RETRAIT = "Frais de retrait";
export const LIB_TOUT_RETIRER_AVERTISSEMENT =
  "Si tu retires tout, ton projet sera clôturé.";
export const LIB_MONTANT_INVALIDE_PROJET =
  "Montant invalide ou supérieur au solde du projet.";
export const LIB_RETRAIT_NON_REALISABLE =
  "Montant trop faible : la pénalité et les frais dépassent le montant.";
export const LIB_APERCU_INDISPONIBLE = "Aperçu indisponible pour ce montant.";
export const LIB_SAISIR_MONTANT = "Saisis un montant pour voir l'aperçu.";
export const LIB_APERCU_CALCUL = "Calcul de l'aperçu…";
export const LIB_RETOUR_PROJET = "Retour au projet";

// ── Retrait : flux commun (cotisation et projet) ─────────────────────────
export const LIB_RETIRER_VERS = (moyen: string) => `Retirer vers ${moyen}`;
export const LIB_CODE_RETRAIT_TITRE = "Code de retrait";
export const LIB_CODE_RETRAIT_SOUS_TITRE =
  `Saisissez votre code à ${LONGUEUR_CODE_RETRAIT} chiffres pour confirmer.`;
export const LIB_RETRAIT_ERREUR_DEFAUT = "Code incorrect ou retrait impossible.";
export const LIB_RETRAIT_EN_COURS = "Retrait en cours…";
export const LIB_RETRAIT_EN_COURS_MSG = (moyen: string) =>
  `Envoi vers ${moyen}. Patientez.`;
export const LIB_RETRAIT_INITIE = "Retrait initié";
export const LIB_RETRAIT_INITIE_MSG = (moyen: string) =>
  `Les fonds seront envoyés sur ${moyen}.`;
export const LIB_RETRAIT_TIMEOUT = "Retrait en attente de confirmation";
export const LIB_RETRAIT_TIMEOUT_MSG =
  "Votre retrait est en cours de traitement. Revenez vérifier votre solde dans quelques instants.";
export const LIB_RETRAIT_ECHEC = (montant: string) =>
  `Le retrait de ${montant} a échoué.`;
export const LIB_RETRAIT_ECHEC_DEFAUT = "Le retrait a échoué.";
export const LIB_FERMER = "Fermer";
export const LIB_RETOUR = "Retour";

// ── Accueil ──────────────────────────────────────────────────────────────
export const LIB_SALUT_MATIN = "Bonjour";
export const LIB_SALUT_APRES_MIDI = "Bon après-midi";
export const LIB_SALUT_SOIR = "Bonsoir";
export const LIB_PRENOM_DEFAUT = "à toi";
export const LIB_ERREUR_SOLDE = "Impossible de charger votre solde.";
export const LIB_PROCHAINE_ECHEANCE = "Prochaine échéance";
export const LIB_AUJOURDHUI = "Aujourd'hui";
export const LIB_AUCUNE_ECHEANCE = "Aucune échéance à venir";
export const LIB_A_PAYER = "À payer";
export const LIB_PAYER_ECHEANCE = (montant: string) => `Payer l'échéance de ${montant}`;
/** En-tête des calendriers, du lundi au dimanche. */
export const LIB_INITIALES_JOURS = ["L", "M", "M", "J", "V", "S", "D"];
export const LIB_CARNET_DU_MOIS = "Carnet du cycle";
export const LIB_PAS_DE_CYCLE = "Pas de cycle en cours";
export const LIB_PAS_DE_CYCLE_MSG = "Commence un nouveau cycle pour reprendre ta cotisation.";
export const LIB_DU_AU = (debut: string, fin: string) => `Du ${debut} au ${fin}`;
export const LIB_ERREUR_CARNET = "Impossible de charger le carnet.";
export const LIB_DERNIERES_OPERATIONS = "Dernières opérations";
export const LIB_TOUT_VOIR = "Tout voir";
export const LIB_AUCUNE_OPERATION = "Aucune opération";
export const LIB_AUCUNE_OPERATION_MSG = "Vos cotisations apparaîtront ici.";
export const LIB_ERREUR_OPERATIONS = "Impossible de charger les opérations.";
export const LIB_NOTIFICATIONS = "Notifications";
/** Message en haut de l'écran quand plusieurs notifications arrivent d'un coup. */
export const LIB_NOUVELLES_NOTIFICATIONS = (n: number) => `${n} nouvelles notifications. Touche la cloche pour les voir.`;
export const LIB_NOTIFICATIONS_NON_LUES = (n: number) =>
  n > 0 ? `Notifications, ${n} non lue${n > 1 ? "s" : ""}` : "Notifications";
export const LIB_PARAMETRES = "Paramètres";

// ── Retrait de cotisation ────────────────────────────────────────────────
export const LIB_RETIRER = "Retirer";
export const LIB_RETIRER_SOUS_TITRE = "Envoie ton argent sur Mobile Money.";
export const LIB_MONTANT_RETIRABLE = "Montant retirable";
export const LIB_FONDS_CAISSE_DETAIL = (montant: string) => `+ ${montant} de fonds de caisse, gardés par l'app`;
export const LIB_ERREUR_SOLDE_RETRAIT = "Impossible de charger votre solde.";
export const LIB_MONTANT_INVALIDE_COTISATION = "Montant invalide ou supérieur à l'argent de ce cycle.";
// ── Choix du cycle à retirer (décisions du 17-18/12/2026) ─────────────────
export const LIB_CHOISIR_CYCLE_RETRAIT = "De quel cycle retirer ?";
export const LIB_CYCLE_DU_AU_COURT = (debut: string, fin: string) => `Du ${debut} au ${fin}`;
export const LIB_CYCLE_DISPONIBLE = (montant: string) => `${montant} disponibles`;
export const LIB_STATUT_CYCLE_EN_COURS = "En cours";
export const LIB_STATUT_CYCLE_TERMINE = "Terminé";
export const LIB_STATUT_CYCLE_BOUCLE = "Bouclé";
export const LIB_AUCUN_CYCLE_RETIRABLE = "Aucun cycle n'a d'argent à retirer pour le moment.";
export const LIB_ERREUR_CYCLES_RETRAIT = "Impossible de charger tes cycles.";
export const LIB_SEUL_TOUT_RETIRER =
  "Ton cycle en cours n'est pas encore bouclé : tu peux seulement tout retirer.";
export const LIB_RETRAIT_FERME_CYCLE =
  "Après ce retrait, ce cycle sera fermé : ses jours non payés seront perdus. Tu pourras en commencer un nouveau. Un prochain cycle déjà prévu est conservé.";
export const LIB_RETRAIT_VERS_MOYEN = (moyen: string) => `Retrait vers ${moyen}`;
/** Nom générique quand le moyen de paiement n'est pas connu. */
export const LIB_MOBILE_MONEY = "Mobile Money";
export const LIB_RECEVOIR_SUR = "Recevoir l'argent sur";
export const LIB_CHOISIR_MOYEN_RETRAIT = "Où voulez-vous recevoir l'argent ?";
export const LIB_RESUME_RETRAIT = (montant: string) => `Retrait de ${montant}`;
export const LIB_RESUME_RETRAIT_NET = (montant: string, net: string) =>
  `Retrait de ${montant} · tu recevras ≈ ${net}`;
export const LIB_TU_RECEVRAS = "Tu recevras environ";

// ── Projets : liste ──────────────────────────────────────────────────────
export const LIB_PROJETS_SOUS_TITRE = "Seul pour un objectif, ou à plusieurs.";
export const LIB_ERREUR_PROJETS = "Impossible de charger vos projets.";
export const LIB_ERREUR_PROJET = "Impossible de charger ce projet.";
export const LIB_SUR_OBJECTIF = (objectif: string) => `sur ${objectif}`;
export const LIB_OUVRIR_PROJET = (nom: string) => `Ouvrir le projet ${nom}`;

// ── Rapport ──────────────────────────────────────────────────────────────
export const LIB_RAPPORT = "Rapport";
export const LIB_RAPPORT_SOUS_TITRE = "Toutes tes opérations, mois par mois.";
export const LIB_FILTRE_TOUT = "Tout";
export const LIB_FILTRE_COTISATIONS = "Cotisations";
export const LIB_FILTRE_RETRAITS = "Retraits";
export const LIB_MOIS_PRECEDENT = "Mois précédent";
export const LIB_MOIS_SUIVANT = "Mois suivant";
export const LIB_ANNEE_PRECEDENTE = "Année précédente";
export const LIB_ANNEE_SUIVANTE = "Année suivante";
export const LIB_HIER = "Hier";
export const LIB_TOTAL_COTISE = "Cotisé";
export const LIB_TOTAL_RETIRE = "Retiré";
export const LIB_TOTAL_FONDS_VERROUILLE = "Fonds de caisse";
export const LIB_AUCUNE_OPERATION_MOIS = "Aucune opération pour ce mois ou ce filtre.";

// ── Cotiser ──────────────────────────────────────────────────────────────
export const LIB_COTISER = "Cotiser";
export const LIB_COTISER_SOUS_TITRE = "Paie ta mise du jour, un jour en retard ou paie en avance.";
export const LIB_MONTANT_DU_JOUR = "Montant du jour";
export const LIB_TOUCHER_JOURS_A_PAYER = "Touche les jours à payer : en retard ou à venir";
export const LIB_CYCLE_BOUCLE = "Cycle bouclé : tes 31 jours sont payés";
export const LIB_A_JOUR_COTISATIONS = "Vous êtes à jour dans vos cotisations.";
export const LIB_JOUR_DATE = (numero: number, date: string) => `Jour ${numero} — ${date}`;
/** Rappel sous les boutons de paiement et de retrait (sans nom de fournisseur). */
export const LIB_FRAIS_TRANSACTION = "Des frais supplémentaires seront appliqués à la transaction.";
export const LIB_PAYER = "Payer";
export const LIB_PAYER_MONTANT = (montant: string) => `Payer ${montant}`;
export const LIB_PAIEMENT_VALIDER_TELEPHONE = "Validez le paiement sur votre téléphone";
export const LIB_PAIEMENT_VERIFICATION = "Vérification en cours…";
export const LIB_PAIEMENT_REVENIR = "Revenez dans l'app après avoir confirmé le paiement.";
export const LIB_PAIEMENT_ATTENTE_OPERATEUR = "Nous attendons la confirmation de votre opérateur…";
export const LIB_PAYER_AVEC = "Payer avec";
export const LIB_CHOISIR_MOYEN_DEPOT = "Avec quel moyen voulez-vous payer ?";
export const LIB_NUMERO_PAIEMENT = "Numéro qui paie";
export const LIB_NUMERO_PAIEMENT_AIDE =
  "Vous recevrez une demande de paiement sur ce numéro. Validez-la avec votre code Mobile Money.";
export const LIB_ERREUR_NUMERO_PAIEMENT = "Saisissez le numéro Mobile Money qui paie.";
export const LIB_PAIEMENT_DEMANDE_SUR = (numero: string) =>
  `Confirmez la demande de paiement reçue au ${numero} avec votre code Mobile Money.`;
export const LIB_PAIEMENT_REUSSI = "Paiement réussi";
export const LIB_PAIEMENT_TIMEOUT = "Paiement en attente de confirmation";
export const LIB_PAIEMENT_TIMEOUT_MSG =
  "Votre opérateur n'a pas encore confirmé le paiement. Réessayez dans quelques instants.";
export const LIB_ANNULER_DEPOT = "Annuler le dépôt";
export const LIB_ANNULER_DEPOT_TITRE = "Annuler ce dépôt ?";
export const LIB_ANNULER_DEPOT_MESSAGE =
  "Si vous avez déjà validé le paiement sur votre téléphone, votre argent sera quand même ajouté à votre compte.";
export const LIB_CONTINUER_ATTENDRE = "Continuer d'attendre";
export const LIB_DEPOT_ANNULE = "Dépôt annulé.";
export const LIB_ANNULATION_DEJA_PAYE = "Votre paiement était déjà passé : il est bien pris en compte.";
export const LIB_ANNULATION_PAIEMENT_RECU = "Votre paiement a été reçu, il est en cours d'enregistrement.";
export const LIB_ERREUR_ANNULATION = "Impossible d'annuler pour le moment. Réessayez.";
export const LIB_VERIFIER_A_NOUVEAU = "Vérifier à nouveau";
export const LIB_PAIEMENT_ECHEC_DEFAUT = "Le paiement a échoué ou n'a pas été validé.";

// ── Composants communs ───────────────────────────────────────────────────
export const LIB_ONGLET_ACCUEIL = "Accueil";
export const LIB_ONGLET_COTISER = "Cotiser";
export const LIB_ONGLET_PROJETS = "Cagnottes";
export const LIB_ONGLET_RETIRER = "Retirer";
export const LIB_ONGLET_RAPPORT = "Rapport";
export const LIB_SOLDE_COTISE = "Solde cotisé";
export const LIB_JOUR_SUR = (jour: number, total: number) => `Jour ${jour} sur ${total}`;
export const LIB_RETIRABLE = "Retirable";
export const LIB_BLOQUE = "Bloqué";
export const LIB_LEGENDE_PAYE = "Payé";
export const LIB_LEGENDE_A_VENIR = "À venir";
/** Jour passé non payé : payable jusqu'à la fin du cycle, mais le manquement se voit. */
export const LIB_LEGENDE_MANQUE = "Manqué";
export const LIB_LEGENDE_CHOISI = "Choisi";
export const LIB_EFFACER_CHIFFRE = "Effacer le dernier chiffre";
export const LIB_MISE_MINIMALE_ERREUR = (minimum: string) => `La mise minimale est de ${minimum}`;
export const LIB_MISE_MINIMUM = (minimum: string) => `Minimum ${minimum}`;
export const LIB_ERREUR_REGLES_MISE = "Impossible de charger la mise minimale.";
export const LIB_MONTANT_MISE = "Montant de la mise";

// ── Présentation (premier lancement) ─────────────────────────────────────
export const LIB_PRESENTATION_1_TITRE = "Bienvenue sur My Cash";
export const LIB_PRESENTATION_1_TEXTE =
  "Ta tontine dans ta poche : cotise, épargne et suis ton argent où que tu sois.";
export const LIB_PRESENTATION_2_TITRE = "Cotise chaque jour";
export const LIB_PRESENTATION_2_TEXTE =
  "Choisis ta mise et ton jour de départ, puis suis ton carnet jour par jour. Tu peux même payer en avance.";
export const LIB_PRESENTATION_3_TITRE = "Réalise tes projets";
export const LIB_PRESENTATION_3_TEXTE =
  "Crée un projet avec un objectif et mets de l'argent de côté à ton rythme.";
export const LIB_PRESENTATION_4_TITRE = "Simple et sécurisé";
export const LIB_PRESENTATION_4_TEXTE =
  "Paie par Mobile Money. Tes retraits sont protégés par ton code secret.";
export const LIB_PASSER = "Passer";
export const LIB_SUIVANT = "Suivant";
export const LIB_COMMENCER = "Commencer";
export const LIB_ETAPE_PRESENTATION = (etape: number, total: number) => `Étape ${etape} sur ${total}`;
export const LIB_OUTILS_PRESENTATION_TITRE = "Présentation (premier lancement)";
export const LIB_OUTILS_REVOIR_PRESENTATION = "Revoir la présentation";

// ── Bienvenue / connexion / inscription ──────────────────────────────────
export const LIB_ACCROCHE = "Cotisez un peu chaque jour.\nRetrouvez tout à la fin.";
export const LIB_SOUS_ACCROCHE =
  "Une cotisation simple, un solde toujours visible, des retraits sécurisés.";
export const LIB_ATOUT_SIMPLE = "Cotise à ton rythme, où que tu sois";
export const LIB_ATOUT_VISIBLE = "Ton solde et ton carnet toujours à jour";
export const LIB_ATOUT_SECURISE = "Retraits protégés par ton code personnel";
export const LIB_CREER_MON_COMPTE = "Créer mon compte";
export const LIB_ME_CONNECTER = "Me connecter";
export const LIB_CONNEXION = "Connexion";
export const LIB_BON_RETOUR = "Bon retour";
export const LIB_CONNEXION_SOUS_TITRE = "Connectez-vous pour gérer votre cotisation.";
export const LIB_TELEPHONE = "Téléphone";
export const LIB_MOT_DE_PASSE = "Mot de passe";
export const LIB_VOTRE_MOT_DE_PASSE = "Votre mot de passe";
export const LIB_PAS_DE_COMPTE = "Pas encore de compte ? ";
export const LIB_CREER_UN_COMPTE = "Créer un compte";
export const LIB_ERREUR_CHAMPS_VIDES = "Veuillez remplir tous les champs.";
export const LIB_ERREUR_CONNEXION = "Connexion impossible. Réessayez.";
export const LIB_BIENVENUE_PARMI_NOUS = "Bienvenue parmi nous";
export const LIB_INSCRIPTION_SOUS_TITRE = "Quelques informations suffisent pour commencer.";
export const LIB_NOM_COMPLET = "Nom complet";
export const LIB_EXEMPLE_NOM = "Koffi Adjovi";
export const LIB_AU_MOINS_8 = "Au moins 8 caractères";
export const LIB_CRITERE_8 = "8 caractères minimum";
export const LIB_CRITERE_LETTRE = "une lettre";
export const LIB_CRITERE_CHIFFRE = "un chiffre";

// ── Textes légaux (CGU, politique de confidentialité) ──────────────────────
export const LIB_J_ACCEPTE = "J'accepte les ";
export const LIB_CGU_LIEN = "Conditions générales d'utilisation";
export const LIB_ET_LA = " et la ";
export const LIB_CONFIDENTIALITE_LIEN = "Politique de confidentialité";
export const LIB_ERREUR_ACCEPTER_CONDITIONS = "Coche la case pour accepter les conditions.";
export const LIB_ERREUR_DOCUMENTS_LEGAUX = "Impossible de charger les conditions d'utilisation.";
export const LIB_DOCUMENT_INTROUVABLE = "Ce document est introuvable.";
export const LIB_CONDITIONS_MISES_A_JOUR = "Nos conditions ont changé";
export const LIB_CONDITIONS_MISES_A_JOUR_TEXTE =
  "Pour continuer à utiliser l'application, lis et accepte les nouvelles conditions.";
export const LIB_LIRE = "Lire";
export const LIB_ACCEPTER_ET_CONTINUER = "Accepter et continuer";
export const LIB_ERREUR_ACCEPTATION = "L'acceptation n'a pas pu être enregistrée. Réessaie.";
export const LIB_ERREUR_NOM = "Saisissez votre nom complet.";
export const LIB_ERREUR_TELEPHONE_LONGUEUR = (longueur: number) =>
  `Saisissez un numéro à ${longueur} chiffres (sans l'indicatif).`;
export const LIB_PAYS = "Pays";
export const LIB_CHOISIR_PAYS = "Choisissez votre pays";
export const LIB_ERREUR_LISTE_PAYS =
  "Impossible de charger la liste des pays. Vérifiez votre connexion puis réessayez.";
export const LIB_ERREUR_NUMERO_INVALIDE = "Numéro invalide.";
export const LIB_ERREUR_MOT_DE_PASSE =
  "Le mot de passe doit comporter 8 caractères, une lettre et un chiffre.";
export const LIB_ERREUR_INSCRIPTION = "Inscription impossible. Réessayez.";

// ── Choisir ma mise ──────────────────────────────────────────────────────
export const LIB_CHOISIR_MA_MISE = "Choisir ma mise";
export const LIB_COMBIEN_COTISEZ = "Combien cotisez-vous ?";
export const LIB_AJUSTER_PLUS_TARD = "Vous pourrez ajuster plus tard.";
export const LIB_REGULARITE = "Régularité";
export const LIB_REGULARITE_JOUR = "Jour";
export const LIB_REGULARITE_SEMAINE = "Semaine";
export const LIB_REGULARITE_MOIS = "Mois";
export const LIB_A_CHAQUE_PAIEMENT = "À chaque paiement";
export const LIB_FONDS_CAISSE_NON_RENDU = "Fonds de caisse (non rendu)";
export const LIB_VERROUILLE_CHAQUE_CYCLE = "Gardé par l'app, à chaque cycle";
export const LIB_NOTE_31_JOURS =
  "Chaque cycle compte 31 jours de paiement. Les cycles plus courts ont un ou plusieurs jours doublés.";
export const LIB_COMMENCER_COTISATION = "Commencer ma cotisation";
export const LIB_ERREUR_DEMARRER_COTISATION = "Impossible de démarrer la cotisation.";
export const LIB_REESSAYER = "Réessayer";

// ── Dépôt sur un projet ──────────────────────────────────────────────────
export const LIB_EXEMPLE_DEPOT = "2000";
export const LIB_DEPOSER_ARGENT_MONTANT = (montant: string) => `Déposer ${montant}`;
export const LIB_DEPOT_TIMEOUT_MSG =
  "Votre opérateur n'a pas encore confirmé. Revenez vérifier dans la liste.";
export const LIB_ERREUR_MONTANT_ENTIER = "Le montant doit être un entier ≥ 1.";
export const LIB_ERREUR_ID_PROJET = "Identifiant de projet invalide.";

// ── Nouveau projet ───────────────────────────────────────────────────────
export const LIB_EXEMPLE_NOM_PROJET = "Ex. Achat moto";
export const LIB_EXEMPLE_OBJECTIF = "100000";
export const LIB_EXEMPLE_PREMIER_DEPOT = "5000";
export const LIB_CREER_ET_PAYER = "Créer et payer";
export const LIB_CREER_ET_PAYER_MONTANT = (montant: string) => `Créer et payer ${montant}`;
export const LIB_PROJET_TIMEOUT_MSG =
  "Votre opérateur n'a pas encore confirmé. Vérifiez plus tard dans votre liste de projets.";
export const LIB_VOIR_MES_PROJETS = "Voir mes projets";
export const LIB_VOIR_LE_PROJET = "Voir le projet";
export const LIB_ERREUR_NOM_PROJET = "Le nom doit comporter entre 2 et 100 caractères.";
export const LIB_ERREUR_OBJECTIF_OBLIGATOIRE = "L'objectif est obligatoire.";
export const LIB_ERREUR_OBJECTIF_ENTIER = "L'objectif doit être un entier ≥ 1.";

// ── Modifier / paramètres / notifications / démarrage ───────────────────────
export const LIB_ENREGISTRER = "Enregistrer";
export const LIB_ANNULER = "Annuler";
export const LIB_VALIDER = "Valider";
export const LIB_DECONNEXION = "Déconnexion";
export const LIB_CONFIRMER_DECONNEXION = "Voulez-vous vraiment vous déconnecter ?";
export const LIB_SE_DECONNECTER = "Se déconnecter";
export const LIB_MDP_MODIFIE = "Mot de passe modifié avec succès.";
export const LIB_ERREUR_CHANGER_MDP = "Impossible de changer le mot de passe.";
export const LIB_CODE_DEFINI = "Code de retrait enregistré.";
export const LIB_ERREUR_DEFINIR_CODE = "Impossible de définir le code.";
export const LIB_DEFINIR_CODE_RETRAIT = "Changer mon code de retrait";
export const LIB_CHANGER_MON_MDP = "Changer mon mot de passe";
export const LIB_VERSION = (version: string) => `Version ${version}`;
export const LIB_CHANGER_LE_MDP = "Changer le mot de passe";
export const LIB_MDP_ACTUEL = "Mot de passe actuel";
export const LIB_NOUVEAU_MDP = "Nouveau mot de passe";
export const LIB_CONFIRMER = "Confirmer";
export const LIB_CONTINUER = "Continuer";
export const LIB_CONFIRMER_MDP_CONTINUER = "Confirmez votre mot de passe pour continuer.";
export const LIB_CHOISIR_CODE = `Choisissez un code à ${LONGUEUR_CODE_RETRAIT} chiffres`;
export const LIB_CODE_DEMANDE_RETRAIT = "Ce code sera demandé à chaque retrait.";
export const LIB_CONFIRMER_CODE = "Confirmez votre code";
export const LIB_CONFIRMER_CODE_SOUS_TITRE = "Saisissez le même code une deuxième fois.";
export const LIB_CODE_TROP_SIMPLE = "Code trop facile à deviner. Évitez 11111 ou 12345.";
export const LIB_CODES_DIFFERENTS = "Les deux codes sont différents. Recommencez.";
export const LIB_CODE_MANQUANT_TITRE = "Créez votre code de retrait";
export const LIB_CODE_MANQUANT_TEXTE = "Il protège votre argent : il sera demandé à chaque retrait.";
export const LIB_SECTION_COMPTE = "Compte";
export const LIB_MODIFIER_MON_NOM = "Modifier mon nom";
export const LIB_NOM_MODIFIE = "Nom modifié.";
export const LIB_ERREUR_CHANGER_NOM = "Impossible de modifier le nom.";
export const LIB_NUMERO = "Numéro";
export const LIB_MEMBRE_DEPUIS = "Membre depuis";
export const LIB_SECTION_SECURITE = "Sécurité";
export const LIB_AUTRES_APPAREILS = "Déconnecter mes autres appareils";
export const LIB_AUTRES_APPAREILS_DESCRIPTION = "Utile si vous avez perdu un téléphone.";
export const LIB_AUTRES_APPAREILS_CONFIRMER =
  "Ce téléphone reste connecté. Les autres devront se reconnecter, au plus tard dans 15 minutes environ.";
export const LIB_AUTRES_APPAREILS_FAIT = "Vos autres appareils vont être déconnectés.";
export const LIB_ERREUR_AUTRES_APPAREILS = "Impossible de déconnecter les autres appareils.";
export const LIB_DECONNECTER = "Déconnecter";
export const LIB_SECTION_PREFERENCES = "Préférences";
export const LIB_MASQUER_SOLDES_DESCRIPTION = "À l'ouverture de l'application. Touchez l'œil pour les voir.";
export const LIB_VIBRATIONS = "Vibrations";
export const LIB_VIBRATIONS_DESCRIPTION = "Légère vibration quand vous touchez un bouton.";
export const LIB_MOYENS_PREFERES = "Moyens de paiement";
export const LIB_MOYENS_PREFERES_NOTE =
  "Proposés en premier. Si vous en utilisez un autre, c'est lui qui sera proposé la fois suivante.";
export const LIB_MOYEN_PREFERE_DEPOT = "Pour les dépôts";
export const LIB_MOYEN_PREFERE_RETRAIT = "Pour les retraits";
export const LIB_SECTION_AIDE = "Aide et informations";
export const LIB_ERREUR_NOTIFICATIONS = "Impossible de charger les notifications.";
export const LIB_AUCUNE_NOTIFICATION = "Aucune notification";
export const LIB_AUCUNE_NOTIFICATION_MSG = "Vos rappels et confirmations apparaîtront ici.";
export const LIB_ERREUR_RESEAU = "Connexion impossible. Vérifiez votre réseau.";
export const LIB_CHARGEMENT_LONG = "Le chargement prend plus de temps que prévu. Merci de patienter…";
/** Bandeau et écran d'attente pendant le réveil du serveur (Render). */
export const LIB_SERVEUR_REVEIL = "Le serveur se réveille… ça peut prendre jusqu'à une minute.";
/** Données gardées sur le téléphone, affichées en attendant le serveur. */
export const LIB_DONNEES_DU = (date: string) => `Dernière mise à jour : ${date}`;
/** Envoi sans réponse (délai dépassé) : jamais relancé tout seul. */
export const LIB_ERREUR_SERVEUR_REVEIL = "Le serveur se réveille. Réessaie dans quelques secondes.";
export const LIB_ERREUR_SERVEUR_INJOIGNABLE =
  "Impossible de joindre le serveur. Vérifie ta connexion internet, puis réessaie.";
export const LIB_CRITERES_MDP = "8 caractères minimum, une lettre et un chiffre.";
export const LIB_ERREUR_TITRE = "Une erreur est survenue";

// ── Masquage des soldes (accueil) ────────────────────────────────────────
export const LIB_SOLDE_MASQUE_POINTS = "••••••";
/** Devise affichée à côté d'un solde masqué (espace insécable avant). */
export const LIB_SOLDE_MASQUE = "Solde masqué";
export const LIB_AFFICHER_SOLDES = "Afficher les soldes";
export const LIB_MASQUER_SOLDES = "Masquer les soldes";

// ── Aperçu du retrait de cotisation ──────────────────────────────────────
// Rien n'est affiché quand le taux vaut 0 (demande de Pédro du 17/12/2026).
export const LIB_APERCU_COTISATION_PENALITE = (taux: string) =>
  `Si tu retires maintenant, ${taux} % seront retenus : ton cycle n'est pas bouclé.`;
export const LIB_APERCU_COTISATION_RETENUE = (taux: string) => `Une retenue de ${taux} % s'applique à ce retrait.`;
export const LIB_RETRAIT_ARRETE_CYCLE =
  "Ton cycle est bouclé : ce retrait l'arrête, tu pourras en commencer un nouveau.";

// ── Jour de départ et nouveau cycle ──────────────────────────────────────
export const LIB_JOUR_DE_DEPART = "Jour de départ";
export const LIB_CYCLE_IRA_DU_AU = (debut: string, fin: string) =>
  `Ton cycle ira du ${debut} au ${fin} (31 jours de paiement).`;
export const LIB_TON_CYCLE = "Ton cycle";
export const LIB_CYCLE_DEBUT = "Début";
export const LIB_CYCLE_FIN = "Fin";
export const LIB_CYCLE_31_JOURS = "31 jours de paiement";
export const LIB_NOUVEAU_CYCLE = "Nouveau cycle";
export const LIB_COMMENCER_NOUVEAU_CYCLE = "Commencer un nouveau cycle";
export const LIB_LANCER_CYCLE = "Lancer le cycle";
export const LIB_NOUVEAU_CYCLE_SOUS_TITRE =
  "Choisis le jour de départ. Tu peux aussi changer ta mise pour ce cycle.";
export const LIB_GARDER_MA_MISE = (mise: string) => `Garder ma mise (${mise})`;
export const LIB_CHANGER_MA_MISE = "Changer ma mise";
export const LIB_CYCLE_LANCE = "C'est noté : ton nouveau cycle est prévu.";
export const LIB_ERREUR_LANCER_CYCLE = "Impossible de lancer le cycle. Réessaie.";
export const LIB_FIN_CYCLE_PROCHE = (fin: string) => `Ton cycle se termine le ${fin}`;
export const LIB_FIN_CYCLE_PROCHE_MSG = "Veux-tu commencer un nouveau cycle ?";
export const LIB_PROCHAIN_CYCLE_PREVU = (debut: string, fin: string) =>
  `Prochain cycle prévu du ${debut} au ${fin}`;

// ── Rappels (notifications programmées sur le téléphone) ─────────────────
export const LIB_CANAL_RAPPELS = "Rappels de cotisation";
export const LIB_RAPPEL_FIN_CYCLE_TITRE = "Ton cycle se termine bientôt";
export const LIB_RAPPEL_FIN_CYCLE_TEXTE = (fin: string) =>
  `Ton cycle se termine le ${fin}. Veux-tu commencer un nouveau cycle ?`;

// ── Score de fiabilité (« Mon score ») ───────────────────────────────────
const pluriel = (n: number, mot: string) => `${String(n).replace(".", ",")} ${mot}${n >= 2 ? "s" : ""}`;
export const LIB_SCORE_TITRE = "Mon score";
export const LIB_SCORE_SUR_100 = "/ 100";
export const LIB_SCORE_ERREUR = "Impossible de charger ton score.";
export const LIB_SCORE_INDISPONIBLE_MSG = "Le score n'est pas disponible pour ce compte.";
/** Noms vus par le membre (le site admin garde les siens). */
export const LIB_NIVEAUX_SCORE = {
  en_construction: "C'est parti",
  indisponible: "Indisponible",
  a_construire: "En route",
  correct: "Régulier",
  fiable: "Fiable",
  tres_fiable: "Champion",
} as const;
export const LIB_SCORE_PROCHAIN_NIVEAU = (points: number, niveau: string) =>
  `Plus que ${pluriel(points, "point")} pour «\u00A0${niveau}\u00A0»`;
export const LIB_SCORE_NIVEAU_MAX = "Tu es au plus haut niveau. Bravo !";
export const LIB_SCORE_VISE = (score: number) => `Boucle ton premier cycle et vise\u00A0${score}`;
export const LIB_SCORE_NOUVEAU_NIVEAU = "Nouveau niveau !";
export const LIB_SCORE_FELICITATIONS = (niveau: string) => `Bravo, tu passes «\u00A0${niveau}\u00A0»\u00A0!`;
export const LIB_SCORE_SERIE = (jours: number) => (jours >= 2 ? "jours payés d'affilée" : "jour payé d'affilée");
export const LIB_SCORE_SERIE_VIDE = "Paie aujourd'hui pour lancer ta série";
export const LIB_SCORE_OBJECTIF = "points possibles si tu paies tout ce cycle";
export const LIB_SCORE_OBJECTIF_PROCHAIN = "points possibles avec un nouveau cycle tout payé";
export const LIB_SCORE_GAGNER = "Pour gagner des points";
export const LIB_SCORE_ACQUIS = "Acquis";
export const LIB_SCORE_JUSQU_A = (points: number) => `jusqu'à +${String(points).replace(".", ",")}`;
export const LIB_SCORE_ACTIONS = {
  regularite: { titre: "Paie tous tes jours", detail: "Chaque jour payé compte." },
  cycles_boucles: { titre: "Boucle tes cycles", detail: "Un cycle bouclé, c'est 31 jours payés." },
  retraits: { titre: "Garde ton argent jusqu'au bout", detail: "Un retrait avant la fin fait perdre des points pendant un temps." },
  anciennete: { titre: "Reste avec nous", detail: "Tu gagnes un peu chaque mois." },
  projets: { titre: "Réussis un projet", detail: "Atteins l'objectif d'un de tes projets." },
} as const;
export const LIB_SCORE_COMMENT = "Comment ça marche ?";
export const LIB_SCORE_EXPLICATIONS = [
  "Ton score va de 0 à 100. Il montre que l'on peut compter sur toi.",
  "Il regarde tes derniers mois : un mauvais passage finit par s'effacer.",
  "Tes paiements comptent dans le score quand le cycle se termine. Un jour en retard reste payable jusqu'à la fin du cycle.",
] as const;
export const LIB_SCORE_DES = (seuil: number) => (seuil > 0 ? `dès ${pluriel(seuil, "point")}` : "pour commencer");
export const LIB_SCORE_JAUGE = (score: number) => `${score} sur 100`;

// ── Vérification d'identité (KYC) ──────────────────────────────────────────
export const LIB_KYC_TITRE = "Vérifier mon identité";
export const LIB_KYC_LIGNE_PARAMETRES = "Identité";
export const LIB_KYC_INTRO = (plafond: string, jours: number) =>
  `Sans vérification, tu peux retirer jusqu'à ${plafond} sur ${jours} jours. Une fois ton identité vérifiée, il n'y a plus de plafond.`;
export const LIB_KYC_INTRO_SANS_CHIFFRES =
  "Une fois ton identité vérifiée, tu peux faire de gros retraits sans plafond.";
export const LIB_KYC_PROPOSITION =
  "Tu peux le faire maintenant (2 minutes, avec ta pièce d'identité) ou plus tard depuis les Paramètres.";
export const LIB_KYC_ETAPE = (n: number, total: number) => `Étape ${n} sur ${total}`;
export const LIB_KYC_ETAPE_INFOS = "Tes informations";
export const LIB_KYC_ETAPE_PHOTOS = "Tes photos";
export const LIB_KYC_ETAPE_RECAP = "Vérifie avant d'envoyer";

export const LIB_KYC_NOM_COMPLET = "Nom complet (comme sur la pièce)";
export const LIB_KYC_DATE_NAISSANCE = "Date de naissance";
export const LIB_KYC_CHOISIR_DATE = "Choisis ta date";
export const LIB_KYC_CHOISIR_ANNEE = "Année de naissance";
export const LIB_KYC_CHANGER_MOIS = "Changer de mois";
export const LIB_KYC_CHANGER_ANNEE = "Changer d'année";
export const LIB_KYC_ADRESSE = "Adresse (ville, quartier, rue)";
export const LIB_KYC_TYPE_PIECE = "Type de pièce";
export const LIB_KYC_NUMERO_PIECE = "Numéro de la pièce";
export const LIB_KYC_TYPES_PIECE = {
  carte_identite: "Carte d'identité",
  passeport: "Passeport",
  permis_conduire: "Permis de conduire",
  autre: "Autre pièce officielle",
} as const;

export const LIB_KYC_ERREUR_NOM = "Écris ton nom complet (3 caractères au moins).";
export const LIB_KYC_ERREUR_DATE_INCOMPLETE = "Choisis ta date de naissance.";
export const LIB_KYC_ERREUR_DATE = "Cette date n'existe pas.";
export const LIB_KYC_ERREUR_AGE = (age: number) => `Il faut avoir au moins ${age} ans pour vérifier son identité.`;
export const LIB_KYC_ERREUR_ADRESSE = "Écris ton adresse (5 caractères au moins).";
export const LIB_KYC_ERREUR_TYPE_PIECE = "Choisis le type de ta pièce.";
export const LIB_KYC_ERREUR_NUMERO = "Écris le numéro de ta pièce (3 caractères au moins).";
export const LIB_KYC_ERREUR_PHOTOS = "Ajoute toutes les photos demandées.";
export const LIB_KYC_ERREUR_PHOTO_LOURDE = "Cette photo est trop lourde (5 Mo au plus). Reprends-la.";
export const LIB_KYC_ERREUR_PERMISSION_CAMERA =
  "L'application n'a pas accès à l'appareil photo. Autorise-le dans les réglages du téléphone.";
export const LIB_KYC_ERREUR_PERMISSION_PHOTOS =
  "L'application n'a pas accès à tes photos. Autorise-le dans les réglages du téléphone.";
export const LIB_KYC_ERREUR_PHOTO = "Impossible d'ouvrir l'appareil photo. Réessaie.";
export const LIB_KYC_ERREUR_ENVOI = "L'envoi de ton dossier a échoué. Réessaie.";
export const LIB_KYC_ERREUR_CHARGEMENT = "Impossible de charger ta vérification d'identité.";

export const LIB_KYC_PHOTO_RECTO = "Recto de la pièce";
export const LIB_KYC_PHOTO_VERSO = "Verso de la pièce";
export const LIB_KYC_PHOTO_SELFIE = "Selfie";
export const LIB_KYC_AIDE_PIECE =
  "Pose la pièce à plat, bien éclairée, sans reflet. Les 4 coins doivent être visibles.";
export const LIB_KYC_AIDE_SELFIE = "Visage bien visible, sans lunettes de soleil ni casquette.";
export const LIB_KYC_PRENDRE_PHOTO = "Prendre une photo";
export const LIB_KYC_CHOISIR_GALERIE = "Galerie";
export const LIB_KYC_REPRENDRE = "Reprendre";
export const LIB_KYC_PHOTO_AJOUTEE = "Photo ajoutée";

export const LIB_KYC_ENVOYER = "Envoyer mon dossier";
export const LIB_KYC_PLUS_TARD = "Plus tard";
export const LIB_KYC_ENVOYE = "Dossier envoyé";
export const LIB_KYC_CONFIDENTIALITE =
  "Tes photos sont gardées dans un espace privé. Elles servent seulement à vérifier ton identité.";

export const LIB_KYC_EN_ATTENTE_TITRE = "Vérification en cours";
export const LIB_KYC_EN_ATTENTE_MSG = (date: string) =>
  `Dossier envoyé le ${date}. Un administrateur le vérifie : tu recevras une notification.`;
export const LIB_KYC_VERIFIE_TITRE = "Identité vérifiée";
export const LIB_KYC_VERIFIE_MSG = "Tu peux faire tes retraits sans plafond.";
export const LIB_KYC_REFUSE_TITRE = "Dossier refusé";
export const LIB_KYC_MOTIF = (motif: string) => `Motif : ${motif}`;
export const LIB_KYC_REFUSE_MSG = "Corrige ce qui est demandé et renvoie ton dossier.";
export const LIB_KYC_RENVOYER = "Renvoyer un dossier";

export const LIB_KYC_STATUTS = {
  a_faire: "À faire",
  en_attente: "En cours",
  verifie: "Vérifiée",
  refuse: "Refusée",
} as const;

export const LIB_KYC_BANDEAU_A_FAIRE = (plafond: string) => `Vérifie ton identité pour retirer plus de ${plafond}.`;
export const LIB_KYC_BANDEAU_A_FAIRE_SANS_CHIFFRE = "Vérifie ton identité pour retirer sans plafond.";
export const LIB_KYC_BANDEAU_REFUSE = "Corrige ton dossier et renvoie-le pour retirer sans plafond.";
export const LIB_KYC_BANDEAU_EN_ATTENTE = "Un administrateur vérifie ton dossier.";
export const LIB_KYC_BANDEAU_TITRES = {
  a_faire: "Identité non vérifiée",
  en_attente: "Vérification en cours",
  refuse: "Dossier d'identité refusé",
} as const;
export const LIB_KYC_BANDEAU_ACTIONS = {
  a_faire: "Vérifier",
  en_attente: "Voir",
  refuse: "Renvoyer",
} as const;

export const LIB_KYC_REQUIS_TITRE = "Vérification d'identité nécessaire";
export const LIB_KYC_REQUIS_RESTE = (reste: string, jours: number) =>
  `Sans vérification, il te reste ${reste} à retirer sur ${jours} jours glissants.`;
export const LIB_KYC_VOIR_DOSSIER = "Voir mon dossier";

// ── Tontine de groupe ─────────────────────────────────────────────────────
export const LIB_GROUPE_CREER = "Créer";
export const LIB_GROUPE_CREER_TITRE = "Créer un groupe";
export const LIB_GROUPE_REJOINDRE = "Rejoindre";
export const LIB_GROUPE_REJOINDRE_TITRE = "Rejoindre un groupe";
export const LIB_GROUPE_AUCUN = "Aucun groupe";
export const LIB_GROUPE_AUCUN_MSG =
  "À plusieurs, chacun verse la même somme et reçoit la cagnotte à son tour. Crée un groupe ou entre avec un code.";
export const LIB_GROUPE_ERREUR_LISTE = "Impossible de charger tes groupes.";
export const LIB_GROUPE_ERREUR = "Impossible de charger ce groupe.";
export const LIB_GROUPE_ERREUR_REGLES = "Impossible de charger les règles des groupes.";
export const LIB_GROUPE_ERREUR_ACTION = "Action impossible. Vérifie ta connexion et réessaie.";
export const LIB_GROUPE_OUVRIR = (nom: string) => `Ouvrir le groupe ${nom}`;
export const LIB_GROUPE_STATUTS = {
  en_formation: "En préparation",
  lance: "En cours",
  annule: "Annulé",
  termine: "Terminé",
} as const;
export const LIB_GROUPE_RYTHMES = { semaine: "Chaque semaine", mois: "Chaque mois" } as const;
export const LIB_GROUPE_ORDRES = { tirage: "Tirage au sort", choisi: "Je choisis" } as const;
export const LIB_GROUPE_ORDRES_VUS = { tirage: "Tiré au sort au lancement", choisi: "Choisi par le chef" } as const;
export const LIB_GROUPE_ORDRES_AIDE = {
  tirage: "L'app tire l'ordre au sort au lancement.",
  choisi: "Tu ranges les membres, puis chacun doit accepter l'ordre.",
} as const;
export const LIB_GROUPE_MAINS = (n: number) => pluriel(n, "main");
export const LIB_GROUPE_MAINS_PRISES = (prises: number, total: number) => `${prises} sur ${pluriel(total, "main")}`;
export const LIB_GROUPE_PAR_TOUR = "Tu verses à chaque tour";

export const LIB_GROUPE_ETAPE = (n: number, total: number) => `Étape ${n} sur ${total}`;
export const LIB_GROUPE_NOM = "Nom du groupe";
export const LIB_GROUPE_NOM_EXEMPLE = "Ex. Tontine du marché";
export const LIB_GROUPE_NOM_ERREUR = "Le nom doit comporter entre 2 et 60 caractères.";
export const LIB_GROUPE_TAILLE = "Nombre de mains";
export const LIB_GROUPE_TAILLE_AIDE =
  "Une main = une place : elle verse à chaque tour et reçoit la cagnotte une fois.";
export const LIB_GROUPE_COTISATION = "Versement par main, à chaque tour";
export const LIB_GROUPE_COTISATION_EXEMPLE = "Ex. 10 000";
export const LIB_GROUPE_COTISATION_LIMITES = (min: string, max: string) => `Entre ${min} et ${max}.`;
export const LIB_GROUPE_MES_MAINS = "Combien de mains prends-tu ?";
export const LIB_GROUPE_RYTHME = "Rythme des tours";
export const LIB_GROUPE_ORDRE = "Ordre des tours";
export const LIB_GROUPE_DATE = "Date du premier tour";
export const LIB_GROUPE_CAGNOTTE = "Cagnotte complète";
export const LIB_GROUPE_COMMISSION = (taux: string) => `Commission de l'app (${taux}\u00A0%)`;
export const LIB_GROUPE_PREMIER_TOUR = "Premier tour";
export const LIB_GROUPE_DERNIER_TOUR = "Dernier tour";
export const LIB_GROUPE_REGLEMENT = "Règles du groupe";
export const LIB_GROUPE_ACCEPTER_REGLES = "J'ai lu et j'accepte les règles du groupe.";
export const LIB_GROUPE_ACCEPTER_ERREUR = "Accepte les règles pour continuer.";
export const LIB_GROUPE_VALIDER_CREATION = "Créer le groupe";

export const LIB_GROUPE_CODE = "Code d'invitation";
export const LIB_GROUPE_CODE_AIDE = "Demande-le à la personne qui a créé le groupe.";
export const LIB_GROUPE_CODE_ERREUR = "Le code comporte 8 caractères.";
export const LIB_GROUPE_VOIR = "Voir le groupe";
export const LIB_GROUPE_DEJA_MEMBRE = "Tu fais déjà partie de ce groupe.";
export const LIB_GROUPE_COMPLET = "Ce groupe est complet.";
export const LIB_GROUPE_CREE_PAR = "Créé par";
export const LIB_GROUPE_VALIDER_ENTREE = "Entrer dans le groupe";

export const LIB_GROUPE_PARTAGER = "Partager le code";
export const LIB_GROUPE_PARTAGER_AIDE = "Envoie ce code seulement aux personnes en qui tu as confiance.";
export const LIB_GROUPE_MESSAGE_PARTAGE = (nom: string, code: string, app: string) =>
  `Rejoins mon groupe de tontine «\u00A0${nom}\u00A0» sur ${app}.\nCode : ${code}\nDans l'app : ${LIB_PROJETS}, ${LIB_MES_GROUPES}, ${LIB_GROUPE_REJOINDRE}.`;
export const LIB_GROUPE_MEMBRES = "Membres";
export const LIB_GROUPE_CREATEUR = "Chef du groupe";
export const LIB_GROUPE_MOI = (nom: string) => `${nom} (toi)`;
export const LIB_GROUPE_ORDRE_ACCEPTE = "Ordre accepté";
export const LIB_GROUPE_RETIRER = "Retirer";
export const LIB_GROUPE_RETIRER_MEMBRE = (nom: string) => `Retirer ${nom} du groupe`;
export const LIB_GROUPE_RETIRER_MSG = "Sa place redevient libre et l'ordre des tours sera à refaire.";
export const LIB_GROUPE_QUITTER = "Quitter le groupe";
export const LIB_GROUPE_QUITTER_MSG = "Ta place redevient libre pour quelqu'un d'autre.";
export const LIB_GROUPE_ANNULER = "Annuler le groupe";
export const LIB_GROUPE_ANNULER_MSG = "Le groupe sera fermé pour tous ses membres. C'est définitif.";
export const LIB_GROUPE_NON = "Non";
export const LIB_GROUPE_ANNULE_MSG = "Ce groupe a été annulé avant son lancement.";
export const LIB_GROUPE_LANCER = "Lancer le groupe";
export const LIB_GROUPE_LANCER_MSG =
  "L'ordre et les dates seront fixés. Plus personne ne pourra entrer ni sortir jusqu'au dernier tour.";
export const LIB_GROUPE_LANCE = "Groupe lancé";
export const LIB_GROUPE_PRET = "Tout est prêt : tu peux lancer le groupe.";
export const LIB_GROUPE_DATE_PASSEE = "La date prévue est passée : choisis une nouvelle date de départ.";
export const LIB_GROUPE_ATTENTE_LANCEMENT = "Le chef du groupe le lancera quand tout sera prêt.";
export const LIB_GROUPE_CHOISIR_ORDRE = "Choisir l'ordre";
export const LIB_GROUPE_CHANGER_ORDRE = "Changer l'ordre";
export const LIB_GROUPE_ORDRE_AIDE = "Le premier de la liste reçoit la cagnotte en premier. Déplace avec les flèches.";
export const LIB_GROUPE_ENVOYER_ORDRE = "Proposer cet ordre";
export const LIB_GROUPE_ORDRE_ENVOYE = "Ordre proposé aux membres";
export const LIB_GROUPE_ACCEPTER_ORDRE = "J'accepte cet ordre";
export const LIB_GROUPE_ORDRE_A_ACCEPTER = "Regarde ton tour, puis accepte l'ordre pour que le groupe puisse démarrer.";
export const LIB_GROUPE_MONTER = (nom: string) => `Monter ${nom}`;
export const LIB_GROUPE_DESCENDRE = (nom: string) => `Descendre ${nom}`;
export const LIB_GROUPE_TOURS = "Les tours";
export const LIB_GROUPE_TOUR = (n: number) => `Tour ${n}`;
export const LIB_GROUPE_MON_ARGENT = "Mon argent dans le groupe";
export const LIB_GROUPE_DISPONIBLE = "Disponible";
export const LIB_GROUPE_MES_RETARDS = "Mes retards";
export const LIB_GROUPE_TOUR_PASSE = "Passé";
export const LIB_GROUPE_TOUR_PROCHAIN = "Prochain";
export const LIB_GROUPE_RECU = (montant: string) => `Reçu : ${montant}`;
export const LIB_GROUPE_IMPAYES = (noms: string) => `N'a pas payé : ${noms}`;
export const LIB_GROUPE_PAS_ENCORE = (noms: string) => `Pas encore payé : ${noms}`;
export const LIB_GROUPE_PAYE_PAR = (payePar: string, nom: string) => `${payePar} a payé pour ${nom}`;
export const LIB_GROUPE_INVITE_SANS_MISE = "Je viens seulement pour un groupe";
export const LIB_GROUPE_PAYER = "Payer";
export const LIB_GROUPE_PAYER_MONTANT = (montant: string) => `Payer ${montant}`;
export const LIB_GROUPE_PAYER_POUR = (nom: string) => `Payer pour ${nom}`;
export const LIB_GROUPE_PAYER_A_SA_PLACE = "Payer à sa place";
export const LIB_GROUPE_AIDE_NON_REMBOURSEE = (nom: string) =>
  `Tu paies avec ton argent et l'app ne te rembourse pas : arrange-toi avec ${nom}. Ton paiement lui sera signalé.`;
export const LIB_GROUPE_TOURS_A_PAYER = "Tours à payer";
export const LIB_GROUPE_RETARD = "En retard";
export const LIB_GROUPE_PAIEMENT_EN_COURS = "Paiement en cours";
export const LIB_GROUPE_VERSEMENTS = "Versement au groupe";
export const LIB_GROUPE_FRAIS = "Frais de paiement";
export const LIB_GROUPE_VERSEMENT_REUSSI = "Versement réussi !";
export const LIB_GROUPE_RIEN_A_PAYER = "Rien à payer";
export const LIB_GROUPE_RIEN_A_PAYER_MSG = "Tout est à jour.";
export const LIB_GROUPE_RETOUR = "Retour au groupe";
export const LIB_GROUPE_RETIRER_ARGENT = "Retirer mon argent";
export const LIB_GROUPE_RETRAIT_EN_ATTENTE = "Retrait en cours";
export const LIB_GROUPE_MONTANT_TROP_ELEVE = "Ce montant dépasse ton argent disponible dans le groupe.";
export const LIB_GROUPE_ACCUEIL_RETARD = (montant: string) => `${montant} en retard`;
export const LIB_GROUPE_ACCUEIL_TOUR = (date: string, montant: string) => `${montant} à payer le ${date}`;
export const LIB_GROUPE_ACCUEIL_EN_COURS = (n: number) => `Tour ${n} : paiement en cours`;
/** Soldes masqués : sans le montant. */
export const LIB_GROUPE_ACCUEIL_A_RETIRER_MASQUE = "Argent à retirer";
export const LIB_GROUPE_ACCUEIL_A_RETIRER = (montant: string) => `${montant} à retirer`;
