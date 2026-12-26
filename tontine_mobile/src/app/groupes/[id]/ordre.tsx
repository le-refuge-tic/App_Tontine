import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Animated, { LinearTransition } from "react-native-reanimated";
import type { DetailGroupe } from "@/api/types";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Bouton } from "@/components/Bouton";
import { Carte } from "@/components/Carte";
import { Ecran } from "@/components/Ecran";
import { EtatErreur } from "@/components/EtatErreur";
import { Icone, type NomIcone } from "@/components/Icone";
import { CarteSquelette } from "@/components/Squelette";
import { useToast } from "@/components/Toast";
import {
  LIB_GROUPE_DESCENDRE,
  LIB_GROUPE_ENVOYER_ORDRE,
  LIB_GROUPE_ERREUR,
  LIB_GROUPE_MONTER,
  LIB_GROUPE_ORDRE,
  LIB_GROUPE_ORDRE_AIDE,
  LIB_GROUPE_ORDRE_ENVOYE,
} from "@/constants/libelles";
import { useGroupe, useProposerOrdre } from "@/hooks/useGroupes";
import { theme } from "@/theme";
import { messageErreurGroupe } from "@/utils/groupes";
import { hapticErreur, hapticSelection, hapticSucces } from "@/utils/haptics";

/** Le créateur range les mains, de la première à la dernière servie. */
export default function OrdreGroupe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const groupe = useGroupe(Number(id));

  return (
    <Ecran paddingBas={24} entete={<BandeauRetour titre={LIB_GROUPE_ORDRE} />}>
      <View style={styles.contenu}>
        {groupe.data ? (
          // Un membre entre ou sort pendant le rangement : la liste repart de zéro.
          <ListeOrdre key={groupe.data.membres.map((m) => `${m.membreId}x${m.nombreMains}`).join()} groupe={groupe.data} />
        ) : groupe.isError ? (
          <EtatErreur message={LIB_GROUPE_ERREUR} onReessayer={() => void groupe.refetch()} />
        ) : (
          <CarteSquelette />
        )}
      </View>
    </Ecran>
  );
}

/** Une main à placer. `cle` : distingue les mains d'une même personne. */
interface MainARanger {
  cle: string;
  membreId: number;
  nom: string;
}

function mainsDepart(groupe: DetailGroupe): MainARanger[] {
  if (groupe.tours) {
    return groupe.tours.map((t) => ({ cle: String(t.numero), membreId: t.membreId, nom: t.nom }));
  }
  return groupe.membres.flatMap((m) =>
    Array.from({ length: m.nombreMains }, (_, i) => ({ cle: `${m.membreId}-${i}`, membreId: m.membreId, nom: m.nom })),
  );
}

function ListeOrdre({ groupe }: { groupe: DetailGroupe }) {
  const proposer = useProposerOrdre(groupe.id);
  const { afficher } = useToast();
  const [mains, setMains] = useState(() => mainsDepart(groupe));

  const echanger = (i: number, j: number) => {
    hapticSelection();
    setMains((avant) => {
      const apres = [...avant];
      [apres[i], apres[j]] = [apres[j]!, apres[i]!];
      return apres;
    });
  };

  const envoyer = async () => {
    try {
      await proposer.mutateAsync(mains.map((m) => m.membreId));
      hapticSucces();
      afficher(LIB_GROUPE_ORDRE_ENVOYE, "succes");
      router.back();
    } catch (e) {
      hapticErreur();
      afficher(messageErreurGroupe(e), "erreur");
    }
  };

  return (
    <>
      <Text style={[theme.typographie.corps2, styles.secondaire]}>{LIB_GROUPE_ORDRE_AIDE}</Text>
      <Carte style={styles.carte}>
        {mains.map((m, i) => (
          <Animated.View key={m.cle} layout={LinearTransition.duration(180)} style={styles.ligne}>
            <Text style={[theme.typographie.corpsMedium, styles.rang]}>{i + 1}</Text>
            <Text style={[theme.typographie.corpsMedium, styles.nom]} numberOfLines={1}>
              {m.nom}
            </Text>
            <Fleche icone="arrow-up" libelle={LIB_GROUPE_MONTER(m.nom)} inactif={i === 0} onPress={() => echanger(i, i - 1)} />
            <Fleche
              icone="arrow-down"
              libelle={LIB_GROUPE_DESCENDRE(m.nom)}
              inactif={i === mains.length - 1}
              onPress={() => echanger(i, i + 1)}
            />
          </Animated.View>
        ))}
      </Carte>
      <Bouton libelle={LIB_GROUPE_ENVOYER_ORDRE} onPress={() => void envoyer()} chargement={proposer.isPending} />
    </>
  );
}

function Fleche({ icone, libelle, inactif, onPress }: { icone: NomIcone; libelle: string; inactif: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={inactif}
      style={[styles.fleche, inactif && styles.inactif]}
      accessibilityRole="button"
      accessibilityLabel={libelle}
      accessibilityState={{ disabled: inactif }}
    >
      <Icone nom={icone} taille={20} couleur={theme.couleurs.primaire} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    gap: theme.espacements.interBloc,
  },
  secondaire: {
    color: theme.couleurs.texteSecondaire,
  },
  carte: {
    gap: 8,
  },
  ligne: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rang: {
    width: 28,
    color: theme.couleurs.texteSecondaire,
  },
  nom: {
    flex: 1,
    minWidth: 0,
    color: theme.couleurs.textePrimaire,
  },
  fleche: {
    width: 44,
    height: 44,
    borderRadius: theme.rayons.pastille,
    backgroundColor: theme.couleurs.primaireTresClair,
    alignItems: "center",
    justifyContent: "center",
  },
  inactif: {
    opacity: 0.35,
  },
});
