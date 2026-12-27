import { useState } from "react";
import { router } from "expo-router";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { Ecran } from "@/components/Ecran";
import { Carte } from "@/components/Carte";
import { AgeDonnees } from "@/components/AgeDonnees";
import { SoldeAccueil } from "@/components/SoldeAccueil";
import { BandeauKyc } from "@/components/BandeauKyc";
import { BarreEtatClaire } from "@/components/BarreEtatClaire";
import { FondFonce } from "@/components/FondFonce";
import { CarteGroupeAFaire } from "@/components/CarteGroupeAFaire";
import { CarteScoreAccueil } from "@/components/CarteScoreAccueil";
import { BarreRepartition } from "@/components/BarreRepartition";
import { CarnetDuMois } from "@/components/CarnetDuMois";
import { LigneOperation } from "@/components/LigneOperation";
import { Icone } from "@/components/Icone";
import { EtatVide } from "@/components/EtatVide";
import { EtatErreur } from "@/components/EtatErreur";
import { Pastille } from "@/components/Pastille";
import { SectionTitre } from "@/components/SectionTitre";
import { Bouton } from "@/components/Bouton";
import { ListeSquelette } from "@/components/Squelette";
import { SqueletteCarnet, SqueletteEcheance, SqueletteHero } from "@/components/SquelettesContenu";
import { theme } from "@/theme";
import { TOTAL_JOURS_CYCLE } from "@/constants/app";
import { REFLET_SOLDE } from "@/constants/animations";
import {
  LIB_AUCUNE_ECHEANCE,
  LIB_AUCUNE_OPERATION,
  LIB_AUCUNE_OPERATION_MSG,
  LIB_AUJOURDHUI,
  LIB_A_PAYER,
  LIB_CARNET_DU_MOIS,
  LIB_COMMENCER_NOUVEAU_CYCLE,
  LIB_DU_AU,
  LIB_FIN_CYCLE_PROCHE,
  LIB_FIN_CYCLE_PROCHE_MSG,
  LIB_PROCHAIN_CYCLE_PREVU,
  LIB_DERNIERES_OPERATIONS,
  LIB_ERREUR_CARNET,
  LIB_ERREUR_OPERATIONS,
  LIB_ERREUR_SOLDE,
  LIB_PARAMETRES,
  LIB_NOTIFICATIONS_NON_LUES,
  LIB_PAS_DE_CYCLE,
  LIB_PAS_DE_CYCLE_MSG,
  LIB_PAYER_ECHEANCE,
  LIB_PRENOM_DEFAUT,
  LIB_PROCHAINE_ECHEANCE,
  LIB_SALUT_APRES_MIDI,
  LIB_SALUT_MATIN,
  LIB_SALUT_SOIR,
  LIB_TOUT_VOIR,
} from "@/constants/libelles";
import { useAuth } from "@/hooks/useAuth";
import {
  useTableauDeBord,
  useCycleEnCours,
  useEcritures,
  useMonScore,
  useNotifications,
  useProchainCycle,
} from "@/hooks/useRequetes";
import { useGroupesAFaire } from "@/hooks/useGroupes";
import { usePrechargementOnglets } from "@/hooks/usePrechargementOnglets";
import { useHorlogeReflet } from "@/hooks/useHorlogeReflet";
import { useRappelsFinCycle } from "@/hooks/useRappelsFinCycle";
import { useSoldesMasques } from "@/hooks/useSoldesMasques";
import { formaterMontant } from "@/utils/formaterMontant";
import { dateJourLocalISO, ecartJoursISO, maintenantComposants, formaterDateCourte } from "@/utils/dates";
import { hapticSelection } from "@/utils/haptics";
import type { CycleAvecJours, JourCotisation, ProchainCycle } from "@/api/types";

function salutationDuMoment(): string {
  const h = maintenantComposants().heure;
  if (h < 12) return LIB_SALUT_MATIN;
  if (h < 18) return LIB_SALUT_APRES_MIDI;
  return LIB_SALUT_SOIR;
}

