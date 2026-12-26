import { ErreurApi } from "@/api";
import type { StatutGroupe } from "@/api/types";
import { LIB_GROUPE_ERREUR_ACTION } from "@/constants/libelles";
import { theme } from "@/theme";

export const COULEURS_STATUT_GROUPE: Record<StatutGroupe, string> = {
  en_formation: theme.couleurs.avertissement,
  lance: theme.couleurs.succes,
  termine: theme.couleurs.texteSecondaire,
  annule: theme.couleurs.danger,
};

/** Groupes vivants d'abord, annulés en dernier. */
export const RANG_STATUT_GROUPE: Record<StatutGroupe, number> = { lance: 0, en_formation: 0, termine: 1, annule: 2 };

/** Raison donnée par le serveur, sinon un message général. */
export const messageErreurGroupe = (e: unknown): string =>
  e instanceof ErreurApi ? e.message : LIB_GROUPE_ERREUR_ACTION;
