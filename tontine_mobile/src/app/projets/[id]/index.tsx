import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Carte } from "@/components/Carte";
import { Bouton } from "@/components/Bouton";
import { Icone } from "@/components/Icone";
import { EtatErreur } from "@/components/EtatErreur";
import { BarreProgression } from "@/components/BarreProgression";
import { LigneApercu } from "@/components/LigneApercu";
import { Pastille } from "@/components/Pastille";
import { couleurStatutProjet, libelleStatutProjet } from "@/utils/statutProjet";
import { CarteSquelette } from "@/components/Squelette";
import { SqueletteProjet } from "@/components/SquelettesContenu";
import { theme } from "@/theme";
import { useEpargne } from "@/hooks/useRequetes";
import { formaterMontant } from "@/utils/formaterMontant";
import { formaterTaux } from "@/utils/formaterTaux";
import {
  LIB_OBJECTIF_COURT,
  LIB_MONTANT_EPARGNE,
  LIB_APERCU_TITRE,
  LIB_APERCU_MENTION,
  LIB_APERCU_RETRAIT_ATTEINT,
  LIB_APERCU_RETRAIT_NON_ATTEINT,
  LIB_PENALITE,
  LIB_TAUX,
  LIB_NET_ESTIME,
  LIB_DEPOSER,
  LIB_RETIRER_PROJET,
  LIB_MODIFIER_PROJET,
  LIB_RESTE_A_ATTEINDRE,
  LIB_OBJECTIF_ATTEINT_BADGE,
  LIB_ERREUR_PROJET,
  LIB_FRAIS_RETRAIT,
} from "@/constants/libelles";