export default function Accueil() {
  const { membre } = useAuth();
  const tdb = useTableauDeBord();
  const soldes = useSoldesMasques();
  const cycle = useCycleEnCours();
  const prochainCycle = useProchainCycle();
  const ecritures = useEcritures();
  const estMembre = membre !== null && membre.role !== "admin";
  const score = useMonScore(estMembre);
  const groupesAFaire = useGroupesAFaire(estMembre);
  useRappelsFinCycle();
  usePrechargementOnglets(estMembre && tdb.isSuccess && !cycle.isPending);
  const horlogeReflet = useHorlogeReflet();
  const notifs = useNotifications();
  const [rafraichit, setRafraichit] = useState(false);

  const nonLues = (notifs.data ?? []).filter((n) => !n.lue).length;
  const aujourdhui = dateJourLocalISO();
  const jours = cycle.data?.jours ?? [];
  const jourCourant = jours.find((j) => j.datePrevue === aujourdhui)?.numeroJour ?? 1;
  // null = pas de cycle en cours ; undefined = pas encore chargé (ou erreur).
  const avancement = cycle.data
    ? { jour: jourCourant, total: TOTAL_JOURS_CYCLE }
    : cycle.isSuccess
      ? null
      : undefined;
  const prochaine =
    jours.find((j) => j.statut === "a_payer" && j.datePrevue >= aujourdhui) ??
    jours.find((j) => j.statut === "a_payer");

  const rafraichir = async () => {
    setRafraichit(true);
    await Promise.all([
      tdb.refetch(),
      cycle.refetch(),
      prochainCycle.refetch(),
      ecritures.refetch(),
      notifs.refetch(),
      ...(estMembre ? [score.refetch(), groupesAFaire.refetch()] : []),
    ]);
    setRafraichit(false);
  };

  return (
    <Ecran
      defilement
      fondHaut={theme.couleurs.primaire}
      paddingBas={96}
      refreshControl={
        <RefreshControl refreshing={rafraichit} onRefresh={rafraichir} tintColor={theme.couleurs.primaire} />
      }
    >
      <BarreEtatClaire />
      <FondFonce vertical style={styles.hautFonce} reflet={{ horloge: horlogeReflet, ...REFLET_SOLDE }}>
        <EnTete nom={membre?.nom.trim() || null} salutation={salutationDuMoment()} nonLues={nonLues} />
        {tdb.isPending ? (
          <SqueletteHero />
        ) : tdb.data ? (
          <Animated.View entering={FadeIn.duration(280)}>
            <SoldeAccueil
              soldeCotise={tdb.data.soldeCotisation}
              avancement={avancement}
              aPayer={!(cycle.isSuccess && (!cycle.data || cycle.data.estBoucle))}
              soldesMasques={soldes.masques}
              onBasculerSoldes={soldes.basculer}
              horlogeReflet={horlogeReflet}
              onCotiser={() => router.push("/cotiser")}
              onRetirer={() => router.push("/retirer")}
            />
          </Animated.View>
        ) : null}
      </FondFonce>

      <View style={styles.contenu}>
        {/* Rappel de vérification d'identité, sous les boutons Cotiser / Retirer. */}
        <BandeauKyc />

        {groupesAFaire.data?.map((g) => <CarteGroupeAFaire key={g.groupeId} groupe={g} masque={soldes.masques} />)}

        {tdb.isError && !tdb.data ? (
          <Carte sansPadding>
            <EtatErreur message={LIB_ERREUR_SOLDE} onReessayer={() => tdb.refetch()} />
          </Carte>
        ) : null}

        {tdb.data ? (
          <Carte>
            <BarreRepartition
              retirable={tdb.data.retirable}
              fondsCaisse={tdb.data.fondsCaisseRetenu}
              bloque={tdb.data.soldeBloque}
              masque={soldes.masques}
            />
          </Carte>
        ) : null}

        {membre?.role !== "admin" && score.data ? <CarteScoreAccueil score={score.data} /> : null}

        {cycle.isSuccess && prochainCycle.isSuccess ? (
          <CarteCycleSuivant cycle={cycle.data} prochain={prochainCycle.data} aujourdhui={aujourdhui} />
        ) : null}

        {cycle.data ? (
          <Animated.View entering={FadeInDown.duration(320).delay(60)}>
            <CarteEcheance prochaine={prochaine} aujourdhui={aujourdhui} />
          </Animated.View>
        ) : cycle.isPending ? (
          <SqueletteEcheance />
        ) : null}

        <SectionTitre titre={LIB_CARNET_DU_MOIS} />
        <AgeDonnees requete={cycle} />
        <Animated.View entering={FadeInDown.duration(320).delay(120)}>
          {cycle.isPending ? (
            <SqueletteCarnet />
          ) : cycle.isError && !cycle.data ? (
            <Carte>
              <EtatErreur message={LIB_ERREUR_CARNET} onReessayer={() => cycle.refetch()} />
            </Carte>
          ) : cycle.data && cycle.data.jours.length > 0 ? (
            <Carte>
              <Text style={[theme.typographie.corps2, styles.texteSecondaire, styles.dates]}>
                {LIB_DU_AU(formaterDateCourte(cycle.data.dateDebut), formaterDateCourte(cycle.data.dateFin))}
              </Text>
              <CarnetDuMois jours={cycle.data.jours} />
            </Carte>
          ) : (
            // Pas de cycle en cours (le serveur a répondu 404 → null) : état vide, pas une erreur.
            <Carte>
              <EtatVide icone="calendar-outline" titre={LIB_PAS_DE_CYCLE} message={LIB_PAS_DE_CYCLE_MSG} />
            </Carte>
          )}
        </Animated.View>

        <SectionTitre
          titre={LIB_DERNIERES_OPERATIONS}
          actionLabel={LIB_TOUT_VOIR}
          onAction={() => router.push("/rapport")}
        />
        <Animated.View entering={FadeInDown.duration(320).delay(180)}>
          <Carte>
            {ecritures.isPending ? (
              <ListeSquelette nombre={4} />
            ) : ecritures.data && ecritures.data.length > 0 ? (
              ecritures.data.map((e) => <LigneOperation key={e.id} ecriture={e} />)
            ) : ecritures.data ? (
              <EtatVide icone="receipt-outline" titre={LIB_AUCUNE_OPERATION} message={LIB_AUCUNE_OPERATION_MSG} />
            ) : (
              <EtatErreur message={LIB_ERREUR_OPERATIONS} onReessayer={() => ecritures.refetch()} />
            )}
          </Carte>
        </Animated.View>
      </View>
    </Ecran>
  );
}

