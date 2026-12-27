import { StyleSheet } from "react-native";
import Animated from "react-native-reanimated";
import { APPARITION_SUCCES, COCHE_SUCCES } from "@/constants/animations";
import { theme } from "@/theme";
import { Icone } from "./Icone";

/** Paiement ou retrait réussi : le rond vert grandit, puis la coche arrive. */
export function RondReussite() {
  return (
    <Animated.View entering={APPARITION_SUCCES} style={styles.rond}>
      <Animated.View entering={COCHE_SUCCES}>
        <Icone nom="checkmark" taille={40} couleur={theme.couleurs.blanc} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  rond: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.couleurs.succes,
    alignItems: "center",
    justifyContent: "center",
  },
});
