import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import type { InvitationGroupe } from "@/api/types";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Bouton } from "@/components/Bouton";
import { Carte } from "@/components/Carte";
import { Champ } from "@/components/Champ";
import { ChoixNombre } from "@/components/ChoixNombre";
import { Ecran } from "@/components/Ecran";
import { LigneApercu } from "@/components/LigneApercu";
import { NiveauMembre } from "@/components/NiveauMembre";
import { ReglementGroupe } from "@/components/ReglementGroupe";
import { useToast } from "@/components/Toast";
import {
  LIB_GROUPE_CAGNOTTE,
  LIB_GROUPE_CODE,
  LIB_GROUPE_CODE_AIDE,
  LIB_GROUPE_CODE_ERREUR,
  LIB_GROUPE_COMMISSION,
  LIB_GROUPE_COMPLET,
  LIB_GROUPE_CREE_PAR,
  LIB_GROUPE_DEJA_MEMBRE,
  LIB_GROUPE_DERNIER_TOUR,
  LIB_GROUPE_MAINS_PRISES,
  LIB_GROUPE_MEMBRES,
  LIB_GROUPE_MES_MAINS,
  LIB_GROUPE_ORDRE,
  LIB_GROUPE_ORDRES_VUS,
  LIB_GROUPE_PAR_TOUR,
  LIB_GROUPE_PREMIER_TOUR,
  LIB_GROUPE_REJOINDRE_TITRE,
  LIB_GROUPE_RYTHME,
  LIB_GROUPE_RYTHMES,
  LIB_GROUPE_VALIDER_ENTREE,
  LIB_GROUPE_VOIR,
} from "@/constants/libelles";
import { useRejoindreGroupe, useVoirInvitation } from "@/hooks/useGroupes";
import { theme } from "@/theme";
import { formaterDateAnnee } from "@/utils/dates";
import { formaterMontant } from "@/utils/formaterMontant";
import { formaterTaux } from "@/utils/formaterTaux";
import { messageErreurGroupe } from "@/utils/groupes";
import { hapticErreur, hapticSucces } from "@/utils/haptics";

const LONGUEUR_CODE = 8;
/** Lettres et chiffres seulement : le code peut être collé avec des espaces. */
const nettoyerCode = (texte: string) =>
  texte
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, LONGUEUR_CODE);

export default function RejoindreGroupe() {
  const [code, setCode] = useState("");
  const [erreurCode, setErreurCode] = useState<string | null>(null);
  const voir = useVoirInvitation();

  const chercher = async () => {
    if (code.length !== LONGUEUR_CODE) {
      setErreurCode(LIB_GROUPE_CODE_ERREUR);
      hapticErreur();
      return;
    }
    try {
      await voir.mutateAsync(code);
    } catch (e) {
      setErreurCode(messageErreurGroupe(e));
      hapticErreur();
    }
  };

  return (
    <Ecran paddingBas={24} entete={<BandeauRetour titre={LIB_GROUPE_REJOINDRE_TITRE} />}>
      <View style={styles.contenu}>
        <Carte style={styles.carte}>
          <Champ
            label={LIB_GROUPE_CODE}
            value={code}
            onChangeText={(t) => {
              setCode(nettoyerCode(t));
              setErreurCode(null);
              voir.reset();
            }}
            autoCapitalize="characters"
            returnKeyType="search"
            onSubmitEditing={() => void chercher()}
            erreur={erreurCode}
            iconeGauche="key-outline"
          />
          <Text style={[theme.typographie.legende, styles.secondaire]}>{LIB_GROUPE_CODE_AIDE}</Text>
        </Carte>
        {voir.data ? (
          <Invitation invitation={voir.data} code={code} />
        ) : (
          <Bouton libelle={LIB_GROUPE_VOIR} onPress={() => void chercher()} chargement={voir.isPending} iconeGauche="search" />
        )}
      </View>
    </Ecran>
  );
}

