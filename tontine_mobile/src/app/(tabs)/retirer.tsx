import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { Ecran } from "@/components/Ecran";
import { Carte } from "@/components/Carte";
import { Bouton } from "@/components/Bouton";
import { ChampMontant } from "@/components/ChampMontant";
import { EnTeteEcran } from "@/components/EnTeteEcran";
import { EtatErreur } from "@/components/EtatErreur";
import { EtatsRetrait } from "@/components/EtatsRetrait";
import { FeuilleCodeRetrait } from "@/components/FeuilleCodeRetrait";
import { PucesMontant } from "@/components/PucesMontant";
import { CarteApercuRetrait } from "@/components/CarteApercuRetrait";
import { CarteSquelette } from "@/components/Squelette";
import {
  AvertissementRetrait,
  CarteSoldeRetrait,
  ChoixModeRetrait,
  type ModeRetrait,
} from "@/components/ElementsRetrait";
import { useToast } from "@/components/Toast";
import { SqueletteSoldeRetrait } from "@/components/SquelettesContenu";
import { theme } from "@/theme";
import { DELAI_APERCU_RETRAIT_MS } from "@/constants/app";
import {
  LIB_APERCU_COTISATION_ANTICIPE,
  LIB_APERCU_COTISATION_ARGENT_LIBRE,
  LIB_APERCU_COTISATION_A_TERME,
  LIB_ERREUR_SOLDE_RETRAIT,
  LIB_FONDS_VERROUILLE_DETAIL,
  LIB_MONTANT_A_RETIRER,
  LIB_MONTANT_INVALIDE_COTISATION,
  LIB_MONTANT_RETIRABLE,
  LIB_PENALITE,
  LIB_RESUME_RETRAIT,
  LIB_RESUME_RETRAIT_NET,
  LIB_RETRAIT_NON_REALISABLE,
  LIB_RETIRER,
  LIB_RETIRER_SOUS_TITRE,
  LIB_RETIRER_VERS,
  LIB_TOUT_RETIRER_COTISATION_AVERTISSEMENT,
} from "@/constants/libelles";
import { useApercuRetraitCotisation, useTableauDeBord, useDemanderRetrait } from "@/hooks/useRequetes";
import { useValeurDifferee } from "@/hooks/useValeurDifferee";
import { useFluxRetrait } from "@/hooks/useFluxRetrait";
import { useMoyenRetrait } from "@/hooks/useMoyensPaiement";
import { SelecteurMoyenPaiement } from "@/components/SelecteurMoyenPaiement";
import { formaterMontant } from "@/utils/formaterMontant";
import { dateJourLocalISO, formaterDateCourte } from "@/utils/dates";
import { cleDemandeRetrait, versDemandeRetrait } from "@/utils/demandeRetrait";
import type { ApercuRetraitCotisation } from "@/api/types";

/**
 * Phrase sous le titre de l'aperçu : pénalité (part versée pendant ce cycle),
 * argent libre (cycles terminés, cycle pas encore fini) ou cycle à terme.
 */
function messageTauxCotisation(apercu: ApercuRetraitCotisation | undefined, taux: string): string {
  if (apercu?.estAnticipe) {
    return LIB_APERCU_COTISATION_ANTICIPE(taux, apercu.dateEcheance ? formaterDateCourte(apercu.dateEcheance) : "");
  }
  const cycleNonTermine = apercu?.dateEcheance != null && dateJourLocalISO() < apercu.dateEcheance;
  return cycleNonTermine ? LIB_APERCU_COTISATION_ARGENT_LIBRE : LIB_APERCU_COTISATION_A_TERME;
}

