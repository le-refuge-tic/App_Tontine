import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { router, useLocalSearchParams } from "expo-router";
import { Ecran } from "@/components/Ecran";
import { Carte } from "@/components/Carte";
import { Bouton } from "@/components/Bouton";
import { BandeauRetour } from "@/components/BandeauRetour";
import { ChampMontant } from "@/components/ChampMontant";
import { EtatErreur } from "@/components/EtatErreur";
import { EtatsRetrait } from "@/components/EtatsRetrait";
import { FeuilleCodeRetrait } from "@/components/FeuilleCodeRetrait";
import { CarteApercuRetrait } from "@/components/CarteApercuRetrait";
import { PucesMontant } from "@/components/PucesMontant";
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
  LIB_APERCU_RETRAIT_ATTEINT,
  LIB_APERCU_RETRAIT_NON_ATTEINT,
  LIB_FRAIS_RETRAIT,
  LIB_MONTANT_A_RETIRER,
  LIB_MONTANT_INVALIDE_PROJET,
  LIB_PENALITE,
  LIB_RESUME_RETRAIT_NET,
  LIB_RETIRER_DU_PROJET,
  LIB_RETIRER_VERS,
  LIB_RETOUR_PROJET,
  LIB_RETRAIT_NON_REALISABLE,
  LIB_SOLDE_PROJET,
  LIB_TOUT_RETIRER_AVERTISSEMENT,
} from "@/constants/libelles";
import { useApercuRetraitEpargne, useEpargne, useRetirerEpargne } from "@/hooks/useRequetes";
import { useFluxRetrait } from "@/hooks/useFluxRetrait";
import { useMoyenRetrait } from "@/hooks/useMoyensPaiement";
import { SelecteurMoyenPaiement } from "@/components/SelecteurMoyenPaiement";
import { useValeurDifferee } from "@/hooks/useValeurDifferee";
import { formaterMontant } from "@/utils/formaterMontant";
import { cleDemandeRetrait, versDemandeRetrait } from "@/utils/demandeRetrait";

export default function RetirerProjet() {
  // Route `/projets/42/retirer` → id = "42".
  const { id } = useLocalSearchParams<{ id: string }>();
  const idNum = parseInt(String(id), 10);
  const epargneQ = useEpargne(isNaN(idNum) ? null : idNum);
  const retirer = useRetirerEpargne();
  const { afficher } = useToast();

  const [mode, setMode] = useState<ModeRetrait>("partiel");
  const [montantSaisi, setMontantSaisi] = useState("");

  const solde = epargneQ.data?.montant ?? 0;
  const montant = Number(montantSaisi) || 0;
  const cleSaisie = cleDemandeRetrait(mode, montant, solde);
  const cleDifferee = useValeurDifferee(cleSaisie, DELAI_APERCU_RETRAIT_MS);
  const apercuQ = useApercuRetraitEpargne(idNum, versDemandeRetrait(cleDifferee));
  // L'aperçu affiché correspond-il exactement à la saisie actuelle ?
  const apercuAJour = cleDifferee === cleSaisie && !apercuQ.isFetching ? apercuQ.data : undefined;

  const moyen = useMoyenRetrait();
  const flux = useFluxRetrait(async (jetonRetrait) => {
    const res = await retirer.mutateAsync({
      id: idNum,
      demande: versDemandeRetrait(cleSaisie)!,
      jetonRetrait,
      moyenPaiementId: moyen.moyenChoisi?.id,
    });
    moyen.memoriser();
    return res;
  });

  const lancerRetrait = () => {
    if (cleSaisie === "") {
      afficher(LIB_MONTANT_INVALIDE_PROJET, "avertissement");
      return;
    }
    if (apercuAJour && !apercuAJour.estRealisable) {
      afficher(LIB_RETRAIT_NON_REALISABLE, "avertissement");
      return;
    }
    flux.ouvrirFeuille();
  };

  if (flux.etat !== "formulaire") {
    return (
      <EtatsRetrait
        etat={flux.etat}
        transaction={flux.transaction}
        messageEchec={flux.messageEchec}
        nomMoyen={moyen.nomMoyen}
        onFermer={() => router.back()}
        onReessayer={flux.reinitialiser}
        libelleFermer={LIB_RETOUR_PROJET}
      />
    );
  }

  if (epargneQ.isPending || epargneQ.isError) {
    return (
      <Ecran>
        <View style={styles.contenu}>
          <BandeauRetour titre={LIB_RETIRER_DU_PROJET} />
          {epargneQ.isPending ? (
            <>
              <SqueletteSoldeRetrait />
              <CarteSquelette />
            </>
          ) : (
            <EtatErreur message={epargneQ.error.message} onReessayer={() => epargneQ.refetch()} />
          )}
        </View>
      </Ecran>
    );
  }

  const peutRetirer = epargneQ.data.statut === "active" && solde > 0;
  const objectifAtteint = epargneQ.data.apercu.objectifAtteint;
  const erreurMontant = mode === "partiel" && montant > solde ? LIB_MONTANT_INVALIDE_PROJET : null;
  const resume = apercuAJour
    ? LIB_RESUME_RETRAIT_NET(formaterMontant(apercuAJour.montant), formaterMontant(apercuAJour.netEstime))
    : undefined;

  return (
    <>
      <Ecran defilement paddingBas={48}>
        <View style={styles.contenu}>
          <BandeauRetour titre={LIB_RETIRER_DU_PROJET} />

          <Animated.View entering={FadeIn.duration(260)}>
            <CarteSoldeRetrait libelle={`${LIB_SOLDE_PROJET} · ${epargneQ.data.nom}`} montant={solde} />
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
                    placeholder={String(solde)}
                    erreur={erreurMontant}
                  />
                  <PucesMontant base={solde} onChoisir={(m) => setMontantSaisi(String(m))} />
                </View>
              ) : (
                <AvertissementRetrait message={LIB_TOUT_RETIRER_AVERTISSEMENT} />
              )}
            </Carte>
          </Animated.View>

          <Animated.View entering={FadeInDown.duration(300).delay(120)}>
            <CarteApercuRetrait
              apercu={apercuAJour}
              aTerme={objectifAtteint}
              messageTaux={objectifAtteint ? LIB_APERCU_RETRAIT_ATTEINT : LIB_APERCU_RETRAIT_NON_ATTEINT}
              libelleRetenue={objectifAtteint ? LIB_FRAIS_RETRAIT : LIB_PENALITE}
              enChargement={cleSaisie !== "" && !apercuAJour && !apercuQ.isError}
              erreur={cleSaisie !== "" && cleDifferee === cleSaisie && apercuQ.isError ? apercuQ.error : null}
            />
          </Animated.View>

          <SelecteurMoyenPaiement choix={moyen} />

          <Bouton
            libelle={LIB_RETIRER_VERS(moyen.nomMoyen)}
            onPress={lancerRetrait}
            chargement={retirer.isPending || flux.verificationEnCours}
            desactive={!peutRetirer || !apercuAJour?.estRealisable}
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
        resume={resume}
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
