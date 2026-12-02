import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View, Text, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  FadeOutUp,
  SlideInUp,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { theme } from "@/theme";
import { LIB_FERMER } from "@/constants/libelles";
import { Icone, type NomIcone } from "./Icone";

export type TypeToast = "info" | "succes" | "erreur" | "avertissement";

interface ToastItem {
  id: number;
  message: string;
  type: TypeToast;
}

interface ContexteToast {
  afficher: (message: string, type?: TypeToast) => void;
}

const ToastContext = createContext<ContexteToast | null>(null);

/** Durée d'affichage avant disparition automatique (ms). */
const DUREE_TOAST_MS = 4200;
/** Nombre maximal de toasts empilés à l'écran. */
const MAX_TOASTS = 3;

const STYLE_TYPE: Record<TypeToast, { couleur: string; fond: string; icone: NomIcone }> = {
  info: { couleur: theme.couleurs.primaire, fond: theme.couleurs.primaireTresClair, icone: "information-circle" },
  succes: { couleur: theme.couleurs.succes, fond: theme.couleurs.primaireTresClair, icone: "checkmark-circle" },
  erreur: { couleur: theme.couleurs.danger, fond: `${theme.couleurs.danger}1A`, icone: "alert-circle" },
  avertissement: { couleur: theme.couleurs.avertissement, fond: theme.couleurs.orClair, icone: "warning" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const insets = useSafeAreaInsets();

  const retirer = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const afficher = useCallback(
    (message: string, type: TypeToast = "info") => {
      const id = Date.now() + Math.random();
      // Pas de doublon : le même message déjà visible n'est pas réaffiché.
      setToasts((t) => (t.some((x) => x.message === message) ? t : [...t, { id, message, type }].slice(-MAX_TOASTS)));
      setTimeout(() => retirer(id), DUREE_TOAST_MS);
    },
    [retirer],
  );

  const valeur = useMemo(() => ({ afficher }), [afficher]);

  return (
    <ToastContext.Provider value={valeur}>
      {children}
      <View style={[styles.conteneur, { top: insets.top + 8 }]} pointerEvents="box-none">
        {toasts.map((t) => (
          <Animated.View
            key={t.id}
            entering={SlideInUp.springify().damping(18)}
            exiting={FadeOutUp.duration(200)}
            style={styles.enveloppe}
          >
            <ToastElement toast={t} onFermer={() => retirer(t.id)} />
          </Animated.View>
        ))}
      </View>
    </ToastContext.Provider>
  );
}

/** Un toast : pastille d'icône colorée, message, bouton fermer. Léger tremblement pour une erreur. */
function ToastElement({ toast, onFermer }: { toast: ToastItem; onFermer: () => void }) {
  const decalage = useSharedValue(0);
  const { couleur, fond, icone } = STYLE_TYPE[toast.type];

  useEffect(() => {
    if (toast.type !== "erreur") return;
    const amplitude = 5;
    const duree = 50;
    decalage.set(
      withSequence(
        withTiming(amplitude, { duration: duree }),
        withTiming(-amplitude, { duration: duree }),
        withTiming(amplitude / 2, { duration: duree }),
        withTiming(0, { duration: duree }),
      ),
    );
  }, [decalage, toast.type]);

  const anim = useAnimatedStyle(() => ({ transform: [{ translateX: decalage.value }] }));

  return (
    <Animated.View
      style={[styles.toast, anim]}
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
    >
      <View style={[styles.pastille, { backgroundColor: fond }]}>
        <Icone nom={icone} taille={22} couleur={couleur} />
      </View>
      <Text style={[theme.typographie.corps2Medium, styles.texte]} maxFontSizeMultiplier={1.3}>
        {toast.message}
      </Text>
      <Pressable
        onPress={onFermer}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={LIB_FERMER}
        style={({ pressed }) => [styles.fermer, pressed && styles.presse]}
      >
        <Icone nom="close" taille={18} couleur={theme.couleurs.texteSecondaire} />
      </Pressable>
    </Animated.View>
  );
}

export function useToast(): ContexteToast {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast doit être utilisé dans un ToastProvider");
  return ctx;
}

const styles = StyleSheet.create({
  conteneur: {
    position: "absolute",
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    gap: 8,
    zIndex: 999,
    elevation: 999,
  },
  // Largeur explicite : sans elle le toast se réduisait à son icône.
  enveloppe: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: theme.couleurs.surface,
    borderRadius: 18,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 8,
    borderWidth: 1,
    borderColor: theme.couleurs.bordure,
    ...theme.ombres.carteElevee,
  },
  pastille: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  texte: {
    color: theme.couleurs.textePrimaire,
    flex: 1,
    minWidth: 0,
  },
  fermer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  presse: {
    backgroundColor: theme.couleurs.fond,
  },
});
