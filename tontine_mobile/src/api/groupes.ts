import { requete } from "./client";
import type { ApercuGroupe, DetailGroupe, InvitationGroupe, MonGroupe, NouveauGroupe, ReglesGroupes } from "./types";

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