/**
 * Cycle suivant (décision du 14/12/2026 : plus de cycle automatique) :
 * - prochain cycle déjà lancé → rappel de ses dates ;
 * - pas de cycle en cours, cycle bouclé, ou fin proche (délais des rappels du
 *   serveur) → proposition d'en commencer un nouveau.
 */
function CarteCycleSuivant({
  cycle,
  prochain,
  aujourdhui,
}: {
  cycle: CycleAvecJours | null;
  prochain: ProchainCycle | null;
  aujourdhui: string;
}) {
  if (prochain) {
    return (
      <Carte style={styles.echeance}>
        <View style={styles.echeanceIcone}>
          <Icone nom="calendar-outline" taille={22} couleur={theme.couleurs.primaire} />
        </View>
        <Text style={[theme.typographie.corps2Medium, styles.textePrimaire, styles.echeanceTextes]}>
          {LIB_PROCHAIN_CYCLE_PREVU(formaterDateCourte(prochain.dateDebut), formaterDateCourte(prochain.dateFin))}
        </Text>
      </Carte>
    );
  }

  const delaiMax = cycle ? Math.max(0, ...cycle.joursRappel) : 0;
  const finProche = cycle !== null && (cycle.estBoucle || ecartJoursISO(aujourdhui, cycle.dateFin) <= delaiMax);
  if (cycle && !finProche) return null;

  return (
    <Carte style={styles.cycleSuivant}>
      {cycle ? (
        <View style={styles.echeanceTextes}>
          <Text style={[theme.typographie.corps2Medium, styles.textePrimaire]}>
            {LIB_FIN_CYCLE_PROCHE(formaterDateCourte(cycle.dateFin))}
          </Text>
          <Text style={[theme.typographie.corps2, styles.texteSecondaire]}>{LIB_FIN_CYCLE_PROCHE_MSG}</Text>
        </View>
      ) : (
        <View style={styles.echeanceTextes}>
          <Text style={[theme.typographie.corps2Medium, styles.textePrimaire]}>{LIB_PAS_DE_CYCLE}</Text>
          <Text style={[theme.typographie.corps2, styles.texteSecondaire]}>{LIB_PAS_DE_CYCLE_MSG}</Text>
        </View>
      )}
      <Bouton
        libelle={LIB_COMMENCER_NOUVEAU_CYCLE}
        onPress={() => router.push("/nouveau-cycle")}
        iconeGauche="refresh-outline"
        // Tant qu'il reste des jours à payer, l'action principale est « Cotiser ».
        variante={cycle && !cycle.estBoucle ? "secondaire" : "primaire"}
      />
    </Carte>
  );
}

