import { DatePickerDialog, Host } from "@expo/ui/jetpack-compose";
import { StyleSheet } from "react-native";
import { LIB_ANNULER, LIB_VALIDER } from "@/constants/libelles";
import { theme } from "@/theme";
import { datePartiesVersISO } from "@/utils/kyc";
import { ANNEE_MIN_NAISSANCE } from "./CalendrierDateNaissance";
import type { PropsFenetreDateNaissance } from "./FenetreDateNaissance";

/**
 * Calendrier natif d'Android (Material 3) pour la date de naissance. Toucher
 * « mois année » ouvre la liste des années ; le crayon permet d'écrire la date.
 * La langue est celle du téléphone.
 *
 * Sans date choisie, il s'ouvre sur le 31 décembre de l'année la plus récente :
 * « Valider » sans rien choisir est alors refusé par le contrôle de l'âge.
 */
export function FenetreDateNaissance({ visible, valeur, anneeMax, onChoisir, onFermer }: PropsFenetreDateNaissance) {
  if (!visible) return null;
  const c = theme.couleurs;
  const jourInitial = datePartiesVersISO(valeur) ?? `${anneeMax}-12-31`;

  return (
    <Host colorScheme="light" style={styles.hote}>
      <DatePickerDialog
        // Le calendrier d'Android compte en jours UTC (à l'aller comme au retour).
        initialDate={`${jourInitial}T00:00:00.000Z`}
        // Les limites, elles, sont lues à l'heure du téléphone (midi : pas de décalage de jour).
        selectableDates={{ start: new Date(ANNEE_MIN_NAISSANCE, 0, 1, 12), end: new Date(anneeMax, 11, 31, 12) }}
        confirmButtonLabel={LIB_VALIDER}
        dismissButtonLabel={LIB_ANNULER}
        color={c.primaire}
        elementColors={{
          containerColor: c.surface,
          selectedDayContainerColor: c.decision,
          selectedDayContentColor: c.texteSurDecision,
          selectedYearContainerColor: c.decision,
          selectedYearContentColor: c.texteSurDecision,
          currentYearContentColor: c.textePrimaire,
        }}
        onDateSelected={(date) =>
          onChoisir({ jour: date.getUTCDate(), mois: date.getUTCMonth() + 1, annee: date.getUTCFullYear() })
        }
        onDismissRequest={onFermer}
      />
    </Host>
  );
}

const styles = StyleSheet.create({
  // La fenêtre s'affiche par-dessus l'écran : son hôte ne prend aucune place.
  hote: {
    position: "absolute",
    width: 1,
    height: 1,
  },
});
