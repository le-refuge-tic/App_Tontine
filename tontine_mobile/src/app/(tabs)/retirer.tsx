import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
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
import { ChoixCycleRetrait } from "@/components/ChoixCycleRetrait";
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
  LIB_APERCU_COTISATION_PENALITE,
  LIB_APERCU_COTISATION_RETENUE,
  LIB_AUCUN_CYCLE_RETIRABLE,
  LIB_ERREUR_CYCLES_RETRAIT,
  LIB_ERREUR_SOLDE_RETRAIT,
  LIB_FONDS_CAISSE_DETAIL,
  LIB_MONTANT_A_RETIRER,
  LIB_MONTANT_INVALIDE_COTISATION,
  LIB_MONTANT_RETIRABLE,
  LIB_PENALITE,
  LIB_RESUME_RETRAIT,
  LIB_RESUME_RETRAIT_NET,
  LIB_RETRAIT_ARRETE_CYCLE,
  LIB_RETRAIT_FERME_CYCLE,
  LIB_RETRAIT_NON_REALISABLE,
  LIB_RETIRER,
  LIB_RETIRER_SOUS_TITRE,
  LIB_RETIRER_VERS,
  LIB_SEUL_TOUT_RETIRER,
} from "@/constants/libelles";
import {
  useApercuRetraitCotisation,
  useCyclesRetrait,
  useDemanderRetrait,
  useTableauDeBord,
} from "@/hooks/useRequetes";
import { useValeurDifferee } from "@/hooks/useValeurDifferee";
import { useFluxRetrait } from "@/hooks/useFluxRetrait";
import { useMoyenRetrait } from "@/hooks/useMoyensPaiement";
import { SelecteurMoyenPaiement } from "@/components/SelecteurMoyenPaiement";
import { formaterMontant } from "@/utils/formaterMontant";
import {
  cleDemandeRetrait,
  cleDemandeRetraitCotisation,
  versDemandeRetraitCotisation,
} from "@/utils/demandeRetrait";
import type { ApercuRetraitCotisation, CycleRetirable } from "@/api/types";

/**
 * Phrase sous le titre de l'aperçu (demande de Pédro du 17/12/2026) : rien si
 * rien n'est retenu (pénalité à 0 aujourd'hui) ; sinon le pourcentage retenu.
 */
function messageTauxCotisation(apercu: ApercuRetraitCotisation | undefined, taux: string): string | null {
  if (!apercu || apercu.retenue <= 0) return null;
  return apercu.estAnticipe ? LIB_APERCU_COTISATION_PENALITE(taux) : LIB_APERCU_COTISATION_RETENUE(taux);
}

/** Avertissement si le retrait ferme le cycle (cycle encore en cours). */
function avertissementCycle(cycle: CycleRetirable): string | null {
  if (!cycle.fermeraLeCycle) return null;
  return cycle.estBoucle ? LIB_RETRAIT_ARRETE_CYCLE : LIB_RETRAIT_FERME_CYCLE;
}

/**
 * Retrait de cotisation (décisions du 17-18/12/2026) : le membre choisit un
 * cycle. Cycle fini (terminé ou bouclé) : partiel ou total. Cycle en cours
 * non bouclé : seulement « Tout retirer », qui le ferme.
 */