/** Prochaine échéance : cliquable vers Cotiser ; mise en avant si elle tombe aujourd'hui. */
function CarteEcheance({ prochaine, aujourdhui }: { prochaine: JourCotisation | undefined; aujourdhui: string }) {
  if (!prochaine) {
    return (
      <Carte style={styles.echeance}>
        <View style={styles.echeanceIcone}>
          <Icone nom="checkmark-circle-outline" taille={22} couleur={theme.couleurs.succes} />
        </View>
        <View style={styles.echeanceTextes}>
          <Text style={[theme.typographie.corps2, styles.texteSecondaire]}>{LIB_PROCHAINE_ECHEANCE}</Text>
          <Text style={[theme.typographie.corps2Medium, styles.textePrimaire]}>{LIB_AUCUNE_ECHEANCE}</Text>
        </View>
      </Carte>
    );
  }

  const estAujourdhui = prochaine.datePrevue === aujourdhui;
  const quand = estAujourdhui ? LIB_AUJOURDHUI : formaterDateCourte(prochaine.datePrevue);
  const montant = formaterMontant(prochaine.montantDu);

  return (
    <Carte
      onPress={() => router.push("/cotiser")}
      accessibilityLabel={`${LIB_PAYER_ECHEANCE(montant)}, ${quand}`}
      style={estAujourdhui ? { ...styles.echeance, ...styles.echeanceAujourdhui } : styles.echeance}
    >
      <View style={[styles.echeanceIcone, estAujourdhui && styles.echeanceIconeAujourdhui]}>
        <Icone
          nom="calendar-outline"
          taille={22}
          couleur={estAujourdhui ? theme.couleurs.texteSurDecision : theme.couleurs.primaire}
        />
      </View>
      <View style={styles.echeanceTextes}>
        <Text style={[theme.typographie.corps2, styles.texteSecondaire]}>{LIB_PROCHAINE_ECHEANCE}</Text>
        <Text style={[theme.typographie.corps2Medium, styles.textePrimaire]}>{quand}</Text>
      </View>
      <View style={styles.echeanceDroite}>
        <Text style={[theme.typographie.montantPetit, styles.textePrimaire]}>{montant}</Text>
        {estAujourdhui ? <Pastille libelle={LIB_A_PAYER} couleur={theme.couleurs.texteSurDecision} fond={theme.couleurs.decision} /> : null}
      </View>
      <Icone nom="chevron-forward" taille={18} couleur={theme.couleurs.texteSecondaire} />
    </Carte>
  );
}

/** « Afi Mensah » → « AM » ; un seul mot → une lettre. */
function initiales(nom: string): string {
  const mots = nom.split(/\s+/);
  const premiere = mots[0]?.[0] ?? "";
  const derniere = mots.length > 1 ? (mots[mots.length - 1]?.[0] ?? "") : "";
  return (premiere + derniere).toUpperCase();
}

/**
 * En-tête : initiales et nom du membre (toucher → Paramètres), cloche à droite.
 * `nom` est null tant que le membre n'est pas chargé.
 */
