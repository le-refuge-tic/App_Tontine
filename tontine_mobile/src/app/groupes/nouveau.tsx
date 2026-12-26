import { useEffect, useState } from "react";
import { BackHandler, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import type { ModeOrdreGroupe, NouveauGroupe, RythmeGroupe } from "@/api/types";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Bouton } from "@/components/Bouton";
import { CalendrierChoixJour } from "@/components/CalendrierChoixJour";
import { Carte } from "@/components/Carte";
import { Champ } from "@/components/Champ";
import { ChampMontant } from "@/components/ChampMontant";
import { ChoixNombre } from "@/components/ChoixNombre";
import { ControleSegmente } from "@/components/ControleSegmente";
import { Ecran } from "@/components/Ecran";
import { EtatErreur } from "@/components/EtatErreur";
import { LigneApercu } from "@/components/LigneApercu";
import { ReglementGroupe } from "@/components/ReglementGroupe";
import { CarteSquelette } from "@/components/Squelette";
import { useToast } from "@/components/Toast";
import {
  LIB_CONTINUER,
  LIB_GROUPE_CAGNOTTE,
  LIB_GROUPE_COMMISSION,
  LIB_GROUPE_COTISATION,
  LIB_GROUPE_COTISATION_EXEMPLE,
  LIB_GROUPE_COTISATION_LIMITES,
  LIB_GROUPE_CREER_TITRE,
  LIB_GROUPE_DATE,
  LIB_GROUPE_DERNIER_TOUR,
  LIB_GROUPE_ERREUR_REGLES,
  LIB_GROUPE_ETAPE,
  LIB_GROUPE_MES_MAINS,
  LIB_GROUPE_NOM,
  LIB_GROUPE_NOM_ERREUR,
  LIB_GROUPE_NOM_EXEMPLE,
  LIB_GROUPE_ORDRE,
  LIB_GROUPE_ORDRES,
  LIB_GROUPE_ORDRES_AIDE,
  LIB_GROUPE_PAR_TOUR,
  LIB_GROUPE_PREMIER_TOUR,
  LIB_GROUPE_RYTHME,
  LIB_GROUPE_RYTHMES,
  LIB_GROUPE_TAILLE,
  LIB_GROUPE_TAILLE_AIDE,
  LIB_GROUPE_VALIDER_CREATION,
} from "@/constants/libelles";
import { useAujourdhui } from "@/hooks/useAujourdhui";
import { useApercuGroupe, useCreerGroupe, useReglesGroupes } from "@/hooks/useGroupes";
import { theme } from "@/theme";
import { ajouterJoursISO, formaterDateAnnee } from "@/utils/dates";
import { formaterMontant } from "@/utils/formaterMontant";
import { formaterTaux } from "@/utils/formaterTaux";
import { messageErreurGroupe } from "@/utils/groupes";
import { hapticErreur, hapticSucces } from "@/utils/haptics";

const NOMBRE_ETAPES = 3;
/** Date proposée : une semaine, le temps que les membres entrent. */
const DELAI_DEPART_PROPOSE_JOURS = 7;

const OPTIONS_RYTHME = (["mois", "semaine"] as const).map((valeur) => ({ valeur, libelle: LIB_GROUPE_RYTHMES[valeur] }));
const OPTIONS_ORDRE = (["tirage", "choisi"] as const).map((valeur) => ({ valeur, libelle: LIB_GROUPE_ORDRES[valeur] }));

