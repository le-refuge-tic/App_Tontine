import { useEffect, useState } from "react";
import { BackHandler, StyleSheet, Text, View } from "react-native";
import { Ecran } from "@/components/Ecran";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Champ } from "@/components/Champ";
import { Bouton } from "@/components/Bouton";
import { Icone } from "@/components/Icone";
import { AcceptationConditions } from "@/components/AcceptationConditions";
import { ChoixCodeRetrait } from "@/components/ChoixCodeRetrait";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/Toast";
import { theme } from "@/theme";
import {
  LIB_AU_MOINS_8,
  LIB_BIENVENUE_PARMI_NOUS,
  LIB_CODE_RETRAIT_TITRE,
  LIB_CONTINUER,
  LIB_CREER_MON_COMPTE,
  LIB_CRITERE_8,
  LIB_CRITERE_CHIFFRE,
  LIB_CRITERE_LETTRE,
  LIB_ERREUR_DOCUMENTS_LEGAUX,
  LIB_ERREUR_INSCRIPTION,
  LIB_ERREUR_MOT_DE_PASSE,
  LIB_ERREUR_NOM,
  LIB_ERREUR_NUMERO_INVALIDE,
  LIB_ERREUR_TELEPHONE_LONGUEUR,
  LIB_EXEMPLE_NOM,
  LIB_INSCRIPTION_SOUS_TITRE,
  LIB_MOT_DE_PASSE,
  LIB_NOM_COMPLET,
} from "@/constants/libelles";
import { auth, ErreurApi } from "@/api";
import { ChampsPaysTelephone } from "@/components/ChampsPaysTelephone";
import { useChoixPays } from "@/hooks/useChoixPays";
import { useDocumentsLegaux, versionsDesDocuments } from "@/hooks/useRequetes";
import { normaliserTelephonePourEnvoi, validerTelephone } from "@/utils/telephone";
import { hapticErreur } from "@/utils/haptics";

