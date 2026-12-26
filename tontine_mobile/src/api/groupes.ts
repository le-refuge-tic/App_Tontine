import { requete } from "./client";
import { urlRetourPaiement } from "@/utils/paiement";
import type {
  ApercuGroupe,
  ApercuRetraitGroupe,
  ApercuVersementGroupe,
  ChoixTours,
  DemandeRetraitEpargne,
  DetailGroupe,
  GroupeAFaire,
  InvitationGroupe,
  MonGroupe,
  NouveauGroupe,
  PaiementDemande,
  ReglesGroupes,
  ResultatDepotEpargne,
} from "./types";
import type { ResultatRetrait } from "./retraits";

/** GET /groupes/regles — tailles, limites et règles à accepter. */
export const obtenirRegles = () => requete<ReglesGroupes>("/groupes/regles");

/** GET /groupes — mes groupes. */
export const listerGroupes = () => requete<MonGroupe[]>("/groupes");

/** GET /groupes/:id — détail (404 si je n'en fais pas partie). */
export const obtenirGroupe = (id: number) => requete<DetailGroupe>(`/groupes/${id}`);

/** POST /groupes/apercu — montants et dates avant de créer ; rien n'est gardé. */
export const apercuGroupe = (groupe: NouveauGroupe) =>
  requete<ApercuGroupe>("/groupes/apercu", { method: "POST", body: { ...groupe } });

/** POST /groupes — crée le groupe. */
export const creerGroupe = (groupe: NouveauGroupe, versionRegles: string) =>
  requete<DetailGroupe>("/groupes", { method: "POST", body: { ...groupe, versionRegles } });

/** POST /groupes/invitation — voir le groupe avant d'y entrer. */
export const voirInvitation = (code: string) =>
  requete<InvitationGroupe>("/groupes/invitation", { method: "POST", body: { code } });

/** POST /groupes/rejoindre — entrer dans le groupe. */
export const rejoindreGroupe = (params: { code: string; mesMains: number; versionRegles: string }) =>
  requete<DetailGroupe>("/groupes/rejoindre", { method: "POST", body: params });

/** POST /groupes/:id/quitter — sortir avant le lancement. */
export const quitterGroupe = (id: number) => requete<void>(`/groupes/${id}/quitter`, { method: "POST" });

/** DELETE /groupes/:id/membres/:membreId — retirer un membre (créateur). */
export const retirerMembre = (id: number, membreId: number) =>
  requete<DetailGroupe>(`/groupes/${id}/membres/${membreId}`, { method: "DELETE" });

/** PATCH /groupes/:id/ordre — proposer l'ordre des tours (créateur). */
export const proposerOrdre = (id: number, ordre: number[]) =>
  requete<DetailGroupe>(`/groupes/${id}/ordre`, { method: "PATCH", body: { ordre } });

/** POST /groupes/:id/accepter-ordre — `ordre` = celui vu à l'écran (409 s'il a changé). */
export const accepterOrdre = (id: number, ordre: number[]) =>
  requete<DetailGroupe>(`/groupes/${id}/accepter-ordre`, { method: "POST", body: { ordre } });

/** POST /groupes/:id/lancer — `dateDepart` seulement si celle prévue est passée. */
export const lancerGroupe = (id: number, dateDepart?: string) =>
  requete<DetailGroupe>(`/groupes/${id}/lancer`, { method: "POST", body: { dateDepart } });

/** POST /groupes/:id/annuler — annuler avant le lancement (créateur). */
export const annulerGroupe = (id: number) => requete<DetailGroupe>(`/groupes/${id}/annuler`, { method: "POST" });

/** GET /groupes/a-faire — ce que mes groupes attendent de moi (accueil). */
export const listerAFaire = () => requete<GroupeAFaire[]>("/groupes/a-faire");

/** POST /groupes/:id/apercu-versement — montant et frais avant de payer ; rien n'est créé. */
export const apercuVersement = (id: number, choix: ChoixTours) =>
  requete<ApercuVersementGroupe>(`/groupes/${id}/apercu-versement`, { method: "POST", body: { ...choix } });

/** POST /groupes/:id/versements — payer des tours, pour moi ou pour un membre (chef). */
export const payerTours = (id: number, choix: ChoixTours, paiement: PaiementDemande) =>
  requete<ResultatDepotEpargne>(`/groupes/${id}/versements`, {
    method: "POST",
    body: { ...choix, urlRetour: urlRetourPaiement(), ...paiement },
  });

/** GET /groupes/:id/apercu-retrait — frais et net d'un retrait. 403 KYC_REQUIS au-delà du plafond. */
export const apercuRetraitGroupe = (id: number, demande: DemandeRetraitEpargne) =>
  requete<ApercuRetraitGroupe>(
    `/groupes/${id}/apercu-retrait?${"total" in demande ? "total=true" : `montant=${demande.montant}`}`,
  );

/** POST /groupes/:id/retraits — retrait vers Mobile Money (jeton du code de retrait). */
export const retirerDuGroupe = (
  id: number,
  demande: DemandeRetraitEpargne,
  jetonRetrait: string,
  moyenPaiementId?: number,
) =>
  requete<ResultatRetrait>(`/groupes/${id}/retraits`, {
    method: "POST",
    body: { ...demande, jetonRetrait, ...(moyenPaiementId === undefined ? {} : { moyenPaiementId }) },
  });
