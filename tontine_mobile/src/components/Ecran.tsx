import type { ReactElement, ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, View, type RefreshControlProps, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDefilementVersChamp } from "@/hooks/useDefilementVersChamp";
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

/**
 * Conteneur d'écran : fond de l'app, safe area haut et bas, défilement optionnel.
 * Avec défilement, la page se réduit au-dessus du clavier et le champ choisi reste visible.
 */
export function Ecran({ children, entete, defilement = true, fondHaut, style, paddingBas = 0, refreshControl }: Props) {
  // Android : l'app passe sous la barre de navigation. Sans cette marge, le bas
  // de la page (souvent un bouton) est caché ou collé au bord.
  //
  // Haut : marge du hook, et non `SafeAreaView`, qui ne l'applique qu'après le
  // premier affichage : le contenu descendait d'un coup (écran « réussi »).
  const { top, bottom } = useSafeAreaInsets();
  const versChamp = useDefilementVersChamp();
  return (
    <View style={[styles.racine, { paddingTop: top }, fondHaut ? { backgroundColor: fondHaut } : null]}>
      {defilement ? (
        // Android ne réduit plus la fenêtre à l'ouverture du clavier (bord à bord).
        <KeyboardAvoidingView behavior="padding" style={[styles.conteneur, style]}>
          {entete ? <View style={styles.entete}>{entete}</View> : null}
          <ScrollView
            {...versChamp}
            contentContainerStyle={{ flexGrow: 1, paddingBottom: paddingBas + bottom }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={refreshControl}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <View style={[styles.conteneur, style, { paddingBottom: bottom }]}>
          {entete ? <View style={styles.entete}>{entete}</View> : null}
          {children}
        </View>
      )}
    </View>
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
