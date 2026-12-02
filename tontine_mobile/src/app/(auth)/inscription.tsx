import { useState } from "react";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { Ecran } from "@/components/Ecran";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Champ } from "@/components/Champ";
import { Bouton } from "@/components/Bouton";
import { Icone } from "@/components/Icone";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/Toast";
import { theme } from "@/theme";
import {
  LIB_AU_MOINS_8,
  LIB_BIENVENUE_PARMI_NOUS,
  LIB_CREER_MON_COMPTE,
  LIB_CRITERE_8,
  LIB_CRITERE_CHIFFRE,
  LIB_CRITERE_LETTRE,
  LIB_ERREUR_INSCRIPTION,
  LIB_ERREUR_MOT_DE_PASSE,
  LIB_ERREUR_NOM,
  LIB_ERREUR_NUMERO_INVALIDE,
  LIB_ERREUR_TELEPHONE_10,
  LIB_EXEMPLE_NOM,
  LIB_EXEMPLE_TELEPHONE,
  LIB_INSCRIPTION_SOUS_TITRE,
  LIB_MOT_DE_PASSE,
  LIB_NOM_COMPLET,
  LIB_TELEPHONE,
} from "@/constants/libelles";
import { ErreurApi } from "@/api";
import { normaliserTelephonePourEnvoi, validerTelephoneBenin, chiffresLocauxSaisis } from "@/utils/telephone";
import { hapticErreur } from "@/utils/haptics";

export default function Inscription() {
  const { sInscrire } = useAuth();
  const { afficher } = useToast();
  const [nom, setNom] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreurNom, setErreurNom] = useState<string | null>(null);
  const [erreurPhone, setErreurPhone] = useState<string | null>(null);
  const [erreurPassword, setErreurPassword] = useState<string | null>(null);

  const okLong = password.length >= 8;
  const okLettre = /[a-zA-Z]/.test(password);
  const okChiffre = /\d/.test(password);
  const robuste = okLong && okLettre && okChiffre;

  const soumettre = async () => {
    setErreurNom(null);
    setErreurPhone(null);
    setErreurPassword(null);
    if (nom.trim().length < 2) { setErreurNom(LIB_ERREUR_NOM); hapticErreur(); return; }
    if (!validerTelephoneBenin(phone)) { setErreurPhone(LIB_ERREUR_TELEPHONE_10); hapticErreur(); return; }
    const phoneNormalise = normaliserTelephonePourEnvoi(phone);
    if (!phoneNormalise) { setErreurPhone(LIB_ERREUR_NUMERO_INVALIDE); hapticErreur(); return; }
    if (!robuste) { setErreurPassword(LIB_ERREUR_MOT_DE_PASSE); hapticErreur(); return; }

    setEnvoi(true);
    try {
      await sInscrire({ nom: nom.trim(), phone: phoneNormalise, password });
      router.push("/choisir-mise");
    } catch (e) {
      const msg = e instanceof ErreurApi ? e.message : LIB_ERREUR_INSCRIPTION;
      setErreurPhone(msg);
      afficher(msg, "erreur");
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Ecran>
      <View style={styles.contenu}>
        <BandeauRetour titre={LIB_CREER_MON_COMPTE} />
        <View style={styles.formulaire}>
          <Text style={[theme.typographie.titre, styles.titre]}>{LIB_BIENVENUE_PARMI_NOUS}</Text>
          <Text style={[theme.typographie.corps2, styles.sousTitre, { color: theme.couleurs.texteSecondaire }]}>
            {LIB_INSCRIPTION_SOUS_TITRE}
          </Text>

          <Champ label={LIB_NOM_COMPLET} value={nom} onChangeText={setNom} placeholder={LIB_EXEMPLE_NOM} iconeGauche="person-outline" autoCapitalize="words" erreur={erreurNom} />
          <Champ label={LIB_TELEPHONE} prefixe="+229 " clavier="number-pad" maxLength={10} value={phone} onChangeText={(t) => setPhone(chiffresLocauxSaisis(t))} placeholder={LIB_EXEMPLE_TELEPHONE} iconeGauche="call-outline" erreur={erreurPhone} />
          <Champ label={LIB_MOT_DE_PASSE} motDePasse value={password} onChangeText={setPassword} placeholder={LIB_AU_MOINS_8} iconeGauche="lock-closed-outline" erreur={erreurPassword} />

          <View style={styles.criteres}>
            <Critere ok={okLong} texte={LIB_CRITERE_8} />
            <Critere ok={okLettre} texte={LIB_CRITERE_LETTRE} />
            <Critere ok={okChiffre} texte={LIB_CRITERE_CHIFFRE} />
          </View>

          <Bouton libelle={LIB_CREER_MON_COMPTE} chargement={envoi} onPress={soumettre} style={styles.bouton} />
        </View>
      </View>
    </Ecran>
  );
}

function Critere({ ok, texte }: { ok: boolean; texte: string }) {
  return (
    <View style={styles.critere}>
      <Icone nom={ok ? "checkmark-circle" : "ellipse-outline"} taille={16} couleur={ok ? theme.couleurs.succes : theme.couleurs.grisPerdu} />
      <Text style={[theme.typographie.legende, { color: ok ? theme.couleurs.textePrimaire : theme.couleurs.texteSecondaire }]}>{texte}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  contenu: {
    flex: 1,
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 8,
  },
  formulaire: {
    paddingTop: 16,
    gap: theme.espacements.interChamp,
  },
  titre: {
    color: theme.couleurs.textePrimaire,
  },
  sousTitre: {
    marginBottom: 8,
  },
  criteres: {
    flexDirection: "row",
    gap: 16,
    flexWrap: "wrap",
    marginTop: 4,
  },
  critere: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  bouton: {
    marginTop: 8,
  },
});
