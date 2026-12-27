import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import type { MonGroupe } from "@/api/types";
import {
  LIB_GROUPE_AUCUN,
  LIB_GROUPE_AUCUN_MSG,
  LIB_GROUPE_CREER,
  LIB_GROUPE_ERREUR_LISTE,
  LIB_GROUPE_MAINS_PRISES,
  LIB_GROUPE_OUVRIR,
  LIB_GROUPE_PAR_TOUR,
  LIB_GROUPE_REJOINDRE,
  LIB_GROUPE_RYTHMES,
  LIB_GROUPE_STATUTS,
} from "@/constants/libelles";
import { useMesGroupes, usePrechargerGroupe } from "@/hooks/useGroupes";
import { theme } from "@/theme";
import { formaterMontant } from "@/utils/formaterMontant";
import { COULEURS_STATUT_GROUPE, RANG_STATUT_GROUPE } from "@/utils/groupes";
import { Bouton } from "./Bouton";
import { Carte } from "./Carte";
import { EtatErreur } from "./EtatErreur";
import { EtatVide } from "./EtatVide";
import { Icone } from "./Icone";
import { LigneApercu } from "./LigneApercu";
import { Pastille } from "./Pastille";
import { SqueletteProjet } from "./SquelettesContenu";

/** Mes groupes, avec les boutons « Créer » et « Rejoindre ». */
export function ListeGroupes() {
  const groupes = useMesGroupes();

  if (groupes.isPending) {
    return (
      <>
        <SqueletteProjet />
        <SqueletteProjet />
      </>
    );
  }
  if (groupes.isError && !groupes.data) {
    return <EtatErreur message={LIB_GROUPE_ERREUR_LISTE} onReessayer={() => void groupes.refetch()} />;
  }

  const liste = [...groupes.data].sort((a, b) => RANG_STATUT_GROUPE[a.statut] - RANG_STATUT_GROUPE[b.statut]);
  return (
    <>
      <View style={styles.boutons}>
        <Bouton libelle={LIB_GROUPE_CREER} iconeGauche="add" onPress={() => router.push("/groupes/nouveau")} style={styles.bouton} />
        <Bouton
          libelle={LIB_GROUPE_REJOINDRE}
          variante="secondaire"
          iconeGauche="enter-outline"
          onPress={() => router.push("/groupes/rejoindre")}
          style={styles.bouton}
        />
      </View>
      {liste.length === 0 ? (
        <Carte>
          <EtatVide icone="people-outline" titre={LIB_GROUPE_AUCUN} message={LIB_GROUPE_AUCUN_MSG} />
        </Carte>
      ) : (
        liste.map((g) => <CarteGroupe key={g.id} groupe={g} />)
      )}
    </>
  );
}

function CarteGroupe({ groupe }: { groupe: MonGroupe }) {
  const precharger = usePrechargerGroupe();
  const inactif = groupe.statut === "annule" || groupe.statut === "termine";
  return (
    <Carte
      onPress={() => router.push(`/groupes/${groupe.id}`)}
      surAppui={() => precharger(groupe.id)}
      accessibilityLabel={LIB_GROUPE_OUVRIR(groupe.nom)}
      style={inactif ? { ...styles.carte, ...styles.inactive } : styles.carte}
    >
      <View style={styles.tete}>
        <View style={styles.icone}>
          <Icone nom="people-outline" taille={20} couleur={theme.couleurs.primaire} />
        </View>
        <Text style={[theme.typographie.titre3, styles.nom]} numberOfLines={1}>
          {groupe.nom}
        </Text>
        <Icone nom="chevron-forward" taille={18} couleur={theme.couleurs.texteSecondaire} />
      </View>
      <View style={styles.pastilles}>
        <Pastille libelle={LIB_GROUPE_STATUTS[groupe.statut]} couleur={COULEURS_STATUT_GROUPE[groupe.statut]} />
        <Pastille
          libelle={LIB_GROUPE_MAINS_PRISES(groupe.mainsPrises, groupe.nombreMains)}
          couleur={theme.couleurs.primaire}
          fond={theme.couleurs.primaireTresClair}
        />
        <Pastille
          libelle={LIB_GROUPE_RYTHMES[groupe.rythme]}
          couleur={theme.couleurs.primaire}
          fond={theme.couleurs.primaireTresClair}
        />
      </View>
      <LigneApercu label={LIB_GROUPE_PAR_TOUR} valeur={formaterMontant(groupe.monVersementParTour)} gras />
    </Carte>
  );
}

const styles = StyleSheet.create({
  boutons: {
    flexDirection: "row",
    gap: 10,
  },
  bouton: {
    flex: 1,
    minWidth: 0,
  },
  carte: {
    gap: 12,
  },
  inactive: {
    opacity: 0.75,
  },
  tete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  icone: {
    width: 40,
    height: 40,
    borderRadius: theme.rayons.pastille,
    backgroundColor: theme.couleurs.primaireTresClair,
    alignItems: "center",
    justifyContent: "center",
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
});
