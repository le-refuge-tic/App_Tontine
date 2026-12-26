import { useState } from "react";
import { EtatErreur } from "@/components/EtatErreur";
import { Squelette } from "@/components/Squelette";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ecran } from "@/components/Ecran";
import { Carte } from "@/components/Carte";
import { SelecteurMise } from "@/components/SelecteurMise";
import { SelecteurDateDepart } from "@/components/SelecteurDateDepart";
import { ControleSegmente, type OptionSegmente } from "@/components/ControleSegmente";
import { Bouton } from "@/components/Bouton";
import { Icone, type NomIcone } from "@/components/Icone";
import { useToast } from "@/components/Toast";
import { theme } from "@/theme";
import {
  LIB_AJUSTER_PLUS_TARD,
  LIB_A_CHAQUE_PAIEMENT,
  LIB_CHOISIR_MA_MISE,
  LIB_COMBIEN_COTISEZ,
  LIB_COMMENCER_COTISATION,
  LIB_ERREUR_DEMARRER_COTISATION,
  LIB_ERREUR_REGLES_MISE,
  LIB_FONDS_CAISSE_NON_RENDU,
  LIB_GROUPE_INVITE_SANS_MISE,
  LIB_JOUR_DE_DEPART,
  LIB_MISE_MINIMUM,
  LIB_NOTE_31_JOURS,
  LIB_REGULARITE,
  LIB_REGULARITE_JOUR,
  LIB_REGULARITE_MOIS,
  LIB_REGULARITE_SEMAINE,
  LIB_VERROUILLE_CHAQUE_CYCLE,
} from "@/constants/libelles";
import { DELAI_MAX_DEPART_JOURS, MISE_INITIALE, PAS_MISE, PUCES_MISE } from "@/constants/app";
import { useAujourdhui } from "@/hooks/useAujourdhui";
import { ajouterJoursISO } from "@/utils/dates";
import { formaterMontant } from "@/utils/formaterMontant";
import { useCreerSouscription, useReglesMise } from "@/hooks/useRequetes";
import { ErreurApi } from "@/api";
import type { Regularite } from "@/api/types";
import { hapticSucces } from "@/utils/haptics";

const OPTIONS_REGULARITE: OptionSegmente[] = [
  { valeur: "jour", libelle: LIB_REGULARITE_JOUR },
  { valeur: "semaine", libelle: LIB_REGULARITE_SEMAINE },
  { valeur: "mois", libelle: LIB_REGULARITE_MOIS },
];

