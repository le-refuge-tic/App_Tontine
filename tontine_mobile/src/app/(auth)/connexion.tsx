import { useState } from "react";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ecran } from "@/components/Ecran";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Champ } from "@/components/Champ";
import { Bouton } from "@/components/Bouton";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/Toast";
import { theme } from "@/theme";
import {
  LIB_BON_RETOUR,
  LIB_CONNEXION,
  LIB_CONNEXION_SOUS_TITRE,
  LIB_CREER_UN_COMPTE,
  LIB_ERREUR_CHAMPS_VIDES,
  LIB_ERREUR_CONNEXION,
  LIB_ERREUR_TELEPHONE,
  LIB_EXEMPLE_TELEPHONE,
  LIB_ME_CONNECTER,
  LIB_MOT_DE_PASSE,
  LIB_PAS_DE_COMPTE,
  LIB_TELEPHONE,
  LIB_VOTRE_MOT_DE_PASSE,
} from "@/constants/libelles";
import { ErreurApi } from "@/api";
import { normaliserTelephonePourEnvoi, chiffresLocauxSaisis } from "@/utils/telephone";
import { hapticErreur } from "@/utils/haptics";

export default function Connexion() {
  const { seConnecter } = useAuth();
  const { afficher } = useToast();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreurPhone, setErreurPhone] = useState<string | null>(null);
  const [erreurGlobale, setErreurGlobale] = useState<string | null>(null);

  const soumettre = async () => {
    setErreurPhone(null);
    setErreurGlobale(null);
    const phoneNormalise = normaliserTelephonePourEnvoi(phone);
    if (!phoneNormalise) {
      setErreurPhone(LIB_ERREUR_TELEPHONE);
      hapticErreur();
      return;
    }
    if (!password) {
      setErreurGlobale(LIB_ERREUR_CHAMPS_VIDES);
      hapticErreur();
      return;
    }
    setEnvoi(true);
    try {
      await seConnecter({ phone: phoneNormalise, password });
    } catch (e) {
      const msg = e instanceof ErreurApi ? e.message : LIB_ERREUR_CONNEXION;
      setErreurGlobale(msg);
      afficher(msg, "erreur");
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Ecran>
      <View style={styles.contenu}>
        <BandeauRetour titre={LIB_CONNEXION} />
        <View style={styles.formulaire}>
          <Text style={[theme.typographie.titre, styles.titre]}>{LIB_BON_RETOUR}</Text>
          <Text style={[theme.typographie.corps2, styles.sousTitre, { color: theme.couleurs.texteSecondaire }]}>
            {LIB_CONNEXION_SOUS_TITRE}
          </Text>

          <Champ
            label={LIB_TELEPHONE}
            prefixe="+229 "
            clavier="number-pad"
            maxLength={13}
            value={phone}
            onChangeText={(t) => setPhone(chiffresLocauxSaisis(t))}
            placeholder={LIB_EXEMPLE_TELEPHONE}
            iconeGauche="call-outline"
            erreur={erreurPhone}
          />
          <Champ
            label={LIB_MOT_DE_PASSE}
            motDePasse
            value={password}
            onChangeText={setPassword}
            placeholder={LIB_VOTRE_MOT_DE_PASSE}
            iconeGauche="lock-closed-outline"
            returnKeyType="go"
            onSubmitEditing={soumettre}
            erreur={erreurGlobale}
            style={styles.champ}
          />

          <Bouton libelle={LIB_ME_CONNECTER} chargement={envoi} onPress={soumettre} style={styles.bouton} />

          <View style={styles.lien}>
            <Text style={[theme.typographie.corps2, { color: theme.couleurs.texteSecondaire }]}>{LIB_PAS_DE_COMPTE}</Text>
            <Pressable onPress={() => router.push("/inscription")} hitSlop={12} accessibilityRole="link">
              <Text style={[theme.typographie.corps2Medium, { color: theme.couleurs.primaire }]}>{LIB_CREER_UN_COMPTE}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  contenu: {
    flex: 1,
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 8,
  },
  formulaire: {
    paddingTop: 24,
    gap: theme.espacements.interChamp,
  },
  titre: {
    color: theme.couleurs.textePrimaire,
  },
  sousTitre: {
    marginBottom: 8,
  },
  champ: {},
  bouton: {
    marginTop: 8,
  },
  lien: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
});
