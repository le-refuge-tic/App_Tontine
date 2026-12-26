import { useState } from "react";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { Ecran } from "@/components/Ecran";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Bouton } from "@/components/Bouton";
import { Carte } from "@/components/Carte";
import { ControleSegmente, type OptionSegmente } from "@/components/ControleSegmente";
import { EtatErreur } from "@/components/EtatErreur";
import { SelecteurDateDepart } from "@/components/SelecteurDateDepart";
import { SelecteurMise } from "@/components/SelecteurMise";
import { Squelette } from "@/components/Squelette";
import { useToast } from "@/components/Toast";
import { theme } from "@/theme";
import { DELAI_APRES_FIN_CYCLE_JOURS, DELAI_MAX_DEPART_JOURS, PAS_MISE, PUCES_MISE } from "@/constants/app";
import {
  LIB_CHANGER_MA_MISE,
  LIB_CYCLE_LANCE,
  LIB_ERREUR_LANCER_CYCLE,
  LIB_ERREUR_REGLES_MISE,
  LIB_GARDER_MA_MISE,
  LIB_JOUR_DE_DEPART,
  LIB_LANCER_CYCLE,
  LIB_MISE_MINIMUM,
  LIB_NOUVEAU_CYCLE,
  LIB_NOUVEAU_CYCLE_SOUS_TITRE,
} from "@/constants/libelles";
import {
  useCycleEnCours,
  useLancerNouveauCycle,
  useReglesMise,
  useSouscriptionActive,
} from "@/hooks/useRequetes";
import { ErreurApi } from "@/api";
import { formaterMontant } from "@/utils/formaterMontant";
import { useAujourdhui } from "@/hooks/useAujourdhui";
import { ajouterJoursISO } from "@/utils/dates";
import { hapticSucces } from "@/utils/haptics";

type ChoixMise = "garder" | "changer";

/**
 * Lancer le cycle suivant : jour de départ choisi sur le calendrier, et mise
 * gardée ou changée. Le serveur contrôle les dates et la mise.
 */
export default function NouveauCycle() {
  const cycle = useCycleEnCours();
  const souscription = useSouscriptionActive();
  const regles = useReglesMise();
  const lancer = useLancerNouveauCycle();
  const { afficher } = useToast();

  const aujourdhui = useAujourdhui();
  // Au plus tôt le lendemain de la fin du cycle en cours (aujourd'hui sans cycle).
  const auPlusTot = cycle.data ? ajouterJoursISO(cycle.data.dateFin, 1) : aujourdhui;
  // Au plus tard dans 30 jours, ou 10 jours après la fin du cycle en cours si c'est plus loin.
  const dansTrenteJours = ajouterJoursISO(aujourdhui, DELAI_MAX_DEPART_JOURS);
  const apresLaFin = cycle.data ? ajouterJoursISO(cycle.data.dateFin, DELAI_APRES_FIN_CYCLE_JOURS) : aujourdhui;
  const auPlusTard = apresLaFin > dansTrenteJours ? apresLaFin : dansTrenteJours;
  const [dateChoisie, setDate] = useState<string | null>(null);
  // Jour choisi devenu trop tôt (page laissée ouverte jusqu'au lendemain) → premier jour possible.
  const dateDebut = dateChoisie !== null && dateChoisie >= auPlusTot ? dateChoisie : auPlusTot;

  const miseActuelle = cycle.data?.miseBase ?? souscription.data?.miseBase;
  const miseMinimale = regles.data?.miseMinimale;
  const [choixMise, setChoixMise] = useState<ChoixMise>("garder");
  const [nouvelleMise, setNouvelleMise] = useState<number | null>(null);
  const mise = nouvelleMise ?? miseActuelle ?? miseMinimale ?? 0;

  const pret = !cycle.isPending;
  const options: OptionSegmente[] = [
    { valeur: "garder", libelle: LIB_GARDER_MA_MISE(miseActuelle ? formaterMontant(miseActuelle) : "") },
    { valeur: "changer", libelle: LIB_CHANGER_MA_MISE },
  ];

  const valider = async () => {
    try {
      await lancer.mutateAsync({
        dateDebut,
        miseBase: choixMise === "changer" ? mise : undefined,
      });
      hapticSucces();
      afficher(LIB_CYCLE_LANCE, "succes");
      router.back();
    } catch (e) {
      afficher(e instanceof ErreurApi ? e.message : LIB_ERREUR_LANCER_CYCLE, "erreur");
    }
  };

  return (
    <Ecran defilement entete={<BandeauRetour titre={LIB_NOUVEAU_CYCLE} />}>
      <View style={styles.contenu}>
        <Text style={[theme.typographie.corps2, styles.sousTitre]}>{LIB_NOUVEAU_CYCLE_SOUS_TITRE}</Text>

        <Text style={[theme.typographie.corps2Medium, styles.label]}>{LIB_JOUR_DE_DEPART}</Text>
        <Carte>
          {pret ? (
            <SelecteurDateDepart auPlusTot={auPlusTot} auPlusTard={auPlusTard} valeur={dateDebut} onChange={setDate} />
          ) : (
            <Squelette height={220} rayon={16} />
          )}
        </Carte>

        <ControleSegmente options={options} valeur={choixMise} onChange={(v) => setChoixMise(v as ChoixMise)} />
        {choixMise === "changer" ? (
          miseMinimale !== undefined ? (
            <View style={styles.mise}>
              <SelecteurMise valeur={mise} onChange={setNouvelleMise} minimum={miseMinimale} pas={PAS_MISE} puces={PUCES_MISE} />
              <Text style={[theme.typographie.legende, styles.secondaire]}>
                {LIB_MISE_MINIMUM(formaterMontant(miseMinimale))}
              </Text>
            </View>
          ) : regles.isError ? (
            <EtatErreur message={LIB_ERREUR_REGLES_MISE} onReessayer={() => void regles.refetch()} />
          ) : (
            <Squelette height={120} rayon={16} />
          )
        ) : null}

        <Bouton
          libelle={LIB_LANCER_CYCLE}
          onPress={valider}
          chargement={lancer.isPending}
          desactive={!pret || (choixMise === "changer" && miseMinimale === undefined)}
          iconeDroite="arrow-forward-outline"
          style={styles.bouton}
        />
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 8,
    paddingBottom: 24,
    gap: theme.espacements.interChamp,
  },
  sousTitre: {
    color: theme.couleurs.texteSecondaire,
  },
  label: {
    color: theme.couleurs.texteSecondaire,
    marginTop: 4,
  },
  secondaire: {
    color: theme.couleurs.texteSecondaire,
  },
  mise: {
    gap: 8,
  },
  bouton: {
    marginTop: 8,
  },
});
