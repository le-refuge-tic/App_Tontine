import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, FadeIn } from "react-native-reanimated";
import { Ecran } from "@/components/Ecran";
import { BarreEtatClaire } from "@/components/BarreEtatClaire";
import { Logo } from "@/components/Logo";
import { Bouton } from "@/components/Bouton";
import { Icone, type NomIcone } from "@/components/Icone";
import { theme } from "@/theme";
import {
  LIB_ACCROCHE,
  LIB_ATOUT_SECURISE,
  LIB_ATOUT_SIMPLE,
  LIB_ATOUT_VISIBLE,
  LIB_CREER_MON_COMPTE,
  LIB_ME_CONNECTER,
  LIB_SOUS_ACCROCHE,
} from "@/constants/libelles";

const ATOUTS: { icone: NomIcone; texte: string }[] = [
  { icone: "time-outline", texte: LIB_ATOUT_SIMPLE },
  { icone: "eye-outline", texte: LIB_ATOUT_VISIBLE },
  { icone: "shield-checkmark-outline", texte: LIB_ATOUT_SECURISE },
];

export default function Bienvenue() {
  return (
    <Ecran fondHaut={theme.couleurs.primaire}>
      <BarreEtatClaire />
      <View style={styles.contenu}>
        <Animated.View entering={FadeIn.duration(500)} style={styles.haut}>
          <Logo surFonce />
        </Animated.View>

        <View style={styles.bas}>
          <Animated.View entering={FadeInDown.duration(400).delay(100)}>
            <Text style={[theme.typographie.titre, styles.accroche]} accessibilityRole="header">
              {LIB_ACCROCHE}
            </Text>
            <Text style={[theme.typographie.corps2, styles.sousAccroche]}>{LIB_SOUS_ACCROCHE}</Text>
          </Animated.View>

          <View style={styles.atouts}>
            {ATOUTS.map((a, i) => (
              <Animated.View key={a.texte} entering={FadeInDown.duration(400).delay(200 + i * 80)} style={styles.atout}>
                <View style={styles.atoutIcone}>
                  <Icone nom={a.icone} taille={18} couleur={theme.couleurs.primaire} />
                </View>
                <Text style={[theme.typographie.corps2Medium, styles.atoutTexte]}>{a.texte}</Text>
              </Animated.View>
            ))}
          </View>

          <Animated.View entering={FadeInDown.duration(400).delay(480)} style={styles.boutons}>
            <Bouton
              libelle={LIB_CREER_MON_COMPTE}
              onPress={() => router.push("/inscription")}
            />
            <Bouton
              libelle={LIB_ME_CONNECTER}
              variante="secondaire"
              iconeDroite="arrow-forward-outline"
              onPress={() => router.push("/connexion")}
            />
          </Animated.View>
        </View>
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  contenu: {
    flex: 1,
  },
  // Haut bleu nuit avec le logo, prend toute la place laissée par le texte.
  haut: {
    flexGrow: 1,
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.couleurs.primaire,
    borderBottomLeftRadius: theme.rayons.feuille,
    borderBottomRightRadius: theme.rayons.feuille,
    paddingVertical: 32,
  },
  bas: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 28,
    paddingBottom: 24,
    gap: 20,
  },
  accroche: {
    color: theme.couleurs.textePrimaire,
  },
  sousAccroche: {
    color: theme.couleurs.texteSecondaire,
    marginTop: 8,
  },
  atouts: {
    gap: 12,
  },
  atout: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  atoutIcone: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.couleurs.primaireTresClair,
    alignItems: "center",
    justifyContent: "center",
  },
  atoutTexte: {
    color: theme.couleurs.textePrimaire,
    flex: 1,
    minWidth: 0,
  },
  boutons: {
    gap: 12,
  },
});
