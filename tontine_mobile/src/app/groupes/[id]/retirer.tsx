import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Bouton } from "@/components/Bouton";
import { Carte } from "@/components/Carte";
import { CarteApercuRetrait } from "@/components/CarteApercuRetrait";
import { ChampMontant } from "@/components/ChampMontant";
import { Ecran } from "@/components/Ecran";
import { CarteSoldeRetrait, ChoixModeRetrait, type ModeRetrait } from "@/components/ElementsRetrait";
import { EtatErreur } from "@/components/EtatErreur";
import { EtatsRetrait } from "@/components/EtatsRetrait";
import { FeuilleCodeRetrait } from "@/components/FeuilleCodeRetrait";
import { PucesMontant } from "@/components/PucesMontant";
import { SelecteurMoyenPaiement } from "@/components/SelecteurMoyenPaiement";
import { CarteSquelette } from "@/components/Squelette";
import { SqueletteSoldeRetrait } from "@/components/SquelettesContenu";
import { DELAI_APERCU_RETRAIT_MS } from "@/constants/app";
import {
  LIB_FRAIS_DE_RETRAIT,
  LIB_GROUPE_ERREUR,
  LIB_GROUPE_MONTANT_TROP_ELEVE,
  LIB_GROUPE_RETIRER_ARGENT,
  LIB_GROUPE_RETOUR,
  LIB_MONTANT_A_RETIRER,
  LIB_RESUME_RETRAIT_NET,
  LIB_RETIRER_VERS,
} from "@/constants/libelles";
import { useFluxRetrait } from "@/hooks/useFluxRetrait";
import { useApercuRetraitGroupe, useGroupe, useRetirerDuGroupe } from "@/hooks/useGroupes";
import { useMoyenRetrait } from "@/hooks/useMoyensPaiement";
import { useValeurDifferee } from "@/hooks/useValeurDifferee";
import { theme } from "@/theme";
import { cleDemandeRetrait, versDemandeRetrait } from "@/utils/demandeRetrait";
import { formaterMontant } from "@/utils/formaterMontant";

/** Retirer tout ou partie de son argent d'un groupe. Aucune retenue, seulement les frais. */
export default function RetirerGroupe() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(params.id);
  const groupe = useGroupe(id);
  const retirer = useRetirerDuGroupe();
  const [mode, setMode] = useState<ModeRetrait>("tout");
  const [montantSaisi, setMontantSaisi] = useState("");

  const solde = groupe.data?.argent?.disponible ?? 0;
  const montant = Number(montantSaisi) || 0;
  const cleSaisie = cleDemandeRetrait(mode, montant, solde);
  const cleDifferee = useValeurDifferee(cleSaisie, DELAI_APERCU_RETRAIT_MS);
  const apercuQ = useApercuRetraitGroupe(id, versDemandeRetrait(cleDifferee));
  // L'aperçu affiché correspond-il exactement à la saisie actuelle ?
  const apercu = cleDifferee === cleSaisie && !apercuQ.isFetching ? apercuQ.data : undefined;

  const moyen = useMoyenRetrait();
  const flux = useFluxRetrait(async (jetonRetrait) => {
    const res = await retirer.mutateAsync({
      id,
      demande: versDemandeRetrait(cleSaisie)!,
      jetonRetrait,
      moyenPaiementId: moyen.moyenChoisi?.id,
    });
    moyen.memoriser();
    return res;
  });

  if (flux.etat !== "formulaire") {
    return (
      <EtatsRetrait
        etat={flux.etat}
        transaction={flux.transaction}
        messageEchec={flux.messageEchec}
        nomMoyen={moyen.nomMoyen}
        onFermer={() => router.back()}
        onReessayer={flux.reinitialiser}
        libelleFermer={LIB_GROUPE_RETOUR}
      />
    );
  }

  if (!groupe.data) {
    return (
      <Ecran entete={<BandeauRetour titre={LIB_GROUPE_RETIRER_ARGENT} />}>
        <View style={styles.contenu}>
          {groupe.isError ? (
            <EtatErreur message={LIB_GROUPE_ERREUR} onReessayer={() => void groupe.refetch()} />
          ) : (
            <>
              <SqueletteSoldeRetrait />
              <CarteSquelette />
            </>
          )}
        </View>
      </Ecran>
    );
  }

  return (
    <>
      <Ecran paddingBas={48} entete={<BandeauRetour titre={LIB_GROUPE_RETIRER_ARGENT} />}>
        <View style={styles.contenu}>
          <CarteSoldeRetrait libelle={groupe.data.nom} montant={solde} />

          <Carte style={styles.carteMode}>
            <ChoixModeRetrait mode={mode} onChange={setMode} />
            {mode === "partiel" ? (
              <>
                <ChampMontant
                  label={LIB_MONTANT_A_RETIRER}
                  valeur={montantSaisi}
                  onChange={setMontantSaisi}
                  placeholder={String(solde)}
                  erreur={montant > solde ? LIB_GROUPE_MONTANT_TROP_ELEVE : null}
                />
                <PucesMontant base={solde} onChoisir={(m) => setMontantSaisi(String(m))} />
              </>
            ) : null}
          </Carte>

          <CarteApercuRetrait
            apercu={apercu && { ...apercu, tauxApplicable: 0, retenue: 0 }}
            aTerme
            messageTaux={() => null}
            libelleRetenue={LIB_FRAIS_DE_RETRAIT}
            enChargement={cleSaisie !== "" && !apercu && !apercuQ.isError}
            erreur={cleSaisie !== "" && cleDifferee === cleSaisie && apercuQ.isError ? apercuQ.error : null}
          />

          <SelecteurMoyenPaiement choix={moyen} />

          <Bouton
            libelle={LIB_RETIRER_VERS(moyen.nomMoyen)}
            onPress={flux.ouvrirFeuille}
            chargement={retirer.isPending || flux.verificationEnCours}
            desactive={!apercu?.estRealisable}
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
        resume={apercu ? LIB_RESUME_RETRAIT_NET(formaterMontant(apercu.montant), formaterMontant(apercu.netEstime)) : undefined}
      />
    </>
  );
}

const styles = StyleSheet.create({
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    gap: theme.espacements.interBloc,
  },
  carteMode: {
    gap: 12,
  },
});
