import { StyleSheet, Text, View } from "react-native";
import { Bouton } from "@/components/Bouton";
import { DefinirCodeRetrait } from "@/components/DefinirCodeRetrait";
import { Ecran } from "@/components/Ecran";
import { Icone } from "@/components/Icone";
import { LIB_CODE_MANQUANT_TEXTE, LIB_CODE_MANQUANT_TITRE, LIB_SE_DECONNECTER } from "@/constants/libelles";
import { useAuth } from "@/hooks/useAuth";
import { theme } from "@/theme";

/**
 * Membre sans code de retrait (inscrit avant que le code soit demandé, ou code
 * effacé par un administrateur). GateNavigation l'amène ici et l'en sort dès
 * que le code est défini.
 */
export default function DefinirCodeRetraitObligatoire() {
  const { seDeconnecter } = useAuth();

  return (
    <Ecran>
      <View style={styles.contenu}>
        <View style={styles.haut}>
          <View style={styles.rond}>
            <Icone nom="keypad-outline" taille={30} couleur={theme.couleurs.primaire} />
          </View>
          <Text style={[theme.typographie.titre, styles.titre]}>{LIB_CODE_MANQUANT_TITRE}</Text>
          <Text style={[theme.typographie.corps2, styles.sousTitre]}>{LIB_CODE_MANQUANT_TEXTE}</Text>
          <DefinirCodeRetrait />
        </View>
        <Bouton libelle={LIB_SE_DECONNECTER} variante="fantome" onPress={() => void seDeconnecter()} />
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  contenu: {
    flex: 1,
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 32,
    paddingBottom: 24,
    justifyContent: "space-between",
    gap: 24,
  },
  haut: {
    gap: theme.espacements.interChamp,
  },
  rond: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.couleurs.primaireTresClair,
    alignItems: "center",
    justifyContent: "center",
  },
  titre: {
    color: theme.couleurs.textePrimaire,
  },
  sousTitre: {
    color: theme.couleurs.texteSecondaire,
  },
});
