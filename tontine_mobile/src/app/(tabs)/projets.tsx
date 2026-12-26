import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Carte } from "@/components/Carte";
import { Bouton } from "@/components/Bouton";
import { EnTeteEcran } from "@/components/EnTeteEcran";
import { EtatVide } from "@/components/EtatVide";
import { EtatErreur } from "@/components/EtatErreur";
import { Icone } from "@/components/Icone";
import { Pastille } from "@/components/Pastille";
import { BarreProgression } from "@/components/BarreProgression";
import { ControleSegmente } from "@/components/ControleSegmente";
import { ListeGroupes } from "@/components/ListeGroupes";
import { SqueletteProjet } from "@/components/SquelettesContenu";
import { theme } from "@/theme";
import { useMesGroupes } from "@/hooks/useGroupes";
import { useEpargnes } from "@/hooks/useRequetes";
import { formaterMontant } from "@/utils/formaterMontant";
import { couleurStatutProjet, libelleStatutProjet, rangStatutProjet } from "@/utils/statutProjet";
import {
  LIB_AUCUN_PROJET,
  LIB_AUCUN_PROJET_MSG,
  LIB_ERREUR_PROJETS,
  LIB_MES_GROUPES,
  LIB_MES_PROJETS,
  LIB_NOUVEAU_PROJET,
  LIB_OBJECTIF_ATTEINT_BADGE,
  LIB_OUVRIR_PROJET,
  LIB_PROJETS,
  LIB_PROJETS_SOUS_TITRE,
  LIB_RESTE_A_ATTEINDRE,
  LIB_SUR_OBJECTIF,
} from "@/constants/libelles";
import type { EpargneVue } from "@/api/types";

const DELAI_ENTREE_CARTE_MS = 60;

const VUES = [
  { valeur: "projets", libelle: LIB_MES_PROJETS },
  { valeur: "groupes", libelle: LIB_MES_GROUPES },
];

