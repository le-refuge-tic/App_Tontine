import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ErreurApi } from "@/api";
import {
  LIB_CODE_DEFINI,
  LIB_CONFIRMER_MDP_CONTINUER,
  LIB_CONTINUER,
  LIB_ERREUR_DEFINIR_CODE,
  LIB_MOT_DE_PASSE,
} from "@/constants/libelles";
import { useDefinirCodeRetrait, useVerifierPassword } from "@/hooks/useRequetes";
import { theme } from "@/theme";
import { hapticErreur, hapticSucces } from "@/utils/haptics";
import { Bouton } from "./Bouton";
import { Champ } from "./Champ";
import { ChoixCodeRetrait } from "./ChoixCodeRetrait";
import { useToast } from "./Toast";

/**
 * Définir ou changer son code de retrait : mot de passe, puis nouveau code
 * saisi deux fois. Utilisé par la page Paramètres et par l'écran imposé aux
 * membres sans code. Le mot de passe est vérifié avant de passer au code, puis
 * de nouveau à l'envoi (une erreur ramène alors à la première étape).
 */
export function DefinirCodeRetrait({ onTermine }: { onTermine?: () => void }) {
  const definir = useDefinirCodeRetrait();
  const verifier = useVerifierPassword();
  const { afficher } = useToast();
  const [password, setPassword] = useState("");
  const [etape, setEtape] = useState<"password" | "code">("password");
  const [erreur, setErreur] = useState<string | null>(null);

  const continuer = async () => {
    if (password.length === 0 || verifier.isPending) return;
    setErreur(null);
    try {
      await verifier.mutateAsync(password);
      setEtape("code");
    } catch (e) {
      setErreur(e instanceof ErreurApi ? e.message : LIB_ERREUR_DEFINIR_CODE);
      hapticErreur();
    }
  };

  const enregistrer = async (code: string) => {
    try {
      await definir.mutateAsync({ password, codeRetrait: code });
      hapticSucces();
      afficher(LIB_CODE_DEFINI, "succes");
      onTermine?.();
    } catch (e) {
      setErreur(e instanceof ErreurApi ? e.message : LIB_ERREUR_DEFINIR_CODE);
      setEtape("password");
      hapticErreur();
    }
  };

  if (etape === "code") return <ChoixCodeRetrait onValide={enregistrer} enCours={definir.isPending} />;

  return (
    <View style={styles.formulaire}>
      <Text style={[theme.typographie.corps2, styles.consigne]}>{LIB_CONFIRMER_MDP_CONTINUER}</Text>
      <Champ
        motDePasse
        label={LIB_MOT_DE_PASSE}
        value={password}
        onChangeText={setPassword}
        iconeGauche="lock-closed-outline"
        erreur={erreur}
        onSubmitEditing={() => void continuer()}
      />
      <Bouton libelle={LIB_CONTINUER} chargement={verifier.isPending} desactive={password.length === 0} onPress={() => void continuer()} />
    </View>
  );
}

const styles = StyleSheet.create({
  formulaire: {
    gap: 12,
  },
  consigne: {
    color: theme.couleurs.texteSecondaire,
  },
});