export default function NouveauGroupeEcran() {
  const regles = useReglesGroupes();
  const creer = useCreerGroupe();
  const { afficher } = useToast();
  const aujourdhui = useAujourdhui();

  const [etape, setEtape] = useState(1);
  const [nom, setNom] = useState("");
  const [tailleChoisie, setTaille] = useState<number | null>(null);
  const [cotisation, setCotisation] = useState("");
  const [mesMains, setMesMains] = useState(1);
  const [rythme, setRythme] = useState<RythmeGroupe>("mois");
  const [modeOrdre, setModeOrdre] = useState<ModeOrdreGroupe>("tirage");
  const [dateChoisie, setDate] = useState(() => ajouterJoursISO(aujourdhui, DELAI_DEPART_PROPOSE_JOURS));
  const [reglesAcceptees, setReglesAcceptees] = useState(false);
  const [erreurs, setErreurs] = useState<{ nom?: string; cotisation?: string; regles?: boolean }>({});

  // Page laissée ouverte jusqu'au lendemain : la date choisie peut être passée.
  const dateDepart = dateChoisie >= aujourdhui ? dateChoisie : aujourdhui;
  const taille = regles.data?.tailles.find((t) => t.nombreMains === tailleChoisie) ?? regles.data?.tailles[0];

  const groupe: NouveauGroupe | null = taille
    ? {
        nom: nom.trim(),
        nombreMains: taille.nombreMains,
        cotisation: Number(cotisation),
        mesMains,
        rythme,
        modeOrdre,
        dateDepart,
      }
    : null;
  const apercu = useApercuGroupe(etape === NOMBRE_ETAPES ? groupe : null);

  // Bouton « retour » d'Android : étape précédente, sans perdre la saisie.
  useEffect(() => {
    if (etape === 1) return;
    const abonnement = BackHandler.addEventListener("hardwareBackPress", () => {
      setEtape((e) => e - 1);
      return true;
    });
    return () => abonnement.remove();
  }, [etape]);

  const validerEtape1 = () => {
    if (!regles.data || !taille || !groupe) return;
    const min = regles.data.cotisationMinimale;
    const max = taille.cotisationMaximale;
    const nouvelles = {
      nom: groupe.nom.length < 2 || groupe.nom.length > 60 ? LIB_GROUPE_NOM_ERREUR : undefined,
      cotisation:
        groupe.cotisation < min || groupe.cotisation > max
          ? LIB_GROUPE_COTISATION_LIMITES(formaterMontant(min), formaterMontant(max))
          : undefined,
    };
    setErreurs(nouvelles);
    if (nouvelles.nom || nouvelles.cotisation) hapticErreur();
    else setEtape(2);
  };

  const valider = async () => {
    if (!groupe || !regles.data) return;
    if (!reglesAcceptees) {
      setErreurs({ regles: true });
      hapticErreur();
      return;
    }
    try {
      const cree = await creer.mutateAsync({ groupe, versionRegles: regles.data.reglement.version });
      hapticSucces();
      router.replace(`/groupes/${cree.id}`);
    } catch (e) {
      hapticErreur();
      afficher(messageErreurGroupe(e), "erreur");
    }
  };

  return (
    <Ecran
      key={etape}
      paddingBas={24}
      entete={
        <BandeauRetour titre={LIB_GROUPE_CREER_TITRE} onRetour={etape > 1 ? () => setEtape(etape - 1) : undefined} />
      }
    >
      <View style={styles.contenu}>
        <Text style={[theme.typographie.corps2, styles.secondaire]}>{LIB_GROUPE_ETAPE(etape, NOMBRE_ETAPES)}</Text>

        {regles.isError ? (
          <EtatErreur message={LIB_GROUPE_ERREUR_REGLES} onReessayer={() => void regles.refetch()} />
        ) : !regles.data || !taille ? (
          <CarteSquelette />
        ) : etape === 1 ? (
          <>
            <Carte style={styles.carte}>
              <Champ
                label={LIB_GROUPE_NOM}
                value={nom}
                onChangeText={setNom}
                placeholder={LIB_GROUPE_NOM_EXEMPLE}
                autoCapitalize="sentences"
                maxLength={60}
                erreur={erreurs.nom}
                iconeGauche="people-outline"
              />
              <ChoixNombre
                label={LIB_GROUPE_TAILLE}
                options={regles.data.tailles.map((t) => t.nombreMains)}
                valeur={taille.nombreMains}
                onChange={(n) => {
                  setTaille(n);
                  // Le maximum par personne dépend de la taille.
                  setMesMains(1);
                }}
                aide={LIB_GROUPE_TAILLE_AIDE}
              />
              {taille.maxMainsParPersonne > 1 ? (
                <ChoixNombre
                  label={LIB_GROUPE_MES_MAINS}
                  options={Array.from({ length: taille.maxMainsParPersonne }, (_, i) => i + 1)}
                  valeur={mesMains}
                  onChange={setMesMains}
                />
              ) : null}
              <View style={styles.champAide}>
                <ChampMontant
                  label={LIB_GROUPE_COTISATION}
                  valeur={cotisation}
                  onChange={setCotisation}
                  placeholder={LIB_GROUPE_COTISATION_EXEMPLE}
                  erreur={erreurs.cotisation}
                />
                {erreurs.cotisation ? null : (
                  <Text style={[theme.typographie.legende, styles.secondaire]}>
                    {LIB_GROUPE_COTISATION_LIMITES(
                      formaterMontant(regles.data.cotisationMinimale),
                      formaterMontant(taille.cotisationMaximale),
                    )}
                  </Text>
                )}
              </View>
            </Carte>
            <Bouton libelle={LIB_CONTINUER} onPress={validerEtape1} iconeDroite="arrow-forward-outline" />
          </>
        ) : etape === 2 ? (
          <>
            <Carte style={styles.carte}>
              <Text style={[theme.typographie.titre3, styles.primaire]}>{LIB_GROUPE_RYTHME}</Text>
              <ControleSegmente options={OPTIONS_RYTHME} valeur={rythme} onChange={(v) => setRythme(v as RythmeGroupe)} />
              <Text style={[theme.typographie.titre3, styles.primaire]}>{LIB_GROUPE_ORDRE}</Text>
              <ControleSegmente
                options={OPTIONS_ORDRE}
                valeur={modeOrdre}
                onChange={(v) => setModeOrdre(v as ModeOrdreGroupe)}
              />
              <Text style={[theme.typographie.legende, styles.secondaire]}>{LIB_GROUPE_ORDRES_AIDE[modeOrdre]}</Text>
            </Carte>
            <Carte style={styles.carte}>
              <Text style={[theme.typographie.titre3, styles.primaire]}>{LIB_GROUPE_DATE}</Text>
              <CalendrierChoixJour
                auPlusTot={aujourdhui}
                auPlusTard={ajouterJoursISO(aujourdhui, regles.data.delaiDepartMaxJours)}
                valeur={dateDepart}
                onChange={setDate}
              />
            </Carte>
            <Bouton libelle={LIB_CONTINUER} onPress={() => setEtape(3)} iconeDroite="arrow-forward-outline" />
          </>
        ) : apercu.isError ? (
          <EtatErreur message={messageErreurGroupe(apercu.error)} onReessayer={() => void apercu.refetch()} />
        ) : !apercu.data ? (
          <CarteSquelette />
        ) : (
          <>
            <Carte style={styles.carte}>
              <Text style={[theme.typographie.titre3, styles.primaire]}>{nom.trim()}</Text>
              <LigneApercu label={LIB_GROUPE_PAR_TOUR} valeur={formaterMontant(apercu.data.monVersementParTour)} gras />
              <LigneApercu label={LIB_GROUPE_CAGNOTTE} valeur={formaterMontant(apercu.data.cagnotte)} />
              <LigneApercu
                label={LIB_GROUPE_COMMISSION(formaterTaux(apercu.data.tauxCommission))}
                valeur={formaterMontant(apercu.data.commissionParTour)}
              />
              <LigneApercu label={LIB_GROUPE_RYTHME} valeur={LIB_GROUPE_RYTHMES[rythme]} />
              <LigneApercu label={LIB_GROUPE_ORDRE} valeur={LIB_GROUPE_ORDRES[modeOrdre]} />
              <LigneApercu label={LIB_GROUPE_PREMIER_TOUR} valeur={formaterDateAnnee(apercu.data.dateDepart)} />
              <LigneApercu label={LIB_GROUPE_DERNIER_TOUR} valeur={formaterDateAnnee(apercu.data.dateDernierTour)} />
            </Carte>
            <ReglementGroupe
              reglement={regles.data.reglement}
              coche={reglesAcceptees}
              onChange={setReglesAcceptees}
              enErreur={erreurs.regles === true}
            />
            <Bouton libelle={LIB_GROUPE_VALIDER_CREATION} onPress={() => void valider()} chargement={creer.isPending} />
          </>
        )}
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    gap: theme.espacements.interBloc,
  },
  carte: {
    gap: theme.espacements.interChamp,
  },
  champAide: {
    gap: 6,
  },
  primaire: {
    color: theme.couleurs.textePrimaire,
  },
  secondaire: {
    color: theme.couleurs.texteSecondaire,
  },
});
