// Constantes globales de l'application.

/** Nom de l'application. TODO(logo) : remplacer le texte par un vrai logo. */
export const NOM_APP = "My Cash";

/** Version affichée dans les paramètres. */
export const VERSION_APP = "1.0.0";

/**
 * Mise proposée à l'ouverture du choix de la mise (relevée à la mise minimale
 * du serveur si celle-ci est plus haute). La mise minimale elle-même vient du
 * serveur (GET /souscriptions/regles) : tout entier >= minimum est accepté.
 */
export const MISE_INITIALE = 500;

/** Pas d'ajustement des boutons +/− du sélecteur de mise. */
export const PAS_MISE = 500;

/** Puces rapides du sélecteur de mise. */
export const PUCES_MISE = [500, 1000, 2500, 5000, 10000] as const;

/** Chaque cycle (mois) compte 31 jours de paiement. */
export const TOTAL_JOURS_CYCLE = 31;

/**
 * Jour de départ d'un cycle : au plus tard ce nombre de jours après
 * aujourd'hui (même limite que le serveur, qui la contrôle de toute façon).
 */
export const DELAI_MAX_DEPART_JOURS = 30;

/** Cycle suivant : départ aussi possible jusqu'à ce nombre de jours après la fin du cycle en cours. */
export const DELAI_APRES_FIN_CYCLE_JOURS = 10;

/** Heure (dans la journée) des rappels « nouveau cycle ? » programmés sur le téléphone. */
export const HEURE_RAPPEL_FIN_CYCLE = 9;

/**
 * Session restaurée sans réussir à charger le membre (serveur endormi, pas de
 * réseau) : premier délai avant de redemander GET /auth/moi (ms), doublé à
 * chaque échec jusqu'au maximum.
 */
export const DELAI_RELANCE_MOI_INITIAL_MS = 3000;
export const DELAI_RELANCE_MOI_MAX_MS = 30000;

/** Vérification des notifications, app au premier plan seulement (ms). */
export const DELAI_SUIVI_NOTIFICATIONS_MS = 30000;

/**
 * Connexion / inscription : attente maximale du membre complet (GET /auth/moi)
 * avant d'ouvrir la session (ms). Au-delà, la session s'ouvre avec le membre
 * incomplet et se complète dès la réponse.
 */
export const DELAI_PROFIL_COMPLET_MS = 8000;

/** Retour au premier plan : délai minimum entre deux rechargements du membre (ms). */
export const DELAI_MIN_RECHARGE_MEMBRE_MS = 60000;

/** Délai maximum d'une requête réseau (ms). */
export const DELAI_TIMEOUT_REQUETE_MS = 20000;

/** Requête sans réponse depuis ce délai : bandeau « le serveur se réveille » (ms). */
export const DELAI_AVANT_REVEIL_MS = 5000;
/** Lecture (GET) sans réponse : relancée pendant ce temps au plus, le temps du réveil de Render (ms). */
export const DELAI_REVEIL_MAX_MS = 90000;
/** Attente entre deux essais d'une lecture pendant le réveil (ms). */
export const DELAI_ENTRE_ESSAIS_REVEIL_MS = 3000;

/** Délai maximum de l'envoi d'un dossier KYC (3 photos, serveur parfois endormi) (ms). */
export const DELAI_ENVOI_KYC_MS = 60000;

/** Taille maximale d'une photo KYC, comme le serveur (5 Mo). */
export const TAILLE_MAX_PHOTO_KYC = 5 * 1024 * 1024;

/** Qualité JPEG des photos KYC (0 à 1) : lisible, et bien sous 5 Mo. */
export const QUALITE_PHOTO_KYC = 0.6;

/** Polling du statut d'une transaction : intervalle (ms). */
export const POLLING_TRANSACTION_INTERVAL_MS = 3000;

/** Polling du statut d'une transaction : durée maximum (ms), ici 2 minutes. */
export const POLLING_TRANSACTION_DUREE_MAX_MS = 120000;

/**
 * Symbole de devise affiché tant que le pays du membre n'est pas connu
 * (avant la première connexion). Ensuite, la devise vient du serveur.
 */
export const DEVISE_PAR_DEFAUT = "FCFA";

/** Attente après la dernière frappe avant de redemander l'aperçu de retrait (ms). */
export const DELAI_APERCU_RETRAIT_MS = 400;

/** Opérations montrées sur l'accueil (le reste est dans le Rapport). */
export const NB_OPERATIONS_ACCUEIL = 5;
