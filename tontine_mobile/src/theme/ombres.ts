import type { ViewStyle } from "react-native";
import { couleurs } from "./couleurs";

// Ombres rares et légères : une carte se détache du fond par sa bordure, seuls
// les éléments posés au-dessus du reste (message, feuille, onglets) ont une ombre.

export const ombres = {
  /** Élément flottant (message en haut de l'écran). */
  carteElevee: {
    shadowColor: couleurs.primaire,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 6,
  } satisfies ViewStyle,

  onglets: {
    shadowColor: couleurs.primaire,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 8,
  } satisfies ViewStyle,

  feuille: {
    shadowColor: couleurs.primaire,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  } satisfies ViewStyle,
} as const;

export type Ombres = typeof ombres;
