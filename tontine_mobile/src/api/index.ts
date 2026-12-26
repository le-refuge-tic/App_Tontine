// Façade de la couche API : toutes les fonctions appellent le vrai serveur.

export * from "./types";
export { ErreurApi, definirRappelSessionPerdue, requete } from "./client";
export {
  getAccessToken,
  getRefreshToken,
  setJetons,
  effacerJetons,
} from "./jetons";

export * as auth from "./auth";
export * as souscriptions from "./souscriptions";
export * as cycles from "./cycles";
export * as portefeuille from "./portefeuille";
export * as tableauBord from "./tableauBord";
export * as transactions from "./transactions";
export * as ecritures from "./ecritures";
export * as notifications from "./notifications";
export * as depots from "./depots";
export * as retraits from "./retraits";
export * as rapport from "./rapport";
export * as epargnes from "./epargnes";
export * as dev from "./dev";
export * as pays from "./pays";
export * as documentsLegaux from "./documentsLegaux";
export * as score from "./score";
export * as kyc from "./kyc";
export * as groupes from "./groupes";
