import { useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import {
  LIB_ONGLET_ACCUEIL,
  LIB_ONGLET_COTISER,
  LIB_ONGLET_PROJETS,
  LIB_ONGLET_RAPPORT,
  LIB_ONGLET_RETIRER,
} from "@/constants/libelles";
import { hapticSelection } from "@/utils/haptics";
import { Icone, type NomIcone } from "./Icone";

// Props effectivement utilisées de BottomTabBarProps (expo-router). Le reste
// (descriptors, emitter) est ignoré : l'écart de largeur est compatible via spread.
interface BarreOngletsProps {
  state: { index: number; routes: { key: string; name: string }[] };
  navigateToTab: (routeKey: string) => void;
  insets: { bottom: number };
}

const ONGLETS: Record<string, { icone: NomIcone; iconeActive: NomIcone; libelle: string }> = {
  index: { icone: "home-outline", iconeActive: "home", libelle: LIB_ONGLET_ACCUEIL },
  cotiser: { icone: "add-circle-outline", iconeActive: "add-circle", libelle: LIB_ONGLET_COTISER },
  projets: { icone: "wallet-outline", iconeActive: "wallet", libelle: LIB_ONGLET_PROJETS },
  retirer: { icone: "arrow-up-circle-outline", iconeActive: "arrow-up-circle", libelle: LIB_ONGLET_RETIRER },
  rapport: { icone: "bar-chart-outline", iconeActive: "bar-chart", libelle: LIB_ONGLET_RAPPORT },
};

/** L'appui et le lever du même doigt ne comptent qu'une fois. */
const DELAI_MEME_APPUI_MS = 1_000;

/** Barre d'onglets fixée au bas de l'écran, sur toute la largeur. */
export function BarreOnglets({ state, navigateToTab, insets }: BarreOngletsProps) {
  const dernierAppui = useRef({ cle: "", le: 0 });
  const ouvrir = (cle: string) => {
    hapticSelection();
    navigateToTab(cle);
  };
  return (
    <View style={[styles.barre, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {state.routes.map((route, index) => {
          const estActif = index === state.index;
          const conf = ONGLETS[route.name] ?? {
            icone: "ellipse-outline" as NomIcone,
            iconeActive: "ellipse" as NomIcone,
            libelle: route.name,
          };
          return (
            <Pressable
              key={route.key}
              // Dès l'appui, sans attendre que le doigt se lève : cette barre ne
              // défile pas et changer d'onglet n'engage à rien. À ne pas faire
              // sur un bouton ou une carte (défilement, paiement par erreur).
              onPressIn={() => {
                if (estActif) return;
                dernierAppui.current = { cle: route.key, le: Date.now() };
                ouvrir(route.key);
              }}
              // Lecteur d'écran : il n'envoie que `onPress`.
              onPress={() => {
                const { cle, le } = dernierAppui.current;
                if (estActif || (cle === route.key && Date.now() - le < DELAI_MEME_APPUI_MS)) return;
                ouvrir(route.key);
              }}
              style={[styles.onglet, estActif && styles.ongletActif]}
              accessibilityRole="button"
              accessibilityState={{ selected: estActif }}
            >
              <Icone
                nom={estActif ? conf.iconeActive : conf.icone}
                taille={22}
                couleur={estActif ? theme.couleurs.primaire : theme.couleurs.texteSecondaire}
              />
              <Text
                style={[
                  estActif ? theme.typographie.badge : theme.typographie.legende2,
                  { color: estActif ? theme.couleurs.primaire : theme.couleurs.texteSecondaire },
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}
              >
                {conf.libelle}
              </Text>
            </Pressable>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Posée par-dessus le contenu : les écrans gardent une marge basse (`paddingBas`).
  barre: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    backgroundColor: theme.couleurs.surface,
    borderTopWidth: 1,
    borderTopColor: theme.couleurs.bordure,
    paddingTop: 8,
    paddingHorizontal: 8,
    gap: 4,
    ...theme.ombres.onglets,
  },
  onglet: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    minHeight: 52,
    borderRadius: theme.rayons.case,
  },
  // Le fond couvre l'icône et le texte ensemble.
  ongletActif: {
    backgroundColor: theme.couleurs.primaireTresClair,
  },
});