export default function DetailProjet() {
  const { bottom } = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const idNum = Number(id);
  const epargneQ = useEpargne(isNaN(idNum) ? null : idNum);
  const [rafraichit, setRafraichit] = useState(false);

  const rafraichir = async () => {
    setRafraichit(true);
    await epargneQ.refetch();
    setRafraichit(false);
  };

  if (epargneQ.isPending) {
    return (
      <SafeAreaView style={styles.racine} edges={["top"]}>
        <View style={styles.entete}>
          <BandeauRetour />
        </View>
        <View style={styles.contenu}>
          <SqueletteProjet />
          <CarteSquelette />
        </View>
      </SafeAreaView>
    );
  }

  if (epargneQ.isError || !epargneQ.data) {
    return (
      <SafeAreaView style={styles.racine} edges={["top"]}>
        <View style={styles.entete}>
          <BandeauRetour />
        </View>
        <View style={styles.contenu}>
          <EtatErreur
            message={LIB_ERREUR_PROJET}
            onReessayer={() => epargneQ.refetch()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const e = epargneQ.data;
  const estActif = e.statut === "active";
  const objectifAtteint = e.apercu.objectifAtteint;
  const tauxTexte = formaterTaux(e.apercu.tauxApplicable);

  return (
    <SafeAreaView style={styles.racine} edges={["top"]}>
      <View style={styles.entete}>
        <BandeauRetour titre={e.nom} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.liste, { paddingBottom: 48 + bottom }]}
        refreshControl={
          <RefreshControl
            refreshing={rafraichit}
            onRefresh={rafraichir}
            tintColor={theme.couleurs.primaire}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Carte principale */}
        <Carte style={styles.cartePrincipale}>
          <View style={styles.rangeeStatut}>
            <Pastille libelle={libelleStatutProjet(e.statut)} couleur={couleurStatutProjet(e.statut)} />
            {objectifAtteint ? (
              <Pastille icone="trophy" libelle={LIB_OBJECTIF_ATTEINT_BADGE} couleur={theme.couleurs.succes} fond={theme.couleurs.succesClair} />
            ) : null}
          </View>

          <Text style={[theme.typographie.corps2, { color: theme.couleurs.texteSecondaire }]}>
            {LIB_MONTANT_EPARGNE}
          </Text>
          <Text style={[theme.typographie.montantGrand, { color: theme.couleurs.textePrimaire }]}>
            {formaterMontant(e.montant)}
          </Text>

          {/* Objectif, barre de progression, reste à atteindre */}
          <View style={styles.objectifBloc}>
            <View style={styles.objectifLigne}>
              <Text style={[theme.typographie.corps2, { color: theme.couleurs.texteSecondaire }]}>
                {LIB_OBJECTIF_COURT} : {formaterMontant(e.objectifMontant)}
              </Text>
              <Text
                style={[
                  theme.typographie.corps2Medium,
                  { color: theme.couleurs.primaire },
                ]}
              >
                {e.progressionPourcent} %
              </Text>
            </View>
            <BarreProgression
              valeur={e.progressionPourcent / 100}
              couleurRemplissage={objectifAtteint ? theme.couleurs.succes : theme.couleurs.primaire}
              hauteur={8}
            />
            {!objectifAtteint ? (
              <Text
                style={[theme.typographie.corps2, { color: theme.couleurs.texteSecondaire }]}
              >
                {LIB_RESTE_A_ATTEINDRE} : {formaterMontant(e.apercu.resteAAtteindre)}
              </Text>
            ) : null}
          </View>
        </Carte>

        {/* Aperçu retrait */}
        <Carte style={styles.apercu}>
          <View style={styles.apercuTete}>
            <Icone nom="receipt-outline" taille={18} couleur={theme.couleurs.primaire} />
            <Text style={[theme.typographie.titre3, { color: theme.couleurs.textePrimaire }]}>
              {LIB_APERCU_TITRE}
            </Text>
          </View>
          <Text
            style={[
              theme.typographie.corps2,
              { color: objectifAtteint ? theme.couleurs.succes : theme.couleurs.avertissement },
            ]}
          >
            {objectifAtteint
              ? LIB_APERCU_RETRAIT_ATTEINT(tauxTexte)
              : LIB_APERCU_RETRAIT_NON_ATTEINT(tauxTexte)}
          </Text>
          <Text
            style={[
              theme.typographie.legende,
              { color: theme.couleurs.texteSecondaire, fontStyle: "italic" },
            ]}
          >
            {LIB_APERCU_MENTION}
          </Text>
          <LigneApercu label={LIB_TAUX} valeur={`${tauxTexte} %`} />
          <LigneApercu
            label={objectifAtteint ? LIB_FRAIS_RETRAIT : LIB_PENALITE}
            valeur={formaterMontant(e.apercu.penaliteSiRetraitMaintenant)}
            couleur={theme.couleurs.avertissement}
          />
          <LigneApercu
            label={LIB_NET_ESTIME}
            valeur={formaterMontant(e.apercu.netEstime)}
            couleur={theme.couleurs.succes}
            gras
          />
        </Carte>

        {/* Actions */}
        {estActif ? (
          <>
            <Bouton
              libelle={LIB_DEPOSER}
              onPress={() => router.push(`/projets/${e.id}/deposer`)}
              iconeGauche="add-circle-outline"
            />
            <Bouton
              libelle={LIB_MODIFIER_PROJET}
              variante="secondaire"
              onPress={() => router.push(`/projets/${e.id}/modifier`)}
              iconeGauche="create-outline"
            />
          </>
        ) : null}

        {/* Retrait : désactivé si le solde est nul ou le projet inactif */}
        <Bouton
          libelle={LIB_RETIRER_PROJET}
          onPress={() => router.push(`/projets/${e.id}/retirer`)}
          variante="secondaire"
          desactive={!estActif || e.montant <= 0}
          iconeGauche="arrow-up-circle-outline"
        />
      </ScrollView>
    </SafeAreaView>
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
    paddingBottom: 4,
  },
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 8,
    gap: theme.espacements.interBloc,
  },
  liste: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 8,
    gap: theme.espacements.interBloc,
  },
  cartePrincipale: {
    gap: 10,
  },
  rangeeStatut: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  objectifBloc: {
    gap: 6,
  },
  objectifLigne: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  apercu: {
    gap: 10,
  },
  apercuTete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