function EnTete({ nom, salutation, nonLues }: { nom: string | null; salutation: string; nonLues: number }) {
  const ouvrirOutilsTest = () => {
    // Outils de test : uniquement en développement.
    if (__DEV__) {
      hapticSelection();
      router.push("/outils-test" as never);
    }
  };

  return (
    <View style={styles.entete}>
      <Pressable
        onPress={() => {
          hapticSelection();
          router.push("/parametres");
        }}
        onLongPress={ouvrirOutilsTest}
        delayLongPress={800}
        hitSlop={4}
        style={({ pressed }) => [styles.identite, pressed && styles.presse]}
        accessibilityRole="button"
        accessibilityLabel={nom ? `${nom}, ${LIB_PARAMETRES}` : LIB_PARAMETRES}
      >
        <View style={styles.avatar}>
          {nom ? (
            <Text style={[theme.typographie.titre3, styles.initiales]} maxFontSizeMultiplier={1.1}>
              {initiales(nom)}
            </Text>
          ) : (
            <Icone nom="person" taille={22} couleur={theme.couleurs.primaire} />
          )}
        </View>
        <View style={styles.identiteTextes}>
          <Text style={[theme.typographie.corps2, styles.salutation]} maxFontSizeMultiplier={1.2}>
            {salutation},
          </Text>
          <Text style={[theme.typographie.titre2, styles.nom]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {nom ?? LIB_PRENOM_DEFAUT}
          </Text>
        </View>
      </Pressable>
      <Pressable
        onPress={() => {
          hapticSelection();
          router.push("/notifications");
        }}
        hitSlop={6}
        style={({ pressed }) => [styles.cloche, pressed && styles.presse]}
        accessibilityRole="button"
        accessibilityLabel={LIB_NOTIFICATIONS_NON_LUES(nonLues)}
      >
        <Icone nom="notifications-outline" taille={24} couleur={theme.couleurs.textePrimaire} />
        {nonLues > 0 ? <View style={styles.pointNonLu} /> : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  // Zone bleu nuit du haut de l'écran jusque sous les boutons, bas arrondi.
  hautFonce: {
    borderRadius: 0,
    borderBottomLeftRadius: theme.rayons.feuille,
    borderBottomRightRadius: theme.rayons.feuille,
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 20,
  },
  salutation: {
    color: theme.couleurs.texteSurFonce,
  },
  nom: {
    color: theme.couleurs.blanc,
  },
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    gap: theme.espacements.interBloc,
    paddingBottom: 12,
  },
  textePrimaire: {
    color: theme.couleurs.textePrimaire,
  },
  texteSecondaire: {
    color: theme.couleurs.texteSecondaire,
  },
  entete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  identite: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  identiteTextes: {
    flex: 1,
    minWidth: 0,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: theme.couleurs.blanc,
    alignItems: "center",
    justifyContent: "center",
  },
  initiales: {
    color: theme.couleurs.primaire,
  },
  cloche: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: theme.couleurs.blanc,
    alignItems: "center",
    justifyContent: "center",
  },
  // Point orange : il y a des notifications non lues (leur nombre est lu à voix haute).
  pointNonLu: {
    position: "absolute",
    top: 12,
    right: 13,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.couleurs.decision,
  },
  presse: {
    opacity: 0.7,
  },
  echeance: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 16,
  },
  echeanceAujourdhui: {
    backgroundColor: theme.couleurs.decisionClair,
    borderColor: theme.couleurs.decision,
  },
  echeanceIcone: {
    width: 44,
    height: 44,
    borderRadius: theme.rayons.pastille,
    backgroundColor: theme.couleurs.primaireTresClair,
    alignItems: "center",
    justifyContent: "center",
  },
  echeanceIconeAujourdhui: {
    backgroundColor: theme.couleurs.decision,
  },
  echeanceTextes: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  cycleSuivant: {
    gap: 14,
  },
  dates: {
    marginBottom: 12,
  },
  echeanceDroite: {
    alignItems: "flex-end",
    gap: 4,
    flexShrink: 0,
  },
});
