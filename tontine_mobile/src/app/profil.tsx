import { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Carte } from "@/components/Carte";
import { CarteScoreFiabilite } from "@/components/CarteScoreFiabilite";
import { Squelette } from "@/components/Squelette";
import { Bouton } from "@/components/Bouton";
import { Champ } from "@/components/Champ";
import { ClavierCode } from "@/components/ClavierCode";
import { FeuilleBasse } from "@/components/FeuilleBasse";
import { LigneMenu } from "@/components/LigneMenu";
import { useToast } from "@/components/Toast";
import { theme } from "@/theme";
import {
  LIB_ANNULER,
  LIB_CHANGER_LE_MDP,
  LIB_CHANGER_MON_MDP,
  LIB_CHOISIR_CODE,
  LIB_CODE_DEFINI,
  LIB_CODE_DEMANDE_RETRAIT,
  LIB_CODE_RETRAIT_TITRE,
  LIB_CONFIRMER,
  LIB_CONFIRMER_DECONNEXION,
  LIB_CONFIRMER_MDP_CONTINUER,
  LIB_CONTINUER,
  LIB_CRITERES_MDP,
  LIB_DECONNEXION,
  LIB_DEFINIR_CODE_RETRAIT,
  LIB_ERREUR_CHANGER_MDP,
  LIB_ERREUR_DEFINIR_CODE,
  LIB_MDP_ACTUEL,
  LIB_MDP_MODIFIE,
  LIB_MON_PROFIL,
  LIB_MOT_DE_PASSE,
  LIB_NOUVEAU_MDP,
  LIB_SE_DECONNECTER,
  LIB_VERSION,
} from "@/constants/libelles";
import { VERSION_APP } from "@/constants/app";
import { useAuth } from "@/hooks/useAuth";
import { useChangerPassword, useDefinirCodeRetrait } from "@/hooks/useRequetes";
import { ErreurApi } from "@/api";
import { formaterTelephoneAffichage } from "@/utils/telephone";
import { hapticSucces, hapticErreur, hapticSelection } from "@/utils/haptics";

type FeuilleModeType = "code" | "password" | null;

