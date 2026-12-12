/** Textes que le membre doit accepter pour utiliser l'application. */
export enum TypeDocumentLegal {
  CGU = 'cgu',
  CONFIDENTIALITE = 'confidentialite',
}

/**
 * Un texte légal dans sa version en cours.
 *
 * Format de `contenu` (lu par le mobile, sans module Markdown) :
 *   - une ligne « ## Titre » = intertitre ;
 *   - une ligne « - texte » = élément de liste ;
 *   - les autres lignes, séparées par une ligne vide, = paragraphes.
 *
 * Changer le texte d'un document = augmenter sa `version` : tous les membres
 * devront l'accepter de nouveau (voir `GET /auth/moi`, `documentsAAccepter`).
 */
export interface DocumentLegal {
  type: TypeDocumentLegal;
  version: string;
  titre: string;
  contenu: string;
}
