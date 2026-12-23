import { File } from "expo-file-system";
import { DELAI_ENVOI_KYC_MS } from "@/constants/app";
import { requete } from "./client";
import type { DossierKyc, EtatKycComplet, PhotoKyc } from "./types";

/** GET /kyc/moi — état de ma vérification d'identité et plafond sans KYC. */
export async function obtenirMonKyc(): Promise<EtatKycComplet> {
  return requete<EtatKycComplet>("/kyc/moi");
}

/**
 * POST /kyc — envoie le dossier (formulaire multipart : champs texte et
 * photos `recto`, `verso` sauf passeport, `selfie`).
 */
export async function envoyerDossierKyc(dossier: DossierKyc): Promise<EtatKycComplet> {
  const formulaire = new FormData();
  formulaire.append("nomComplet", dossier.nomComplet);
  formulaire.append("dateNaissance", dossier.dateNaissance);
  formulaire.append("adresse", dossier.adresse);
  formulaire.append("typePiece", dossier.typePiece);
  formulaire.append("numeroPiece", dossier.numeroPiece);
  ajouterPhoto(formulaire, "recto", dossier.recto);
  if (dossier.verso) ajouterPhoto(formulaire, "verso", dossier.verso);
  ajouterPhoto(formulaire, "selfie", dossier.selfie);

  return requete<EtatKycComplet>("/kyc", { method: "POST", body: formulaire, delaiMs: DELAI_ENVOI_KYC_MS });
}

/**
 * Joint une photo par la classe `File` d'expo-file-system. Depuis le SDK 58,
 * `fetch` est celui d'Expo (`expo/fetch`) : il refuse l'ancien format React
 * Native `{ uri, name, type }` (« Unsupported FormDataPart implementation »).
 * Le nom envoyé vient du fichier ; le serveur reconnaît le format au contenu.
 */
function ajouterPhoto(formulaire: FormData, champ: string, photo: PhotoKyc): void {
  formulaire.append(champ, new File(photo.uri));
}