export default function Retirer() {
  const tdb = useTableauDeBord();
  const demanderRetrait = useDemanderRetrait();
  const { afficher } = useToast();

  const [mode, setMode] = useState<ModeRetrait>("partiel");
  const [montantSaisi, setMontantSaisi] = useState("");

  const retirable = tdb.data?.retirable ?? 0;
  const fondsVerrouille = tdb.data?.fondsCaisseRetenu ?? 0;
  const montant = Number(montantSaisi) || 0;
  const montantTropEleve = mode === "partiel" && montant > retirable;
  const cleSaisie = cleDemandeRetrait(mode, montant, retirable);
  const montantValide = cleSaisie !== "";

  // Aperçu serveur (pénalité avant la fin du cycle, retenue à terme), temporisé.
  const cleDifferee = useValeurDifferee(cleSaisie, DELAI_APERCU_RETRAIT_MS);
  const apercuQ = useApercuRetraitCotisation(versDemandeRetrait(cleDifferee));
  const apercuAJour = cleDifferee === cleSaisie && !apercuQ.isFetching ? apercuQ.data : undefined;

  const moyen = useMoyenRetrait();
  const flux = useFluxRetrait(async (jetonRetrait) => {
    const moyenPaiementId = moyen.moyenChoisi?.id;
    const res = await demanderRetrait.mutateAsync(
      mode === "tout" ? { total: true, jetonRetrait, moyenPaiementId } : { montant, jetonRetrait, moyenPaiementId },
    );
    moyen.memoriser();
    return res;
  });

  const lancerRetrait = () => {
    if (!montantValide) {
      afficher(LIB_MONTANT_INVALIDE_COTISATION, "avertissement");
      return;
    }
    if (apercuAJour && !apercuAJour.estRealisable) {
      afficher(LIB_RETRAIT_NON_REALISABLE, "avertissement");
      return;
    }
    flux.ouvrirFeuille();
  };

  const recommencer = () => {
    flux.reinitialiser();
    setMontantSaisi("");
  };

  if (flux.etat !== "formulaire") {
    return (
      <EtatsRetrait
        etat={flux.etat}
        transaction={flux.transaction}
        messageEchec={flux.messageEchec}
        nomMoyen={moyen.nomMoyen}
        onFermer={recommencer}
        onReessayer={recommencer}
      />
    );
  }

  const enTete = <EnTeteEcran titre={LIB_RETIRER} sousTitre={LIB_RETIRER_SOUS_TITRE} />;

  if (tdb.isPending || tdb.isError) {
    return (
      <Ecran>
        <View style={styles.contenu}>
          {enTete}
          {tdb.isPending ? (
            <>
              <SqueletteSoldeRetrait />
              <CarteSquelette />
            </>
          ) : (
            <EtatErreur message={LIB_ERREUR_SOLDE_RETRAIT} onReessayer={() => tdb.refetch()} />
          )}
        </View>
      </Ecran>
    );
  }

  const montantAffiche = mode === "tout" ? retirable : montant;

  return (
    <>
      <Ecran defilement paddingBas={96}>
        <View style={styles.contenu}>
          {enTete}

          <Animated.View entering={FadeIn.duration(260)}>
            <CarteSoldeRetrait
              libelle={LIB_MONTANT_RETIRABLE}
              montant={retirable}
              detail={fondsVerrouille > 0 ? LIB_FONDS_VERROUILLE_DETAIL(formaterMontant(fondsVerrouille)) : undefined}
            />
          </Animated.View>

          <Animated.View entering={FadeInDown.duration(300).delay(60)}>
            <Carte style={styles.carteMode}>
              <ChoixModeRetrait mode={mode} onChange={setMode} />
              {mode === "partiel" ? (
                <View style={styles.montantPartiel}>
                  <ChampMontant
                    label={LIB_MONTANT_A_RETIRER}
                    valeur={montantSaisi}
                    onChange={setMontantSaisi}
                    placeholder={String(retirable)}
                    erreur={montantTropEleve ? LIB_MONTANT_INVALIDE_COTISATION : null}
                  />
                  <PucesMontant base={retirable} onChoisir={(m) => setMontantSaisi(String(m))} />
                </View>
              ) : (
                <AvertissementRetrait message={LIB_TOUT_RETIRER_COTISATION_AVERTISSEMENT} />
              )}
            </Carte>
          </Animated.View>

          <Animated.View entering={FadeInDown.duration(300).delay(120)}>
            <CarteApercuRetrait
              apercu={apercuAJour}
              aTerme={apercuAJour ? !apercuAJour.estAnticipe : false}
              messageTaux={(taux) => messageTauxCotisation(apercuAJour, taux)}
              libelleRetenue={LIB_PENALITE}
              enChargement={cleSaisie !== "" && !apercuAJour && !apercuQ.isError}
              erreur={cleSaisie !== "" && cleDifferee === cleSaisie && apercuQ.isError ? apercuQ.error : null}
            />
          </Animated.View>

          <SelecteurMoyenPaiement choix={moyen} />

          <Bouton
            libelle={LIB_RETIRER_VERS(moyen.nomMoyen)}
            onPress={lancerRetrait}
            desactive={!montantValide || !apercuAJour?.estRealisable}
            chargement={demanderRetrait.isPending || flux.verificationEnCours}
            iconeGauche="arrow-up-circle-outline"
          />
        </View>
      </Ecran>

      <FeuilleCodeRetrait
        visible={flux.feuilleVisible}
        onFermer={flux.fermerFeuille}
        erreur={flux.erreurCode}
        cleReinit={flux.cleReinitCode}
        onComplet={flux.surCode}
        resume={
          apercuAJour
            ? LIB_RESUME_RETRAIT_NET(formaterMontant(apercuAJour.montant), formaterMontant(apercuAJour.netEstime))
            : montantAffiche > 0
              ? LIB_RESUME_RETRAIT(formaterMontant(montantAffiche))
              : undefined
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    gap: theme.espacements.interBloc,
    paddingBottom: 12,
  },
  carteMode: {
    gap: 16,
  },
  montantPartiel: {
    gap: 12,
  },
});