export default function ChoisirMise() {
  // Mise minimale lue sur le serveur (GET /souscriptions/regles) : aucune limite en dur.
  const regles = useReglesMise();
  const miseMinimale = regles.data?.miseMinimale;
  // null = pas encore touchée : on part de MISE_INITIALE, relevée au minimum si besoin.
  const [miseChoisie, setMise] = useState<number | null>(null);
  const mise = miseChoisie ?? Math.max(MISE_INITIALE, miseMinimale ?? 0);
  const [regularite, setRegularite] = useState<Regularite>("jour");
  // Jour de départ du premier cycle : d'aujourd'hui à DELAI_MAX_DEPART_JOURS plus tard.
  const aujourdhui = useAujourdhui();
  const [dateChoisie, setDateDebut] = useState<string | null>(null);
  // Jour choisi devenu passé (page laissée ouverte jusqu'au lendemain) → aujourd'hui.
  const dateDebut = dateChoisie !== null && dateChoisie >= aujourdhui ? dateChoisie : aujourdhui;
  const creer = useCreerSouscription();
  const { afficher } = useToast();

  // `mise` est toujours une valeur valide (mise à jour uniquement quand SelecteurMise
  // valide, via onChange). Le bouton reste désactivé tant que le minimum n'est pas connu.
  const miseValide = miseMinimale !== undefined && mise >= miseMinimale;

  const commencer = async () => {
    if (!miseValide) return;
    try {
      await creer.mutateAsync({ miseBase: mise, regularite, dateDebut });
      hapticSucces();
      // Ne pas naviguer ici : GateNavigation détecte la nouvelle souscription
      // dès que useEtatSouscription repasse à "oui" et redirige vers l'accueil.
    } catch (e) {
      const msg = e instanceof ErreurApi ? e.message : LIB_ERREUR_DEMARRER_COTISATION;
      afficher(msg, "erreur");
    }
  };

  return (
    <Ecran defilement entete={<Text style={[theme.typographie.titre2, styles.titre]} accessibilityRole="header">{LIB_CHOISIR_MA_MISE}</Text>}>
      <View style={styles.contenu}>
        <View style={styles.formulaire}>
          <Text style={[theme.typographie.titre2, styles.titre]}>{LIB_COMBIEN_COTISEZ}</Text>
          <Text style={[theme.typographie.corps2, styles.sousTitre, { color: theme.couleurs.texteSecondaire }]}>
            {LIB_AJUSTER_PLUS_TARD}
          </Text>

          {miseMinimale !== undefined ? (
            <>
              <SelecteurMise valeur={mise} onChange={setMise} minimum={miseMinimale} pas={PAS_MISE} puces={PUCES_MISE} />
              <Text style={[theme.typographie.legende, { color: theme.couleurs.texteSecondaire }]}>
                {LIB_MISE_MINIMUM(formaterMontant(miseMinimale))}
              </Text>
            </>
          ) : regles.isError ? (
            <EtatErreur message={LIB_ERREUR_REGLES_MISE} onReessayer={() => void regles.refetch()} />
          ) : (
            <Squelette height={120} rayon={16} />
          )}

          <Text style={[theme.typographie.corps2Medium, styles.label, { color: theme.couleurs.texteSecondaire }]}>
            {LIB_REGULARITE}
          </Text>
          <ControleSegmente options={OPTIONS_REGULARITE} valeur={regularite} onChange={(v) => setRegularite(v as Regularite)} />

          <Text style={[theme.typographie.corps2Medium, styles.label, { color: theme.couleurs.texteSecondaire }]}>
            {LIB_JOUR_DE_DEPART}
          </Text>
          <Carte>
            <SelecteurDateDepart
              auPlusTot={aujourdhui}
              auPlusTard={ajouterJoursISO(aujourdhui, DELAI_MAX_DEPART_JOURS)}
              valeur={dateDebut}
              onChange={setDateDebut}
            />
          </Carte>

          <Carte style={styles.recap}>
            <LigneRecap icone="cash-outline" label={LIB_A_CHAQUE_PAIEMENT} valeur={formaterMontant(mise)} />
            <View style={styles.separateur} />
            <LigneRecap icone="lock-closed-outline" label={LIB_FONDS_CAISSE_NON_RENDU} valeur={LIB_VERROUILLE_CHAQUE_CYCLE} secondaire />
          </Carte>

          <View style={styles.note}>
            <Icone nom="information-circle-outline" taille={18} couleur={theme.couleurs.texteSecondaire} />
            <Text style={[theme.typographie.corps2, { color: theme.couleurs.texteSecondaire, flex: 1 }]}>
              {LIB_NOTE_31_JOURS}
            </Text>
          </View>
        </View>

        <View style={styles.bas}>
          <Bouton libelle={LIB_COMMENCER_COTISATION} chargement={creer.isPending} desactive={!miseValide} onPress={commencer} iconeDroite="arrow-forward-outline" />
          <Bouton libelle={LIB_GROUPE_INVITE_SANS_MISE} variante="fantome" onPress={() => router.push("/groupes")} />
        </View>
      </View>
    </Ecran>
  );
}

function LigneRecap({ icone, label, valeur, secondaire }: { icone: NomIcone; label: string; valeur: string; secondaire?: boolean }) {
  return (
    <View style={styles.ligneRecap}>
      <View style={styles.ligneRecapGauche}>
        <Icone nom={icone} taille={20} couleur={theme.couleurs.primaire} style={{ flexShrink: 0 }} />
        <Text
          style={[theme.typographie.corps2Medium, { color: theme.couleurs.textePrimaire, flex: 1, flexShrink: 1 }]}
          numberOfLines={2}
        >
          {label}
        </Text>
      </View>
      <Text
        style={[
          secondaire ? theme.typographie.corps2 : theme.typographie.montantPetit,
          { color: secondaire ? theme.couleurs.texteSecondaire : theme.couleurs.textePrimaire, flexShrink: 0 },
        ]}
        numberOfLines={2}
      >
        {valeur}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  contenu: {
    flex: 1,
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 8,
  },
  formulaire: {
    paddingTop: 16,
    gap: theme.espacements.interChamp,
  },
  titre: {
    color: theme.couleurs.textePrimaire,
  },
  sousTitre: {
    marginBottom: 4,
  },
  label: {
    marginTop: 8,
  },
  recap: {
    marginTop: 4,
  },
  ligneRecap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    gap: 8,
  },
  ligneRecapGauche: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  separateur: {
    height: 1,
    backgroundColor: theme.couleurs.bordure,
  },
  note: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  bas: {
    paddingVertical: 24,
  },
});