export default function Inscription() {
  const { sInscrire } = useAuth();
  const { afficher } = useToast();
  const choixPays = useChoixPays();
  const pays = choixPays.paysChoisi;
  const [nom, setNom] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [etape, setEtape] = useState<"formulaire" | "code">("formulaire");
  // Gardé après un échec (numéro déjà pris, réseau) : le membre corrige le
  // formulaire et renvoie, sans ressaisir deux fois son code.
  const [codeChoisi, setCodeChoisi] = useState<string | null>(null);
  const [conditionsAcceptees, setConditionsAcceptees] = useState(false);
  const [erreurConditions, setErreurConditions] = useState(false);
  // Versions des textes affichés : envoyées au serveur avec l'inscription.
  const documents = useDocumentsLegaux();
  const versions = versionsDesDocuments(documents.data);
  const [erreurNom, setErreurNom] = useState<string | null>(null);
  const [erreurPhone, setErreurPhone] = useState<string | null>(null);
  const [erreurPassword, setErreurPassword] = useState<string | null>(null);

  const okLong = password.length >= 8;
  const okLettre = /[a-zA-Z]/.test(password);
  const okChiffre = /\d/.test(password);
  const robuste = okLong && okLettre && okChiffre;

  // Bouton retour d'Android : du code vers le formulaire, sans le perdre.
  useEffect(() => {
    if (etape !== "code") return;
    const abonnement = BackHandler.addEventListener("hardwareBackPress", () => {
      setEtape("formulaire");
      return true;
    });
    return () => abonnement.remove();
  }, [etape]);

  const soumettre = async (codeRetrait: string | null) => {
    setErreurNom(null);
    setErreurPhone(null);
    setErreurPassword(null);
    setErreurConditions(false);
    if (nom.trim().length < 2) { setErreurNom(LIB_ERREUR_NOM); hapticErreur(); return; }
    if (!pays) return; // Liste des pays pas encore chargée.
    if (!validerTelephone(phone, pays)) { setErreurPhone(LIB_ERREUR_TELEPHONE_LONGUEUR(pays.longueurNumero)); hapticErreur(); return; }
    const phoneNormalise = normaliserTelephonePourEnvoi(phone, pays);
    if (!phoneNormalise) { setErreurPhone(LIB_ERREUR_NUMERO_INVALIDE); hapticErreur(); return; }
    if (!robuste) { setErreurPassword(LIB_ERREUR_MOT_DE_PASSE); hapticErreur(); return; }
    if (!conditionsAcceptees) { setErreurConditions(true); hapticErreur(); return; }
    if (!versions) { afficher(LIB_ERREUR_DOCUMENTS_LEGAUX, "erreur"); void documents.refetch(); return; }
    if (codeRetrait === null) {
      // Numéro déjà pris : le dire ici, avant de faire choisir un code.
      setEnvoi(true);
      try {
        await auth.verifierNumero({ phone: phoneNormalise, codePays: pays.code });
        setEtape("code");
      } catch (e) {
        const msg = e instanceof ErreurApi ? e.message : LIB_ERREUR_INSCRIPTION;
        // Sous le champ seulement si le numéro est en cause (pas une panne réseau).
        if (e instanceof ErreurApi && (e.statut === 400 || e.statut === 409)) setErreurPhone(msg);
        hapticErreur();
        afficher(msg, "erreur");
      } finally {
        setEnvoi(false);
      }
      return;
    }

    setCodeChoisi(codeRetrait);
    setEnvoi(true);
    try {
      await sInscrire({ nom: nom.trim(), phone: phoneNormalise, password, codeRetrait, pays, versions });
      // Pas de navigation ici : GateNavigation choisit l'écran suivant
      // (proposition KYC, puis choix de la mise) avec le membre complet.
    } catch (e) {
      const msg = e instanceof ErreurApi ? e.message : LIB_ERREUR_INSCRIPTION;
      setEtape("formulaire");
      if (e instanceof ErreurApi && e.statut === 400) setCodeChoisi(null);
      // 400 sur les conditions : les textes ont changé entre-temps → on recharge les nouveaux.
      if (e instanceof ErreurApi && e.statut === 400 && /conditions/i.test(e.message)) {
        void documents.refetch();
        setConditionsAcceptees(false);
      } else {
        setErreurPhone(msg);
      }
      afficher(msg, "erreur");
    } finally {
      setEnvoi(false);
    }
  };

  if (etape === "code") {
    return (
      <Ecran paddingBas={24} entete={<BandeauRetour titre={LIB_CODE_RETRAIT_TITRE} onRetour={() => setEtape("formulaire")} />}>
        <View style={styles.contenu}>
          <View style={styles.formulaire}>
            <ChoixCodeRetrait onValide={(code) => void soumettre(code)} enCours={envoi} />
          </View>
        </View>
      </Ecran>
    );
  }

  return (
    <Ecran paddingBas={24} entete={<BandeauRetour titre={LIB_CREER_MON_COMPTE} />}>
      <View style={styles.contenu}>
        <View style={styles.formulaire}>
          <Text style={[theme.typographie.titre, styles.titre]}>{LIB_BIENVENUE_PARMI_NOUS}</Text>
          <Text style={[theme.typographie.corps2, styles.sousTitre, { color: theme.couleurs.texteSecondaire }]}>
            {LIB_INSCRIPTION_SOUS_TITRE}
          </Text>

          <Champ label={LIB_NOM_COMPLET} value={nom} onChangeText={setNom} placeholder={LIB_EXEMPLE_NOM} iconeGauche="person-outline" autoCapitalize="words" erreur={erreurNom} />
          <ChampsPaysTelephone choix={choixPays} phone={phone} onChangePhone={setPhone} erreurPhone={erreurPhone} />
          <Champ label={LIB_MOT_DE_PASSE} motDePasse value={password} onChangeText={setPassword} placeholder={LIB_AU_MOINS_8} iconeGauche="lock-closed-outline" erreur={erreurPassword} />

          <View style={styles.criteres}>
            <Critere ok={okLong} texte={LIB_CRITERE_8} />
            <Critere ok={okLettre} texte={LIB_CRITERE_LETTRE} />
            <Critere ok={okChiffre} texte={LIB_CRITERE_CHIFFRE} />
          </View>

          <AcceptationConditions coche={conditionsAcceptees} onChange={setConditionsAcceptees} enErreur={erreurConditions} />

          <Bouton libelle={codeChoisi ? LIB_CREER_MON_COMPTE : LIB_CONTINUER} chargement={envoi} desactive={!pays} onPress={() => void soumettre(codeChoisi)} style={styles.bouton} />
        </View>
      </View>
    </Ecran>
  );
}

function Critere({ ok, texte }: { ok: boolean; texte: string }) {
  return (
    <View style={styles.critere}>
      <Icone nom={ok ? "checkmark-circle" : "ellipse-outline"} taille={16} couleur={ok ? theme.couleurs.succes : theme.couleurs.texteInactif} />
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
