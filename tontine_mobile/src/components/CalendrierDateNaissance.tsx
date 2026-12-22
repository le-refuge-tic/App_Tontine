import { useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  LIB_ANNEE_PRECEDENTE,
  LIB_ANNEE_SUIVANTE,
  LIB_KYC_CHANGER_ANNEE,
  LIB_KYC_CHANGER_MOIS,
  LIB_KYC_CHOISIR_ANNEE,
  LIB_MOIS_PRECEDENT,
  LIB_MOIS_SUIVANT,
} from "@/constants/libelles";
import { theme } from "@/theme";
import { MOIS_LONGS } from "@/utils/dates";
import { hapticSelection } from "@/utils/haptics";
import { datePartiesVersISO, type DateEnParties } from "@/utils/kyc";
import { GrilleCalendrier } from "./GrilleCalendrier";
import { Icone, type NomIcone } from "./Icone";

/** Année la plus ancienne proposée. */
export const ANNEE_MIN_NAISSANCE = 1900;

type Vue = "annees" | "mois" | "jours";

const ANNEES_PAR_LIGNE = 4;
const MOIS_PAR_LIGNE = 3;
const HAUTEUR_ANNEE = 48;
const HAUTEUR_MOIS = 52;
const GAP = 8;

interface Props {
  valeur: DateEnParties;
  /** Année la plus récente proposée (année en cours − âge minimum). */
  anneeMax: number;
  /** Appelé avec une date complète et qui existe, au choix du jour. */
  onChoisir: (date: DateEnParties) => void;
}

/** Coupe une liste en lignes de `n` éléments. */
function enLignes<T>(elements: T[], n: number): T[][] {
  const lignes: T[][] = [];
  for (let i = 0; i < elements.length; i += n) lignes.push(elements.slice(i, i + n));
  return lignes;
}

/**
 * Calendrier de la date de naissance, comme ceux des autres applications :
 * l'année d'abord (la naissance est loin), puis le mois, puis le jour. Le
 * titre ramène au niveau du dessus (jours → mois → années). Seules des dates
 * qui existent se choisissent.
 */