/** Le groupe trouvé : conditions, nombre de mains, règles, puis entrée. */
function Invitation({ invitation: g, code }: { invitation: InvitationGroupe; code: string }) {
  const rejoindre = useRejoindreGroupe();
  const { afficher } = useToast();
  const [mesMains, setMesMains] = useState(1);
  const [reglesAcceptees, setReglesAcceptees] = useState(false);
  const [enErreur, setEnErreur] = useState(false);
  const choix = g.choixMains.find((c) => c.nombreMains === mesMains);

  const entrer = async () => {
    if (!reglesAcceptees) {
      setEnErreur(true);
      hapticErreur();
      return;
    }
    try {
      const groupe = await rejoindre.mutateAsync({ code, mesMains, versionRegles: g.reglement.version });
      hapticSucces();
      router.replace(`/groupes/${groupe.id}`);
    } catch (e) {
      hapticErreur();
      afficher(messageErreurGroupe(e), "erreur");
    }
  };

  return (
    <>
      <Carte style={styles.carte}>
        <Text style={[theme.typographie.titre2, styles.primaire]}>{g.nom}</Text>
        <View style={styles.createur}>
          <Text style={[theme.typographie.corps2, styles.secondaire]}>
            {LIB_GROUPE_CREE_PAR} {g.createur.nom}
          </Text>
          <NiveauMembre niveau={g.niveauCreateur} />
        </View>
        <LigneApercu label={LIB_GROUPE_MEMBRES} valeur={LIB_GROUPE_MAINS_PRISES(g.mainsPrises, g.nombreMains)} />
        <LigneApercu label={LIB_GROUPE_CAGNOTTE} valeur={formaterMontant(g.cagnotte)} />
        <LigneApercu
          label={LIB_GROUPE_COMMISSION(formaterTaux(g.tauxCommission))}
          valeur={formaterMontant(g.commissionParTour)}
        />
        <LigneApercu label={LIB_GROUPE_RYTHME} valeur={LIB_GROUPE_RYTHMES[g.rythme]} />
        <LigneApercu label={LIB_GROUPE_ORDRE} valeur={LIB_GROUPE_ORDRES_VUS[g.modeOrdre]} />
        <LigneApercu label={LIB_GROUPE_PREMIER_TOUR} valeur={formaterDateAnnee(g.dateDepart)} />
        <LigneApercu label={LIB_GROUPE_DERNIER_TOUR} valeur={formaterDateAnnee(g.dateDernierTour)} />
      </Carte>

      {g.dejaMembre ? (
        <>
          <Text style={[theme.typographie.corps2Medium, styles.primaire]}>{LIB_GROUPE_DEJA_MEMBRE}</Text>
          <Bouton libelle={LIB_GROUPE_VOIR} onPress={() => router.replace(`/groupes/${g.id}`)} />
        </>
      ) : !choix ? (
        <Text style={[theme.typographie.corps2Medium, styles.primaire]}>{LIB_GROUPE_COMPLET}</Text>
      ) : (
        <>
          <Carte style={styles.carte}>
            {g.choixMains.length > 1 ? (
              <ChoixNombre
                label={LIB_GROUPE_MES_MAINS}
                options={g.choixMains.map((c) => c.nombreMains)}
                valeur={mesMains}
                onChange={setMesMains}
              />
            ) : null}
            <LigneApercu label={LIB_GROUPE_PAR_TOUR} valeur={formaterMontant(choix.versementParTour)} gras />
          </Carte>
          <ReglementGroupe reglement={g.reglement} coche={reglesAcceptees} onChange={setReglesAcceptees} enErreur={enErreur} />
          <Bouton libelle={LIB_GROUPE_VALIDER_ENTREE} onPress={() => void entrer()} chargement={rejoindre.isPending} />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    gap: theme.espacements.interBloc,
  },
  carte: {
    gap: 12,
  },
  createur: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
  },
  primaire: {
    color: theme.couleurs.textePrimaire,
  },
  secondaire: {
    color: theme.couleurs.texteSecondaire,
  },
});
