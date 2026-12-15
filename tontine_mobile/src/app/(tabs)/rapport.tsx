import { useState } from "react";
import { Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ControleSegmente, type OptionSegmente } from "@/components/ControleSegmente";
import { EnTeteEcran } from "@/components/EnTeteEcran";
import { LigneOperation } from "@/components/LigneOperation";
import { EtatVide } from "@/components/EtatVide";
import { EtatErreur } from "@/components/EtatErreur";
import { Icone, type NomIcone } from "@/components/Icone";
import { Carte } from "@/components/Carte";
import { ListeSquelette } from "@/components/Squelette";
import { SqueletteTuiles } from "@/components/SquelettesContenu";
import { theme } from "@/theme";
import {
  LIB_AUCUNE_OPERATION,
  LIB_AUCUNE_OPERATION_MOIS,
  LIB_AUJOURDHUI,
  LIB_ERREUR_OPERATIONS,
  LIB_FILTRE_COTISATIONS,
  LIB_FILTRE_RETRAITS,
  LIB_FILTRE_TOUT,
  LIB_HIER,
  LIB_MOIS_PRECEDENT,
  LIB_MOIS_SUIVANT,
  LIB_RAPPORT,
  LIB_RAPPORT_SOUS_TITRE,
  LIB_TOTAL_COTISE,
  LIB_TOTAL_FONDS_VERROUILLE,
  LIB_TOTAL_RETIRE,
} from "@/constants/libelles";
import { useRapport } from "@/hooks/useRequetes";
import { formaterMontant } from "@/utils/formaterMontant";
import { composantsDepuisIso, formaterJourGroupe, formaterMoisAnnee, maintenantComposants } from "@/utils/dates";
import { hapticSelection } from "@/utils/haptics";
import type { EcritureComptable } from "@/api/types";

const FILTRES: OptionSegmente[] = [
  { valeur: "tout", libelle: LIB_FILTRE_TOUT },
  { valeur: "cotisations", libelle: LIB_FILTRE_COTISATIONS },
  { valeur: "retraits", libelle: LIB_FILTRE_RETRAITS },
];

type Filtre = "tout" | "cotisations" | "retraits";

interface Mois {
  annee: number;
  /** 0-11, comme Date.getMonth. */
  mois: number;
}

function moisISO({ annee, mois }: Mois): string {
  return `${annee}-${String(mois + 1).padStart(2, "0")}`;
}

/** Regroupe les écritures par jour (l'ordre du serveur est conservé). */
function grouperParJour(ecritures: EcritureComptable[]) {
  const parJour = new Map<string, { title: string; data: EcritureComptable[] }>();
  for (const e of ecritures) {
    const c = composantsDepuisIso(e.date);
    const cle = `${c.annee}-${c.mois}-${c.jour}`;
    const groupe = parJour.get(cle) ?? { title: formaterJourGroupe(e.date, LIB_AUJOURDHUI, LIB_HIER), data: [] };
    groupe.data.push(e);
    parJour.set(cle, groupe);
  }
  return Array.from(parJour.values());
}

