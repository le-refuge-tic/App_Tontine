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
  LIB_ERREUR_TELEPHONE_LONGUEUR,
  LIB_ME_CONNECTER,
  LIB_MOT_DE_PASSE,
  LIB_PAS_DE_COMPTE,
  LIB_VOTRE_MOT_DE_PASSE,
} from "@/constants/libelles";
import { ErreurApi } from "@/api";
import { ChampsPaysTelephone } from "@/components/ChampsPaysTelephone";
import { useChoixPays } from "@/hooks/useChoixPays";
import { normaliserTelephonePourEnvoi } from "@/utils/telephone";
import { hapticErreur } from "@/utils/haptics";

export default function Connexion() {
  const { seConnecter } = useAuth();
  const { afficher } = useToast();
  const choixPays = useChoixPays();
  const pays = choixPays.paysChoisi;
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreurPhone, setErreurPhone] = useState<string | null>(null);
  const [erreurGlobale, setErreurGlobale] = useState<string | null>(null);

  const soumettre = async () => {
    setErreurPhone(null);
    setErreurGlobale(null);
    if (!pays) return; // Liste des pays pas encore chargée.
    const phoneNormalise = normaliserTelephonePourEnvoi(phone, pays);
    if (!phoneNormalise) {
      setErreurPhone(LIB_ERREUR_TELEPHONE_LONGUEUR(pays.longueurNumero));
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
      await seConnecter({ phone: phoneNormalise, password, pays });
    } catch (e) {
      const msg = e instanceof ErreurApi ? e.message : LIB_ERREUR_CONNEXION;
      setErreurGlobale(msg);
      afficher(msg, "erreur");
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Ecran paddingBas={24} entete={<BandeauRetour titre={LIB_CONNEXION} />}>
      <View style={styles.contenu}>
        <View style={styles.formulaire}>
          <Text style={[theme.typographie.titre, styles.titre]}>{LIB_BON_RETOUR}</Text>
          <Text style={[theme.typographie.corps2, styles.sousTitre, { color: theme.couleurs.texteSecondaire }]}>
            {LIB_CONNEXION_SOUS_TITRE}
          </Text>

          <ChampsPaysTelephone choix={choixPays} phone={phone} onChangePhone={setPhone} erreurPhone={erreurPhone} />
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

          <Bouton libelle={LIB_ME_CONNECTER} chargement={envoi} desactive={!pays} onPress={soumettre} style={styles.bouton} />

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
