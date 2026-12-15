import { Children, Fragment, type ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { theme } from "@/theme";
import { avecHapticLeger, hapticSelection } from "@/utils/haptics";
import { Carte } from "./Carte";
import { Icone, type NomIcone } from "./Icone";
import { SectionTitre } from "./SectionTitre";

/** Section de la page Paramètres : un titre et ses lignes dans une même carte. */
export function GroupeReglages({ titre, children }: { titre: string; children: ReactNode }) {
  const lignes = Children.toArray(children);
  return (
    <View style={styles.groupe}>
      <SectionTitre titre={titre} />
      <Carte sansPadding>
        {lignes.map((ligne, i) => (
          <Fragment key={i}>
            {i > 0 ? <View style={styles.separateur} /> : null}
            {ligne}
          </Fragment>
        ))}
      </Carte>
    </View>
  );
}

interface PropsLigne {
  icone: NomIcone;
  libelle: string;
  /** Explication sous le libellé. */
  description?: string;
  /** Valeur affichée à droite. */
  valeur?: string;
  /** Rend la ligne cliquable (chevron à droite). */
  onPress?: () => void;
}

/** Ligne d'information, ou ligne cliquable avec `onPress`. */
export function LigneReglage({ icone, libelle, description, valeur, onPress }: PropsLigne) {
  const contenu = (
    <>
      <Icone nom={icone} taille={22} couleur={theme.couleurs.primaire} />
      <Textes libelle={libelle} description={description} />
      {valeur ? (
        <Text style={[theme.typographie.corps2, styles.valeur]} numberOfLines={2}>
          {valeur}
        </Text>
      ) : null}
      {onPress ? <Icone nom="chevron-forward" taille={18} couleur={theme.couleurs.texteInactif} /> : null}
    </>
  );

  if (!onPress) return <View style={styles.ligne}>{contenu}</View>;
  return (
    <Pressable
      onPress={() => avecHapticLeger(onPress)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.ligne, pressed && styles.presse]}
    >
      {contenu}
    </Pressable>
  );
}

interface PropsInterrupteur {
  icone: NomIcone;
  libelle: string;
  description?: string;
  actif: boolean;
  onChange: (actif: boolean) => void;
}

/** Réglage oui/non. */
export function LigneInterrupteur({ icone, libelle, description, actif, onChange }: PropsInterrupteur) {
  return (
    <View style={styles.ligne}>
      <Icone nom={icone} taille={22} couleur={theme.couleurs.primaire} />
      <Textes libelle={libelle} description={description} />
      <Switch
        value={actif}
        onValueChange={(v) => {
          // Après le changement : activer les vibrations se sent, les couper non.
          onChange(v);
          hapticSelection();
        }}
        accessibilityLabel={libelle}
        trackColor={{ false: theme.couleurs.bordureForte, true: theme.couleurs.decision }}
        thumbColor={theme.couleurs.blanc}
      />
    </View>
  );
}

function Textes({ libelle, description }: { libelle: string; description?: string }) {
  return (
    <View style={styles.textes}>
      <Text style={[theme.typographie.corpsMedium, styles.libelle]}>{libelle}</Text>
      {description ? <Text style={[theme.typographie.legende, styles.description]}>{description}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  groupe: {
    gap: 10,
  },
  separateur: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.couleurs.bordure,
    marginLeft: 54,
  },
  ligne: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  presse: {
    opacity: 0.6,
  },
  textes: {
    flex: 1,
    gap: 2,
  },
  libelle: {
    color: theme.couleurs.textePrimaire,
  },
  description: {
    color: theme.couleurs.texteSecondaire,
  },
  valeur: {
    color: theme.couleurs.texteSecondaire,
    flexShrink: 1,
    maxWidth: "50%",
    textAlign: "right",
  },
});
