import { File } from "expo-file-system";
import { EST_MODE_DEMO } from "@/constants/env";
import { DELAI_ENVOI_KYC_MS } from "@/constants/app";
import { delaiDemo, kycDemo, membreDemo } from "./fixtures";
import { requete } from "./client";
import type { DossierKyc, EtatKycComplet, PhotoKyc } from "./types";

/** GET /kyc/moi — état de ma vérification d'identité et plafond sans KYC. */
export async function obtenirMonKyc(): Promise<EtatKycComplet> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return kycDemo;
  }
  return requete<EtatKycComplet>("/kyc/moi");
}

/**
 * POST /kyc — envoie le dossier (formulaire multipart : champs texte et
 * photos `recto`, `verso` sauf passeport, `selfie`).
 */
export async function envoyerDossierKyc(dossier: DossierKyc): Promise<EtatKycComplet> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    const soumisLe = new Date().toISOString();
    Object.assign(kycDemo, { statut: "en_attente", dossierId: 1, motifRefus: null, soumisLe, decideLe: null });
    membreDemo.kyc = { statut: "en_attente", dossierId: 1, motifRefus: null, soumisLe, decideLe: null };
    return kycDemo;
  }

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