export default function Profil() {
  const { membre, seDeconnecter } = useAuth();
  const { afficher } = useToast();
  const changerPassword = useChangerPassword();
  const definirCode = useDefinirCodeRetrait();

  const [feuille, setFeuille] = useState<FeuilleModeType>(null);
  const [reinitCode, setReinitCode] = useState(0);
  const [erreurCode, setErreurCode] = useState<string | null>(null);

  // Formulaire changement de password
  const [ancienPwd, setAncienPwd] = useState("");
  const [nouveauPwd, setNouveauPwd] = useState("");
  const [erreurPwd, setErreurPwd] = useState<string | null>(null);

  // Formulaire définition du code (password confirmé + code saisi)
  const [pwdPourCode, setPwdPourCode] = useState("");
  const [etapeCode, setEtapeCode] = useState<"password" | "code">("password");

  const surDeconnexion = () => {
    Alert.alert(
      LIB_DECONNEXION,
      LIB_CONFIRMER_DECONNEXION,
      [
        { text: LIB_ANNULER, style: "cancel" },
        {
          text: LIB_DECONNEXION,
          style: "destructive",
          onPress: async () => {
            hapticSelection();
            await seDeconnecter();
          },
        },
      ],
    );
  };

  const surChangerPassword = async () => {
    if (nouveauPwd.length < 8 || !/[a-zA-Z]/.test(nouveauPwd) || !/\d/.test(nouveauPwd)) {
      setErreurPwd(LIB_CRITERES_MDP);
      hapticErreur();
      return;
    }
    setErreurPwd(null);
    try {
      await changerPassword.mutateAsync({ ancienPassword: ancienPwd, nouveauPassword: nouveauPwd });
      hapticSucces();
      setFeuille(null);
      setAncienPwd("");
      setNouveauPwd("");
      afficher(LIB_MDP_MODIFIE, "succes");
    } catch (e) {
      const msg = e instanceof ErreurApi ? e.message : LIB_ERREUR_CHANGER_MDP;
      setErreurPwd(msg);
      afficher(msg, "erreur");
      hapticErreur();
    }
  };

  const surDefinirCode = async (code: string) => {
    setErreurCode(null);
    try {
      await definirCode.mutateAsync({ password: pwdPourCode, codeRetrait: code });
      hapticSucces();
      setFeuille(null);
      setPwdPourCode("");
      setEtapeCode("password");
      afficher(LIB_CODE_DEFINI, "succes");
    } catch (e) {
      const msg = e instanceof ErreurApi ? e.message : LIB_ERREUR_DEFINIR_CODE;
      setErreurCode(msg);
      setReinitCode((n) => n + 1);
      hapticErreur();
    }
  };

  const ouvrirFeutilleCode = () => {
    setEtapeCode("password");
    setPwdPourCode("");
    setErreurCode(null);
    setFeuille("code");
  };

  return (
    <>
      <SafeAreaView style={styles.racine} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.liste} showsVerticalScrollIndicator={false}>
          <View style={styles.entete}>
            <BandeauRetour titre={LIB_MON_PROFIL} />
          </View>

          {/* Identité */}
          <Carte style={styles.identite}>
            <View style={styles.avatar}>
              <Text style={[theme.typographie.montantMoyen, { color: theme.couleurs.primaireFonce }]}>
                {(membre?.nom?.[0] ?? "?").toUpperCase()}
              </Text>
            </View>
            {membre ? (
              <Text style={[theme.typographie.titre2, { color: theme.couleurs.textePrimaire }]}>{membre.nom}</Text>
            ) : (
              // Membre pas encore chargé (serveur qui se réveille) : il se
              // remplit tout seul dès que le serveur répond.
              <View style={styles.squelettesIdentite}>
                <Squelette width={160} height={20} />
                <Squelette width={130} height={14} />
              </View>
            )}
            {membre?.phone ? (
              <Text style={[theme.typographie.corps2, { color: theme.couleurs.texteSecondaire }]}>
                {formaterTelephoneAffichage(membre.phone, membre.pays)}
              </Text>
            ) : null}
            {membre?.pays ? (
              <Text style={[theme.typographie.legende, { color: theme.couleurs.texteSecondaire }]}>{membre.pays.nom}</Text>
            ) : null}
          </Carte>

          {/* Score de fiabilité (membres seulement : l'admin le voit dans Swagger) */}
          {membre && membre.role !== "admin" ? <CarteScoreFiabilite /> : null}

          {/* Actions : chaque rangée est sa propre carte */}
          <LigneMenu
            icone="keypad-outline"
            libelle={LIB_DEFINIR_CODE_RETRAIT}
            onPress={ouvrirFeutilleCode}
          />
          <LigneMenu
            icone="lock-closed-outline"
            libelle={LIB_CHANGER_MON_MDP}
            onPress={() => {
              setFeuille("password");
              setAncienPwd("");
              setNouveauPwd("");
              setErreurPwd(null);
            }}
          />

          <Bouton libelle={LIB_SE_DECONNECTER} variante="danger" iconeGauche="log-out-outline" onPress={surDeconnexion} style={styles.boutonDeco} />

          <Text style={[theme.typographie.legende, styles.version, { color: theme.couleurs.grisPerdu }]}>
            {LIB_VERSION(VERSION_APP)}
          </Text>
        </ScrollView>
      </SafeAreaView>

      {/* Feuille : changement de mot de passe */}
      <FeuilleBasse visible={feuille === "password"} onClose={() => setFeuille(null)}>
        <Text style={[theme.typographie.titre2, styles.feuilleT]}>{LIB_CHANGER_LE_MDP}</Text>
        <Champ label={LIB_MDP_ACTUEL} motDePasse value={ancienPwd} onChangeText={setAncienPwd} iconeGauche="lock-closed-outline" style={styles.champ} />
        <Champ label={LIB_NOUVEAU_MDP} motDePasse value={nouveauPwd} onChangeText={setNouveauPwd} iconeGauche="lock-open-outline" erreur={erreurPwd} style={styles.champ} />
        <Bouton libelle={LIB_CONFIRMER} chargement={changerPassword.isPending} onPress={surChangerPassword} style={styles.champ} />
      </FeuilleBasse>

      {/* Feuille : définir code de retrait */}
      <FeuilleBasse visible={feuille === "code"} onClose={() => setFeuille(null)}>
        {etapeCode === "password" ? (
          <>
            <Text style={[theme.typographie.titre2, styles.feuilleT]}>{LIB_CODE_RETRAIT_TITRE}</Text>
            <Text style={[theme.typographie.corps2, styles.feuilleS, { color: theme.couleurs.texteSecondaire }]}>
              {LIB_CONFIRMER_MDP_CONTINUER}
            </Text>
            <Champ motDePasse value={pwdPourCode} onChangeText={setPwdPourCode} label={LIB_MOT_DE_PASSE} iconeGauche="lock-closed-outline" style={styles.champ} />
            <Bouton libelle={LIB_CONTINUER} onPress={() => { if (pwdPourCode.length > 0) setEtapeCode("code"); }} style={styles.champ} />
          </>
        ) : (
          <ClavierCode
            longueur={4}
            titre={LIB_CHOISIR_CODE}
            sousTitre={LIB_CODE_DEMANDE_RETRAIT}
            erreur={erreurCode}
            cleReinit={reinitCode}
            onComplet={surDefinirCode}
          />
        )}
      </FeuilleBasse>
    </>
  );
}


const styles = StyleSheet.create({
  racine: {
    flex: 1,
    backgroundColor: theme.couleurs.fond,
  },
  liste: {
    paddingHorizontal: theme.espacements.contenu,
    paddingBottom: 48,
    gap: theme.espacements.interCarte,
  },
  entete: {
    paddingTop: 8,
  },
  identite: {
    alignItems: "center",
    gap: 8,
  },
  squelettesIdentite: {
    alignItems: "center",
    gap: 8,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.couleurs.primaireTresClair,
    alignItems: "center",
    justifyContent: "center",
  },
  boutonDeco: {},
  version: {
    textAlign: "center",
    marginTop: 4,
  },
  feuilleT: {
    color: theme.couleurs.textePrimaire,
    marginBottom: 8,
  },
  feuilleS: {
    marginBottom: 12,
  },
  champ: {
    marginTop: 10,
  },
});