/** Onglet « Cagnottes » : mes projets (seul) et mes groupes (à plusieurs). */
export default function Cagnottes() {
  const { bottom } = useSafeAreaInsets();
  const epargnes = useEpargnes();
  const groupes = useMesGroupes();
  const [vue, setVue] = useState("projets");
  const surProjets = vue === "projets";
  const [rafraichit, setRafraichit] = useState(false);

  const rafraichir = async () => {
    setRafraichit(true);
    await (surProjets ? epargnes : groupes).refetch();
    setRafraichit(false);
  };

  // Projets actifs d'abord (tri stable : l'ordre du serveur est conservé sinon).
  const projets = [...(epargnes.data ?? [])].sort((a, b) => rangStatutProjet(a.statut) - rangStatutProjet(b.statut));
  const allerNouveau = () => router.push("/projets/nouveau");

  return (
    <SafeAreaView style={styles.racine} edges={["top"]}>
      <View style={styles.entete}>
        <EnTeteEcran
          titre={LIB_PROJETS}
          sousTitre={LIB_PROJETS_SOUS_TITRE}
          action={
            surProjets && projets.length > 0 ? (
              <Bouton libelle={LIB_NOUVEAU_PROJET} onPress={allerNouveau} iconeGauche="add" plein={false} />
            ) : undefined
          }
        />
        <ControleSegmente options={VUES} valeur={vue} onChange={setVue} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.liste, { paddingBottom: 110 + bottom }]}
        refreshControl={
          <RefreshControl refreshing={rafraichit} onRefresh={rafraichir} tintColor={theme.couleurs.primaire} />
        }
        showsVerticalScrollIndicator={false}
      >
        {!surProjets ? (
          <ListeGroupes />
        ) : epargnes.isPending ? (
          <>
            <SqueletteProjet />
            <SqueletteProjet />
          </>
        ) : epargnes.isError ? (
          <EtatErreur message={LIB_ERREUR_PROJETS} onReessayer={() => epargnes.refetch()} />
        ) : projets.length === 0 ? (
          <Carte>
            <EtatVide
              icone="wallet-outline"
              titre={LIB_AUCUN_PROJET}
              message={LIB_AUCUN_PROJET_MSG}
              action={
                <Bouton libelle={LIB_NOUVEAU_PROJET} onPress={allerNouveau} iconeGauche="add" style={styles.boutonVide} />
              }
            />
          </Carte>
        ) : (
          projets.map((e, i) => (
            <Animated.View key={e.id} entering={FadeInDown.duration(320).delay(i * DELAI_ENTREE_CARTE_MS)}>
              <CarteProjet epargne={e} />
            </Animated.View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function CarteProjet({ epargne }: { epargne: EpargneVue }) {
  const objectifAtteint = epargne.apercu.objectifAtteint;
  const estActif = epargne.statut === "active";
  const couleurProgression = objectifAtteint ? theme.couleurs.succes : theme.couleurs.primaire;

  return (
    <Carte
      onPress={() => router.push(`/projets/${epargne.id}`)}
      accessibilityLabel={LIB_OUVRIR_PROJET(epargne.nom)}
      style={estActif ? styles.carteProjet : { ...styles.carteProjet, ...styles.carteInactive }}
    >
      <View style={styles.carteTete}>
        <View style={[styles.iconeProjet, objectifAtteint && styles.iconeProjetAtteint]}>
          <Icone
            nom={objectifAtteint ? "trophy-outline" : "flag-outline"}
            taille={20}
            couleur={objectifAtteint ? theme.couleurs.succes : theme.couleurs.primaire}
          />
        </View>
        <Text style={[theme.typographie.titre3, styles.nom]} numberOfLines={1}>
          {epargne.nom}
        </Text>
        <Icone nom="chevron-forward" taille={18} couleur={theme.couleurs.texteSecondaire} />
      </View>

      <View style={styles.pastilles}>
        <Pastille libelle={libelleStatutProjet(epargne.statut)} couleur={couleurStatutProjet(epargne.statut)} />
        {objectifAtteint ? (
          <Pastille icone="trophy" libelle={LIB_OBJECTIF_ATTEINT_BADGE} couleur={theme.couleurs.succes} fond={theme.couleurs.succesClair} />
        ) : null}
      </View>

      <View style={styles.montants}>
        <Text style={[theme.typographie.montantMoyen, styles.textePrimaire]}>{formaterMontant(epargne.montant)}</Text>
        <Text style={[theme.typographie.corps2, styles.texteSecondaire]}>
          {LIB_SUR_OBJECTIF(formaterMontant(epargne.objectifMontant))}
        </Text>
      </View>

      <View style={styles.progression}>
        <BarreProgression valeur={epargne.progressionPourcent / 100} couleurRemplissage={couleurProgression} hauteur={8} />
        <View style={styles.progressionLigne}>
          <Text style={[theme.typographie.legende, styles.texteSecondaire]}>
            {objectifAtteint ? "" : `${LIB_RESTE_A_ATTEINDRE} : ${formaterMontant(epargne.apercu.resteAAtteindre)}`}
          </Text>
          <Text style={[theme.typographie.corps2Medium, { color: couleurProgression }]}>
            {epargne.progressionPourcent} %
          </Text>
        </View>
      </View>
    </Carte>
  );
}

const styles = StyleSheet.create({
  racine: {
    flex: 1,
    backgroundColor: theme.couleurs.fond,
  },
  entete: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 12,
  },
  liste: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 8,
    gap: theme.espacements.interCarte,
  },
  boutonVide: {
    marginTop: 12,
  },
  textePrimaire: {
    color: theme.couleurs.textePrimaire,
  },
  texteSecondaire: {
    color: theme.couleurs.texteSecondaire,
  },
  carteProjet: {
    gap: 12,
  },
  carteInactive: {
    opacity: 0.75,
  },
  carteTete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconeProjet: {
    width: 40,
    height: 40,
    borderRadius: theme.rayons.pastille,
    backgroundColor: theme.couleurs.primaireTresClair,
    alignItems: "center",
    justifyContent: "center",
  },
  iconeProjetAtteint: {
    backgroundColor: theme.couleurs.succesClair,
  },
  nom: {
    color: theme.couleurs.textePrimaire,
    flex: 1,
    minWidth: 0,
  },
  pastilles: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  montants: {
    flexDirection: "row",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: 6,
  },
  progression: {
    gap: 6,
  },
  progressionLigne: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