export function CalendrierDateNaissance({ valeur, anneeMax, onChoisir }: Props) {
  const dejaChoisie = valeur.annee !== null && valeur.mois !== null;
  const [vue, setVue] = useState<Vue>(dejaChoisie ? "jours" : "annees");
  const [annee, setAnnee] = useState(Math.min(valeur.annee ?? anneeMax, anneeMax));
  const [mois, setMois] = useState(valeur.mois ?? 1);

  const choisirAnnee = (a: number) => {
    hapticSelection();
    setAnnee(a);
    setVue("mois");
  };
  const choisirMois = (m: number) => {
    hapticSelection();
    setMois(m);
    setVue("jours");
  };
  const choisirJour = (jour: number) => {
    hapticSelection();
    onChoisir({ jour, mois, annee });
  };

  // Flèches : un mois (vue des jours) ou une année (vue des mois), dans les bornes.
  const decaler = (delta: -1 | 1) => {
    hapticSelection();
    if (vue === "mois") {
      setAnnee((a) => a + delta);
      return;
    }
    const total = annee * 12 + (mois - 1) + delta;
    setAnnee(Math.floor(total / 12));
    setMois((total % 12) + 1);
  };
  const debutAtteint = vue === "mois" ? annee <= ANNEE_MIN_NAISSANCE : annee <= ANNEE_MIN_NAISSANCE && mois <= 1;
  const finAtteinte = vue === "mois" ? annee >= anneeMax : annee >= anneeMax && mois >= 12;

  const titre =
    vue === "annees" ? LIB_KYC_CHOISIR_ANNEE : vue === "mois" ? String(annee) : `${MOIS_LONGS[mois - 1]} ${annee}`;
  const monter = () => {
    hapticSelection();
    setVue(vue === "jours" ? "mois" : "annees");
  };

  return (
    <View style={styles.racine}>
      <View style={styles.entete}>
        {vue !== "annees" ? (
          <BoutonFleche
            nom="chevron-back"
            libelle={vue === "mois" ? LIB_ANNEE_PRECEDENTE : LIB_MOIS_PRECEDENT}
            desactive={debutAtteint}
            onPress={() => decaler(-1)}
          />
        ) : null}
        <Pressable
          onPress={monter}
          disabled={vue === "annees"}
          accessibilityRole={vue === "annees" ? "header" : "button"}
          accessibilityLabel={vue === "annees" ? titre : `${titre}. ${vue === "jours" ? LIB_KYC_CHANGER_MOIS : LIB_KYC_CHANGER_ANNEE}`}
          style={({ pressed }) => [styles.titre, pressed && styles.presse]}
        >
          <Text style={[theme.typographie.titre2, styles.titreTexte]} numberOfLines={1}>
            {titre}
          </Text>
          {vue !== "annees" ? <Icone nom="chevron-down" taille={18} couleur={theme.couleurs.textePrimaire} /> : null}
        </Pressable>
        {vue !== "annees" ? (
          <BoutonFleche
            nom="chevron-forward"
            libelle={vue === "mois" ? LIB_ANNEE_SUIVANTE : LIB_MOIS_SUIVANT}
            desactive={finAtteinte}
            onPress={() => decaler(1)}
          />
        ) : null}
      </View>

      {vue === "annees" ? (
        <VueAnnees anneeMax={anneeMax} choisie={valeur.annee} visee={annee} onChoisir={choisirAnnee} />
      ) : vue === "mois" ? (
        <VueMois choisi={valeur.annee === annee ? valeur.mois : null} onChoisir={choisirMois} />
      ) : (
        <VueJours
          annee={annee}
          mois={mois}
          choisi={valeur.annee === annee && valeur.mois === mois ? valeur.jour : null}
          onChoisir={choisirJour}
        />
      )}
    </View>
  );
}

function BoutonFleche({
  nom,
  libelle,
  desactive,
  onPress,
}: {
  nom: NomIcone;
  libelle: string;
  desactive: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={desactive}
      accessibilityRole="button"
      accessibilityLabel={libelle}
      accessibilityState={{ disabled: desactive }}
      hitSlop={8}
      style={({ pressed }) => [styles.fleche, desactive && styles.desactive, pressed && styles.presse]}
    >
      <Icone nom={nom} taille={22} couleur={theme.couleurs.textePrimaire} />
    </Pressable>
  );
}

/** Case choisissable (année, mois ou jour) : bordure, orange si choisie. */
function Case({
  texte,
  libelle,
  choisie,
  onPress,
  style,
}: {
  texte: string;
  libelle?: string;
  choisie: boolean;
  onPress: () => void;
  style?: object;
}) {
  const c = theme.couleurs;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: choisie }}
      accessibilityLabel={libelle ?? texte}
      style={({ pressed }) => [styles.case, choisie && styles.caseChoisie, pressed && styles.presse, style]}
    >
      <Text
        style={[theme.typographie.corpsMedium, { color: choisie ? c.texteSurDecision : c.textePrimaire }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.2}
      >
        {texte}
      </Text>
    </Pressable>
  );
}

