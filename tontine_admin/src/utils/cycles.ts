import type { CycleRetrait } from "../api/types";
import { STATUTS_CYCLE } from "../constants/libelles";
import { formaterDate } from "./format";

/** « cycle n° 2 » (tableau des transactions). */
export const nomCycle = (cycle: CycleRetrait): string => `cycle n° ${cycle.numero}`;

/**
 * « n° 2, du 1 nov. 2026 au 30 nov. 2026 · terminé » ; un cycle fermé par un
 * retrait avant sa fin : « · fermé le 12 déc. 2026 ». Dates lues sans fuseau.
 */
export function decrireCycle(cycle: CycleRetrait): string {
  const etat = cycle.fermeLe ? `fermé le ${formaterDate(cycle.fermeLe)}` : STATUTS_CYCLE[cycle.statut];
  return `n° ${cycle.numero}, du ${formaterDate(cycle.dateDebut)} au ${formaterDate(cycle.dateFin)} · ${etat}`;
}
