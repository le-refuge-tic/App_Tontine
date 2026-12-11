import type { Pays } from "@/api/types";
import { LIB_CHOISIR_PAYS, LIB_PAYS } from "@/constants/libelles";
import { ChoixDansListe } from "./ChoixDansListe";

interface Props {
  listePays: Pays[];
  pays: Pays;
  onChange: (codePays: string) => void;
}

/** Choix du pays à l'inscription et à la connexion (« Bénin  +229 »). */
export function SelecteurPays({ listePays, pays, onChange }: Props) {
  return (
    <ChoixDansListe
      label={LIB_PAYS}
      titreFeuille={LIB_CHOISIR_PAYS}
      icone="globe-outline"
      options={listePays.map((p) => ({ valeur: p.code, libelle: p.nom, detail: `+${p.indicatif}` }))}
      valeur={pays.code}
      onChange={onChange}
    />
  );
}
