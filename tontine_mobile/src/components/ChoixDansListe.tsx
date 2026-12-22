import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { hapticSelection } from "@/utils/haptics";
import { FeuilleBasse } from "./FeuilleBasse";
import { Icone, type NomIcone } from "./Icone";

export interface OptionChoix<T extends string | number> {
  valeur: T;
  libelle: string;
  /** Texte secondaire à droite (ex : « +229 »). */
  detail?: string;
}

interface Props<T extends string | number> {
  /** Libellé au-dessus du champ. */
  label: string;
  /** Titre de la feuille de choix. */
  titreFeuille: string;
  /** Icône à gauche (facultative : à omettre dans un champ étroit). */
  icone?: NomIcone;
  options: OptionChoix<T>[];
  valeur: T | null;
  onChange: (valeur: T) => void;
  /** Texte affiché quand rien n'est choisi. */
  placeholder?: string;
  /** Marges réduites, pour plusieurs champs sur une ligne (ex. jour, mois, année). */
  compact?: boolean;
  /** Bordure d'erreur (le message est affiché par le parent). */
  enErreur?: boolean;
  /** Libellé non affiché (gardé pour le lecteur d'écran) : le parent en montre un commun. */
  sansLabel?: boolean;
}

/**
 * Champ de choix dans une liste : ressemble à un `Champ`, s'ouvre en feuille
 * basse. Avec une seule option, il s'affiche sans flèche et ne s'ouvre pas.
 */
export function ChoixDansListe<T extends string | number>({
  label,
  titreFeuille,
  icone,
  options,
  valeur,
  onChange,
  placeholder,
  compact = false,
  enErreur = false,
  sansLabel = false,
}: Props<T>) {
  const [ouvert, setOuvert] = useState(false);
  const c = theme.couleurs;
  const choisie = options.find((o) => o.valeur === valeur) ?? null;
  const plusieurs = options.length > 1;

  const choisir = (v: T) => {
    hapticSelection();
    onChange(v);
    setOuvert(false);
  };

  return (
    <View>
      {sansLabel ? null : (
        <Text style={[theme.typographie.corps2Medium, styles.label, { color: c.texteSecondaire }]}>{label}</Text>
      )}
      <Pressable
        onPress={() => setOuvert(true)}
        disabled={!plusieurs}
        accessibilityRole="button"
        accessibilityLabel={`${label} : ${choisie?.libelle ?? placeholder ?? ""}`}
        style={({ pressed }) => [
          styles.conteneur,
          compact && styles.conteneurCompact,
          enErreur && { borderColor: c.danger },
          { opacity: pressed ? 0.7 : 1 },
        ]}
      >
        {icone ? <Icone nom={icone} taille={20} couleur={c.texteSecondaire} style={styles.icone} /> : null}
        <Text
          style={[theme.typographie.corpsMedium, styles.texte, !choisie && { color: c.texteSecondaire }]}
          numberOfLines={1}
        >
          {choisie?.libelle ?? placeholder ?? ""}
        </Text>
        {choisie?.detail ? (
          <Text style={[theme.typographie.corpsMedium, { color: c.texteSecondaire }]}>{choisie.detail}</Text>
        ) : null}
        {plusieurs ? (
          <Icone
            nom="chevron-down"
            taille={18}
            couleur={c.texteSecondaire}
            style={compact ? styles.chevronCompact : styles.chevron}
          />
        ) : null}
      </Pressable>

      <FeuilleBasse visible={ouvert} onClose={() => setOuvert(false)}>
        <Text style={[theme.typographie.titre2, styles.titreFeuille]}>{titreFeuille}</Text>
        <ScrollView style={styles.liste}>
          {options.map((o) => {
            const actif = o.valeur === valeur;
            return (
              <Pressable
                key={String(o.valeur)}
                onPress={() => choisir(o.valeur)}
                accessibilityRole="radio"
                accessibilityState={{ selected: actif }}
                style={({ pressed }) => [
                  styles.option,
                  actif && { backgroundColor: c.decisionClair },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text style={[theme.typographie.corpsMedium, styles.texte]}>{o.libelle}</Text>
                {o.detail ? <Text style={[theme.typographie.corps2, { color: c.texteSecondaire }]}>{o.detail}</Text> : null}
                {actif ? <Icone nom="checkmark" taille={20} couleur={c.primaire} style={styles.chevron} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </FeuilleBasse>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    marginBottom: 6,
  },
  conteneur: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: theme.couleurs.bordureForte,
    backgroundColor: theme.couleurs.surface,
    borderRadius: theme.rayons.champ,
    paddingHorizontal: 14,
    minHeight: 56,
  },
  conteneurCompact: {
    paddingHorizontal: 10,
  },
  icone: {
    marginRight: 10,
  },
  texte: {
    flex: 1,
    color: theme.couleurs.textePrimaire,
  },
  chevron: {
    marginLeft: 8,
  },
  chevronCompact: {
    marginLeft: 2,
  },
  titreFeuille: {
    color: theme.couleurs.textePrimaire,
    marginBottom: 12,
  },
  liste: {
    maxHeight: 360,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 12,
    borderRadius: theme.rayons.champ,
  },
});