export default function Retirer() {
  const tdb = useTableauDeBord();
  const cyclesQ = useCyclesRetrait();
  const demanderRetrait = useDemanderRetrait();
  const { afficher } = useToast();

  const [cycleChoisiId, setCycleChoisiId] = useState<number | null>(null);
  const [mode, setMode] = useState<ModeRetrait>("partiel");
  const [montantSaisi, setMontantSaisi] = useState("");

  const cycles = cyclesQ.data ?? [];
  // Par défaut (ou si le cycle choisi n'a plus d'argent) : le plus récent.
  const cycle = cycles.find((c) => c.cycleId === cycleChoisiId) ?? cycles[0] ?? null;
  const partielPermis = cycle?.retraitPartielPermis ?? false;
  const modeEffectif: ModeRetrait = partielPermis ? mode : "tout";
  const maximum = cycle?.disponible ?? 0;

  const retirable = tdb.data?.retirable ?? 0;
  const fondsCaisse = tdb.data?.fondsCaisseRetenu ?? 0;
  const montant = Number(montantSaisi) || 0;
  const montantTropEleve = modeEffectif === "partiel" && montant > maximum;
  const cleSaisie = cleDemandeRetraitCotisation(
    cycle?.cycleId ?? null,
    cleDemandeRetrait(modeEffectif, montant, maximum),
  );
  const montantValide = cleSaisie !== "";

  // Aperçu serveur (pénalité éventuelle, frais, net), temporisé.
  const cleDifferee = useValeurDifferee(cleSaisie, DELAI_APERCU_RETRAIT_MS);
  const apercuQ = useApercuRetraitCotisation(versDemandeRetraitCotisation(cleDifferee));
  const apercuAJour = cleDifferee === cleSaisie && !apercuQ.isFetching ? apercuQ.data : undefined;

  const moyen = useMoyenRetrait();
  const flux = useFluxRetrait(async (jetonRetrait) => {
    if (!cycle) throw new Error(LIB_AUCUN_CYCLE_RETIRABLE);
    const moyenPaiementId = moyen.moyenChoisi?.id;
    const commun = { cycleId: cycle.cycleId, jetonRetrait, moyenPaiementId };
    const res = await demanderRetrait.mutateAsync(
      modeEffectif === "tout" ? { ...commun, total: true } : { ...commun, montant },
    );
    moyen.memoriser();
    return res;
  });

  const choisirCycle = (id: number) => {
    setCycleChoisiId(id);
    setMode("partiel");
    setMontantSaisi("");
  };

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

  if (tdb.isPending || tdb.isError || cyclesQ.isPending || cyclesQ.isError) {
    return (
      <Ecran>
        <View style={styles.contenu}>
          {enTete}
          {tdb.isError ? (
            <EtatErreur message={LIB_ERREUR_SOLDE_RETRAIT} onReessayer={() => tdb.refetch()} />
          ) : cyclesQ.isError ? (
            <EtatErreur message={LIB_ERREUR_CYCLES_RETRAIT} onReessayer={() => cyclesQ.refetch()} />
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

  const montantAffiche = modeEffectif === "tout" ? maximum : montant;
  const avertissement = cycle ? avertissementCycle(cycle) : null;

  return (
    <>
      <Ecran defilement paddingBas={96}>
        <View style={styles.contenu}>
          {enTete}

          <Animated.View entering={FadeIn.duration(260)}>
            <CarteSoldeRetrait
              libelle={LIB_MONTANT_RETIRABLE}
              montant={retirable}
              detail={fondsCaisse > 0 ? LIB_FONDS_CAISSE_DETAIL(formaterMontant(fondsCaisse)) : undefined}
            />
          </Animated.View>

          {cycle ? (
            <>
              <Animated.View entering={FadeInDown.duration(300).delay(60)}>
                <Carte style={styles.carteMode}>
                  <ChoixCycleRetrait cycles={cycles} cycleId={cycle.cycleId} onChange={choisirCycle} />
                  {partielPermis ? <ChoixModeRetrait mode={mode} onChange={setMode} /> : null}
                  {!partielPermis ? (
                    <Text style={[theme.typographie.corps2, styles.texteSecondaire]}>{LIB_SEUL_TOUT_RETIRER}</Text>
                  ) : null}
                  {modeEffectif === "partiel" ? (
                    <View style={styles.montantPartiel}>
                      <ChampMontant
                        label={LIB_MONTANT_A_RETIRER}
                        valeur={montantSaisi}
                        onChange={setMontantSaisi}
                        placeholder={String(maximum)}
                        erreur={montantTropEleve ? LIB_MONTANT_INVALIDE_COTISATION : null}
                      />
                      <PucesMontant base={maximum} onChoisir={(m) => setMontantSaisi(String(m))} />
                    </View>
                  ) : null}
                  {avertissement ? <AvertissementRetrait message={avertissement} /> : null}
                </Carte>
              </Animated.View>

              <Animated.View entering={FadeInDown.duration(300).delay(120)}>
                <CarteApercuRetrait
                  apercu={apercuAJour}
                  aTerme={false}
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
            </>
          ) : (
            <Carte>
              <Text style={[theme.typographie.corps2, styles.texteSecondaire]}>{LIB_AUCUN_CYCLE_RETIRABLE}</Text>
            </Carte>
          )}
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
  texteSecondaire: {
    color: theme.couleurs.texteSecondaire,
  },
});
