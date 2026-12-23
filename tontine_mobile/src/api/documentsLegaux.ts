import { requete } from "./client";
import type { DocumentLegal } from "./types";

/**
 * GET /documents-legaux — CGU et politique de confidentialité en vigueur
 * (type, version, titre, contenu). Public (sans jeton) : lu avant l'inscription.
 */
export async function listerDocumentsLegaux(): Promise<DocumentLegal[]> {
  return requete<DocumentLegal[]>("/documents-legaux", { sansAuth: true });
}
