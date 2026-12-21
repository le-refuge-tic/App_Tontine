import type { StatutKyc } from "@/api/types";
import { LIB_KYC_STATUTS } from "@/constants/libelles";
import { theme } from "@/theme";
import type { NomIcone } from "./Icone";
import { Pastille } from "./Pastille";

/** Couleurs et icône de chaque statut KYC (aucun orange : réservé à l'action). */
export const APPARENCE_STATUT_KYC: Record<StatutKyc, { couleur: string; fond: string; icone: NomIcone }> = {
  a_faire: { couleur: theme.couleurs.primaire, fond: theme.couleurs.primaireTresClair, icone: "shield-outline" },
  en_attente: { couleur: theme.couleurs.avertissement, fond: theme.couleurs.avertissementClair, icone: "time-outline" },
  verifie: { couleur: theme.couleurs.succes, fond: theme.couleurs.succesClair, icone: "shield-checkmark-outline" },
  refuse: { couleur: theme.couleurs.danger, fond: theme.couleurs.dangerClair, icone: "alert-circle-outline" },
};

/** Étiquette « À faire / En cours / Vérifiée / Refusée ». */
export function PastilleKyc({ statut }: { statut: StatutKyc }) {
  const a = APPARENCE_STATUT_KYC[statut];
  return <Pastille libelle={LIB_KYC_STATUTS[statut]} couleur={a.couleur} fond={a.fond} icone={a.icone} />;
}
