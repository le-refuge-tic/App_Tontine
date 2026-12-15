import type { ReactElement, ReactNode } from "react";
import { ScrollView, StyleSheet, View, type RefreshControlProps, type ViewStyle } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { theme } from "@/theme";

interface Props {
  children: ReactNode;
  /** En-tête fixe (ex : `BandeauRetour`) : reste visible pendant le défilement. */
  entete?: ReactNode;
  /** Active le défilement vertical (défaut vrai). */
  defilement?: boolean;
  /** Couleur derrière l'heure du téléphone (écran à haut bleu nuit). */
  fondHaut?: string;
  style?: ViewStyle;
  /** Marge interne basse, en plus de la barre de navigation du téléphone (toujours ajoutée). */
  paddingBas?: number;
  /** Tirer pour rafraîchir (uniquement avec `defilement`). */
  refreshControl?: ReactElement<RefreshControlProps>;
}

/** Conteneur d'écran : fond de l'app, safe area haut et bas, défilement optionnel. */
export function Ecran({ children, entete, defilement = true, fondHaut, style, paddingBas = 0, refreshControl }: Props) {
  // Android : l'app passe sous la barre de navigation. Sans cette marge, le bas
  // de la page (souvent un bouton) est caché ou collé au bord.
  const { bottom } = useSafeAreaInsets();
  return (
    <SafeAreaView style={[styles.racine, fondHaut ? { backgroundColor: fondHaut } : null]} edges={["top"]}>
      <View style={[styles.conteneur, style, !defilement && { paddingBottom: bottom }]}>
        {entete ? <View style={styles.entete}>{entete}</View> : null}
        {defilement ? (
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, paddingBottom: paddingBas + bottom }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={refreshControl}
          >
            {children}
          </ScrollView>
        ) : (
          children
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  racine: {
    flex: 1,
    backgroundColor: theme.couleurs.fond,
  },
  conteneur: {
    flex: 1,
    backgroundColor: theme.couleurs.fond,
  },
  entete: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 8,
  },
});
