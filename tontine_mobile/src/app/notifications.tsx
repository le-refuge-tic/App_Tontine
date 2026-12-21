import { useEffect, useState } from "react";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeIn } from "react-native-reanimated";
import { BandeauRetour } from "@/components/BandeauRetour";
import { EtatVide } from "@/components/EtatVide";
import { EtatErreur } from "@/components/EtatErreur";
import { ListeSquelette } from "@/components/Squelette";
import { Icone, type NomIcone } from "@/components/Icone";
import { theme } from "@/theme";
import {
  LIB_AUCUNE_NOTIFICATION,
  LIB_AUCUNE_NOTIFICATION_MSG,
  LIB_ERREUR_NOTIFICATIONS,
  LIB_NOTIFICATIONS,
} from "@/constants/libelles";
import { clesRequetes, useNotifications, useMarquerLue } from "@/hooks/useRequetes";
import { useAuth } from "@/hooks/useAuth";
import { formaterRelatif } from "@/utils/dates";
import type { Notification, TypeNotification } from "@/api/types";

/** Icône de chaque type de notification. */
const ICONES_NOTIFICATION: Record<TypeNotification, NomIcone> = {
  rappel_paiement: "notifications-outline",
  retrait_effectue: "arrow-up-circle-outline",
  fin_cycle: "refresh-outline",
  depot_confirme: "arrow-down-circle-outline",
  kyc_verifie: "shield-checkmark-outline",
  kyc_refuse: "alert-circle-outline",
};

const estNotificationKyc = (n: Notification) => n.type === "kyc_verifie" || n.type === "kyc_refuse";

export default function NotificationsEcran() {
  const { bottom } = useSafeAreaInsets();
  const { data, isPending, isError, refetch } = useNotifications();
  const marquerLue = useMarquerLue();
  const [rafraichit, setRafraichit] = useState(false);
  const { rafraichirMembre } = useAuth();
  const qc = useQueryClient();

  // Une décision KYC reçue : l'état (bandeau, Paramètres, plafond) suit tout
  // de suite, sans redémarrer l'app.
  const derniereKyc = data?.find(estNotificationKyc)?.id;
  useEffect(() => {
    if (derniereKyc === undefined) return;
    void rafraichirMembre().catch(() => undefined);
    void qc.invalidateQueries({ queryKey: clesRequetes.monKyc });
  }, [derniereKyc, rafraichirMembre, qc]);

  const ouvrir = (n: Notification) => {
    if (!n.lue) marquerLue.mutate(n.id);
    if (estNotificationKyc(n)) router.push("/verifier-identite");
  };

  const rafraichir = async () => {
    setRafraichit(true);
    await refetch();
    setRafraichit(false);
  };

  return (
    <SafeAreaView style={styles.racine} edges={["top"]}>
      <View style={styles.entete}>
        <BandeauRetour titre={LIB_NOTIFICATIONS} />
      </View>
      {isPending ? (
        <View style={styles.corps}><ListeSquelette nombre={5} /></View>
      ) : isError ? (
        <EtatErreur message={LIB_ERREUR_NOTIFICATIONS} onReessayer={refetch} />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.liste, { paddingBottom: 32 + bottom }]}
          refreshControl={<RefreshControl refreshing={rafraichit} onRefresh={rafraichir} tintColor={theme.couleurs.primaire} />}
          showsVerticalScrollIndicator={false}
        >
          {(data ?? []).length === 0 ? (
            <EtatVide icone="notifications-outline" titre={LIB_AUCUNE_NOTIFICATION} message={LIB_AUCUNE_NOTIFICATION_MSG} />
          ) : (
            (data ?? []).map((n) => (
              <Animated.View key={n.id} entering={FadeIn.duration(200)}>
                <TouchableOpacity activeOpacity={0.7} onPress={() => ouvrir(n)}>
                  <LigneNotification notif={n} />
                </TouchableOpacity>
              </Animated.View>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function LigneNotification({ notif }: { notif: Notification }) {
  const { couleurs, typographie } = theme;
  return (
    <View style={[styles.ligne, !notif.lue && styles.ligneNonLue]}>
      <View style={[styles.rondIcone, { backgroundColor: notif.lue ? couleurs.bordure : couleurs.primaireTresClair }]}>
        <Icone
          nom={ICONES_NOTIFICATION[notif.type]}
          taille={20}
          couleur={notif.lue ? couleurs.texteInactif : couleurs.primaire}
        />
      </View>
      <View style={styles.texte}>
        <Text style={[typographie.corps2Medium, { color: couleurs.textePrimaire }]}>{notif.message}</Text>
        <Text style={[typographie.legende, { color: couleurs.texteSecondaire, marginTop: 4 }]}>{formaterRelatif(notif.date)}</Text>
      </View>
      {!notif.lue ? <View style={styles.pointNonLu} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  racine: {
    flex: 1,
    backgroundColor: theme.couleurs.fond,
  },
  entete: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 8,
    paddingBottom: 4,
  },
  corps: {
    paddingHorizontal: theme.espacements.contenu,
  },
  liste: {
    paddingHorizontal: theme.espacements.contenu,
    gap: 8,
  },
  ligne: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: theme.couleurs.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.couleurs.bordure,
    padding: 14,
  },
  ligneNonLue: {
    borderColor: theme.couleurs.primaireMoyen,
  },
  rondIcone: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  texte: {
    flex: 1,
    minWidth: 0,
  },
  pointNonLu: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.couleurs.primaire,
    marginTop: 6,
  },
});
