import { StyleSheet, Text, View } from "react-native";
import {
  LIB_KYC_ANNEE,
  LIB_KYC_CHOISIR_ANNEE,
  LIB_KYC_CHOISIR_JOUR,
  LIB_KYC_CHOISIR_MOIS,
  LIB_KYC_JOUR,
  LIB_KYC_MOIS,
} from "@/constants/libelles";
import { theme } from "@/theme";
import { MOIS_LONGS } from "@/utils/dates";
import type { DateEnParties } from "@/utils/kyc";
import { ChoixDansListe, type OptionChoix } from "./ChoixDansListe";

/** Année la plus ancienne proposée. */
const ANNEE_MIN = 1900;

const OPTIONS_JOURS: OptionChoix<number>[] = Array.from({ length: 31 }, (_, i) => ({
  valeur: i + 1,
  libelle: String(i + 1),
}));

const OPTIONS_MOIS: OptionChoix<number>[] = MOIS_LONGS.map((nom, i) => ({ valeur: i + 1, libelle: nom }));

interface Props {
  label: string;
  valeur: DateEnParties;
  onChange: (valeur: DateEnParties) => void;
  /** Année la plus récente proposée (ex. année en cours − âge minimum). */
  anneeMax: number;
  erreur?: string;
}

/**
 * Date de naissance en trois listes : jour, mois (en toutes lettres), année
 * (de la plus récente à la plus ancienne). Une date impossible (31 février)
 * se choisit quand même : le parent la refuse à la validation.
 */
export function ChoixDateNaissance({ label, valeur, onChange, anneeMax, erreur }: Props) {
  const c = theme.couleurs;
  const optionsAnnees: OptionChoix<number>[] = Array.from({ length: Math.max(anneeMax - ANNEE_MIN + 1, 1) }, (_, i) => ({
    valeur: anneeMax - i,
    libelle: String(anneeMax - i),
  }));

  return (
    <View>
      <Text style={[theme.typographie.corps2Medium, styles.label, { color: c.texteSecondaire }]}>{label}</Text>
      <View style={styles.ligne}>
        <View style={styles.jour}>
          <ChoixDansListe
            label={`${label} : ${LIB_KYC_JOUR}`}
            titreFeuille={LIB_KYC_CHOISIR_JOUR}
            options={OPTIONS_JOURS}
            valeur={valeur.jour}
            onChange={(jour) => onChange({ ...valeur, jour })}
            placeholder={LIB_KYC_JOUR}
            sansLabel
            compact
            enErreur={!!erreur}
          />
        </View>
        <View style={styles.mois}>
          <ChoixDansListe
            label={`${label} : ${LIB_KYC_MOIS}`}
            titreFeuille={LIB_KYC_CHOISIR_MOIS}
            options={OPTIONS_MOIS}
            valeur={valeur.mois}
            onChange={(mois) => onChange({ ...valeur, mois })}
            placeholder={LIB_KYC_MOIS}
            sansLabel
            compact
            enErreur={!!erreur}
          />
        </View>
        <View style={styles.annee}>
          <ChoixDansListe
            label={`${label} : ${LIB_KYC_ANNEE}`}
            titreFeuille={LIB_KYC_CHOISIR_ANNEE}
            options={optionsAnnees}
            valeur={valeur.annee}
            onChange={(annee) => onChange({ ...valeur, annee })}
            placeholder={LIB_KYC_ANNEE}
            sansLabel
            compact
            enErreur={!!erreur}
          />
        </View>
      </View>
      {erreur ? <Text style={[theme.typographie.legende, styles.erreur, { color: c.danger }]}>{erreur}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    marginBottom: 6,
  },
  ligne: {
    flexDirection: "row",
    gap: 8,
  },
  jour: {
    flex: 1,
  },
  mois: {
    flex: 1.8,
  },
  annee: {
    flex: 1.3,
  },
  erreur: {
    marginTop: 6,
  },
});