/** Années de la plus récente à la plus ancienne ; s'ouvre sur l'année visée. */
function VueAnnees({
  anneeMax,
  choisie,
  visee,
  onChoisir,
}: {
  anneeMax: number;
  choisie: number | null;
  visee: number;
  onChoisir: (annee: number) => void;
}) {
  const defilement = useRef<ComponentRef<typeof ScrollView>>(null);
  const annees = Array.from({ length: Math.max(anneeMax - ANNEE_MIN_NAISSANCE + 1, 1) }, (_, i) => anneeMax - i);
  const ligneVisee = Math.floor((anneeMax - visee) / ANNEES_PAR_LIGNE);

  return (
    <ScrollView
      ref={defilement}
      style={styles.annees}
      contentContainerStyle={styles.lignes}
      onLayout={() => {
        // Une ligne au-dessus de l'année visée reste visible.
        const y = Math.max(0, ligneVisee - 1) * (HAUTEUR_ANNEE + GAP);
        defilement.current?.scrollTo({ y, animated: false });
      }}
    >
      {enLignes(annees, ANNEES_PAR_LIGNE).map((ligne) => (
        <View key={ligne[0]} style={styles.ligne}>
          {ligne.map((a) => (
            <Case key={a} texte={String(a)} choisie={a === choisie} onPress={() => onChoisir(a)} style={styles.caseAnnee} />
          ))}
          {/* Dernière ligne incomplète : cases vides pour garder la largeur. */}
          {Array.from({ length: ANNEES_PAR_LIGNE - ligne.length }, (_, i) => (
            <View key={`vide-${i}`} style={styles.vide} />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

function VueMois({ choisi, onChoisir }: { choisi: number | null; onChoisir: (mois: number) => void }) {
  const mois = MOIS_LONGS.map((nom, i) => ({ nom, numero: i + 1 }));
  return (
    <View style={styles.lignes}>
      {enLignes(mois, MOIS_PAR_LIGNE).map((ligne) => (
        <View key={ligne[0]!.numero} style={styles.ligne}>
          {ligne.map((m) => (
            <Case
              key={m.numero}
              texte={m.nom}
              choisie={m.numero === choisi}
              onPress={() => onChoisir(m.numero)}
              style={styles.caseMois}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

function VueJours({
  annee,
  mois,
  choisi,
  onChoisir,
}: {
  annee: number;
  mois: number;
  choisi: number | null;
  onChoisir: (jour: number) => void;
}) {
  // Jour 0 du mois suivant = dernier jour du mois (29 février compris).
  const nombre = new Date(Date.UTC(annee, mois, 0)).getUTCDate();
  const jours = Array.from({ length: nombre }, (_, i) => i + 1);
  const versISO = (jour: number) => datePartiesVersISO({ jour, mois, annee }) ?? "";

  return (
    <GrilleCalendrier
      jours={jours}
      lireDate={versISO}
      sansNomPremierMois
      rendreJour={(jour, taille) => (
        <Case
          texte={String(jour)}
          libelle={`${jour} ${MOIS_LONGS[mois - 1]} ${annee}`}
          choisie={jour === choisi}
          onPress={() => onChoisir(jour)}
          style={{ width: taille, height: taille }}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  racine: {
    gap: 16,
    minHeight: 340,
  },
  entete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  titre: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
  },
  titreTexte: {
    color: theme.couleurs.textePrimaire,
  },
  fleche: {
    width: 44,
    height: 44,
    borderRadius: theme.rayons.case,
    borderWidth: 1.5,
    borderColor: theme.couleurs.bordureForte,
    alignItems: "center",
    justifyContent: "center",
  },
  desactive: {
    opacity: 0.35,
  },
  presse: {
    opacity: 0.7,
  },
  annees: {
    maxHeight: 6 * (HAUTEUR_ANNEE + GAP),
  },
  lignes: {
    gap: GAP,
  },
  ligne: {
    flexDirection: "row",
    gap: GAP,
  },
  case: {
    borderRadius: theme.rayons.case,
    borderWidth: 1.5,
    borderColor: theme.couleurs.bordureForte,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  caseChoisie: {
    backgroundColor: theme.couleurs.decision,
    borderColor: theme.couleurs.decision,
  },
  caseAnnee: {
    flex: 1,
    height: HAUTEUR_ANNEE,
  },
  caseMois: {
    flex: 1,
    height: HAUTEUR_MOIS,
  },
  vide: {
    flex: 1,
  },
});