export default function Rapport() {
  const { bottom } = useSafeAreaInsets();
  const maintenant = maintenantComposants();
  const moisCourant: Mois = { annee: maintenant.annee, mois: maintenant.mois };
  const [filtre, setFiltre] = useState<Filtre>("tout");
  const [mois, setMois] = useState<Mois>(moisCourant);
  const [rafraichit, setRafraichit] = useState(false);

  const rapportQ = useRapport(moisISO(mois), filtre);
  const estMoisCourant = moisISO(mois) === moisISO(moisCourant);

  const changerMois = (delta: -1 | 1) => {
    hapticSelection();
    setMois((m) => {
      const total = m.annee * 12 + m.mois + delta;
      return { annee: Math.floor(total / 12), mois: total % 12 };
    });
  };

  const rafraichir = async () => {
    setRafraichit(true);
    await rapportQ.refetch();
    setRafraichit(false);
  };

  // Totaux fournis par le serveur ; écritures déjà filtrées côté serveur.
  const totaux = rapportQ.data?.totaux ?? { cotise: 0, retire: 0, fondsRetenu: 0 };
  const sections = grouperParJour(rapportQ.data?.ecritures ?? []);

  return (
    <SafeAreaView style={styles.racine} edges={["top"]}>
      <View style={styles.entete}>
        <EnTeteEcran titre={LIB_RAPPORT} sousTitre={LIB_RAPPORT_SOUS_TITRE} />
        <View style={styles.selecteurMois}>
          <BoutonMois icone="chevron-back" libelle={LIB_MOIS_PRECEDENT} onPress={() => changerMois(-1)} />
          <Text
            style={[theme.typographie.titre3, styles.moisTexte]}
            maxFontSizeMultiplier={1.2}
            accessibilityRole="header"
          >
            {formaterMoisAnnee(mois)}
          </Text>
          <BoutonMois
            icone="chevron-forward"
            libelle={LIB_MOIS_SUIVANT}
            onPress={() => changerMois(1)}
            desactive={estMoisCourant}
          />
        </View>
        <ControleSegmente options={FILTRES} valeur={filtre} onChange={(v) => setFiltre(v as Filtre)} />
      </View>

      {rapportQ.isPending ? (
        <View style={styles.corps}>
          <SqueletteTuiles />
          <Carte>
            <ListeSquelette nombre={6} />
          </Carte>
        </View>
      ) : rapportQ.isError ? (
        <View style={styles.corps}>
          <EtatErreur message={LIB_ERREUR_OPERATIONS} onReessayer={() => rapportQ.refetch()} />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(e) => String(e.id)}
          renderItem={({ item, index, section }) => (
            <View
              style={[
                styles.ligne,
                index === 0 && styles.ligneDebut,
                index === section.data.length - 1 && styles.ligneFin,
              ]}
            >
              <LigneOperation ecriture={item} />
            </View>
          )}
          renderSectionHeader={({ section: { title } }) => (
            <Text style={[theme.typographie.corps2Medium, styles.enteteSection]} accessibilityRole="header">
              {title}
            </Text>
          )}
          ListHeaderComponent={
            <View style={styles.tuiles}>
              <Tuile
                label={LIB_TOTAL_COTISE}
                montant={totaux.cotise}
                icone="arrow-down-circle"
                couleur={theme.couleurs.succes}
                fond={theme.couleurs.succesClair}
              />
              <Tuile
                label={LIB_TOTAL_RETIRE}
                montant={totaux.retire}
                icone="arrow-up-circle"
                couleur={theme.couleurs.primaire}
                fond={theme.couleurs.primaireTresClair}
              />
              <Tuile
                label={LIB_TOTAL_FONDS_VERROUILLE}
                montant={totaux.fondsRetenu}
                icone="lock-closed"
                couleur={theme.couleurs.texteSecondaire}
                fond={theme.couleurs.bordure}
              />
            </View>
          }
          ListEmptyComponent={
            <Carte>
              <EtatVide icone="receipt-outline" titre={LIB_AUCUNE_OPERATION} message={LIB_AUCUNE_OPERATION_MOIS} />
            </Carte>
          }
          refreshControl={
            <RefreshControl refreshing={rafraichit} onRefresh={rafraichir} tintColor={theme.couleurs.primaire} />
          }
          contentContainerStyle={[styles.liste, { paddingBottom: 110 + bottom }]}
          stickySectionHeadersEnabled={false}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

function BoutonMois({
  icone,
  libelle,
  onPress,
  desactive = false,
}: {
  icone: NomIcone;
  libelle: string;
  onPress: () => void;
  desactive?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={desactive}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={libelle}
      accessibilityState={{ disabled: desactive }}
      style={({ pressed }) => [styles.boutonMois, (pressed || desactive) && styles.boutonMoisAttenue]}
    >
      <Icone nom={icone} taille={20} couleur={theme.couleurs.textePrimaire} />
    </Pressable>
  );
}

function Tuile({
  label,
  montant,
  icone,
  couleur,
  fond,
}: {
  label: string;
  montant: number;
  icone: NomIcone;
  couleur: string;
  fond: string;
}) {
  return (
    <Carte style={styles.tuile}>
      <View style={[styles.tuileIcone, { backgroundColor: fond }]}>
        <Icone nom={icone} taille={18} couleur={couleur} />
      </View>
      <Text
        style={[theme.typographie.montantPetit, { color: theme.couleurs.textePrimaire }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {formaterMontant(montant)}
      </Text>
      <Text style={[theme.typographie.legende, { color: theme.couleurs.texteSecondaire }]} numberOfLines={1}>
        {label}
      </Text>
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
    paddingBottom: 12,
    gap: 12,
  },
  selecteurMois: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  moisTexte: {
    color: theme.couleurs.textePrimaire,
  },
  boutonMois: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.couleurs.surface,
    borderWidth: 1,
    borderColor: theme.couleurs.bordure,
  },
  boutonMoisAttenue: {
    opacity: 0.4,
  },
  corps: {
    paddingHorizontal: theme.espacements.contenu,
    gap: 16,
  },
  liste: {
    paddingHorizontal: theme.espacements.contenu,
    flexGrow: 1,
  },
  tuiles: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 4,
  },
  tuile: {
    flex: 1,
    minWidth: 0,
    padding: 12,
    gap: 6,
    alignItems: "flex-start",
  },
  tuileIcone: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  enteteSection: {
    color: theme.couleurs.texteSecondaire,
    paddingTop: 18,
    paddingBottom: 8,
    paddingHorizontal: 4,
  },
  // Les lignes d'un même jour forment une seule carte blanche.
  ligne: {
    backgroundColor: theme.couleurs.surface,
    borderColor: theme.couleurs.bordure,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 16,
  },
  ligneDebut: {
    borderTopLeftRadius: theme.rayons.carte,
    borderTopRightRadius: theme.rayons.carte,
    borderTopWidth: 1,
    paddingTop: 6,
  },
  ligneFin: {
    borderBottomLeftRadius: theme.rayons.carte,
    borderBottomRightRadius: theme.rayons.carte,
    borderBottomWidth: 1,
    paddingBottom: 6,
  },
});
