import { StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { Carte } from "./Carte";
import { EtatErreur } from "./EtatErreur";
import { Icone } from "./Icone";
import { Squelette } from "./Squelette";
import {
  LIB_CONSEILS_SCORE,
  LIB_CRITERES_SCORE,
  LIB_NIVEAUX_SCORE,
  LIB_POINTS_SUR,
  LIB_SCORE_EN_CONSTRUCTION_MSG,
  LIB_SCORE_ERREUR,
  LIB_SCORE_INDISPONIBLE_MSG,
  LIB_SCORE_SUR_100,
  LIB_SCORE_TITRE,
} from "@/constants/libelles";
import { useMonScore } from "@/hooks/useRequetes";
import type { NiveauScore, ScoreFiabilite } from "@/api/types";

/** Couleur du niveau (jauge et pastille). */
function couleurNiveau(niveau: NiveauScore): string {
  switch (niveau) {
    case "tres_fiable":
    case "fiable":
      return theme.couleurs.succes;
    case "correct":
      return theme.couleurs.avertissement;
    case "a_construire":
      return theme.couleurs.danger;
    default:
      return theme.couleurs.texteSecondaire;
  }
}

/** Jauge horizontale : `part` de 0 à 1. */
function Jauge({ part, couleur, epaisseur }: { part: number; couleur: string; epaisseur: number }) {
  const largeur = `${Math.round(Math.min(1, Math.max(0, part)) * 100)}%` as const;
  return (
    <View style={[styles.jaugeFond, { height: epaisseur, borderRadius: epaisseur }]}>
      <View style={{ width: largeur, height: epaisseur, borderRadius: epaisseur, backgroundColor: couleur }} />
    </View>
  );
}

/** Détail d'un critère, avec un conseil s'il n'est pas au maximum. */
function LigneCritere({ critere }: { critere: ScoreFiabilite["criteres"][number] }) {
  const complet = critere.points >= critere.maximum;
  return (
    <View style={styles.critere}>
      <View style={styles.critereEntete}>
        <Text style={[theme.typographie.corps2Medium, styles.textePrimaire, styles.flex]}>
          {LIB_CRITERES_SCORE[critere.cle]}
        </Text>
        <Text style={[theme.typographie.corps2Medium, styles.texteSecondaire]}>
          {LIB_POINTS_SUR(String(critere.points).replace(".", ","), critere.maximum)}
        </Text>
      </View>
      <Jauge
        part={critere.maximum > 0 ? critere.points / critere.maximum : 0}
        couleur={theme.couleurs.primaire}
        epaisseur={6}
      />
      {complet ? null : (
        <Text style={[theme.typographie.legende, styles.texteSecondaire]}>{LIB_CONSEILS_SCORE[critere.cle]}</Text>
      )}
    </View>
  );
}

/**
 * Score de fiabilité actuel du membre (profil). Le calcul est fait par le
 * serveur ; l'historique n'est visible que par l'admin.
 */
export function CarteScoreFiabilite() {
  const requete = useMonScore();

  if (requete.isPending) {
    return (
      <Carte style={styles.carte}>
        <Squelette width={180} height={18} />
        <Squelette height={44} rayon={12} />
        <Squelette height={120} rayon={12} />
      </Carte>
    );
  }
  if (requete.isError) {
    return (
      <Carte>
        <EtatErreur message={LIB_SCORE_ERREUR} onReessayer={() => void requete.refetch()} />
      </Carte>
    );
  }

  const { score, niveau, criteres } = requete.data;
  const couleur = couleurNiveau(niveau);
  const message =
    niveau === "en_construction"
      ? LIB_SCORE_EN_CONSTRUCTION_MSG
      : niveau === "indisponible"
        ? LIB_SCORE_INDISPONIBLE_MSG
        : null;

  return (
    <Carte style={styles.carte}>
      <View style={styles.entete}>
        <Icone nom="shield-checkmark-outline" taille={20} couleur={theme.couleurs.primaire} />
        <Text style={[theme.typographie.titre3, styles.textePrimaire]}>{LIB_SCORE_TITRE}</Text>
      </View>

      <View style={styles.resume}>
        {score !== null ? (
          <Text style={[theme.typographie.montantGrand, styles.textePrimaire]}>
            {score}
            <Text style={[theme.typographie.corps2Medium, styles.texteSecondaire]}> {LIB_SCORE_SUR_100}</Text>
          </Text>
        ) : null}
        <View style={[styles.pastille, { borderColor: couleur }]}>
          <Text style={[theme.typographie.legende, { color: couleur }]}>{LIB_NIVEAUX_SCORE[niveau]}</Text>
        </View>
      </View>
      {score !== null ? <Jauge part={score / 100} couleur={couleur} epaisseur={10} /> : null}
      {message ? <Text style={[theme.typographie.corps2, styles.texteSecondaire]}>{message}</Text> : null}

      {niveau === "indisponible" ? null : (
        <View style={styles.criteres}>
          {criteres.map((c) => (
            <LigneCritere key={c.cle} critere={c} />
          ))}
        </View>
      )}
    </Carte>
  );
}

const styles = StyleSheet.create({
  carte: {
    gap: 14,
  },
  entete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  resume: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  pastille: {
    borderWidth: 1.5,
    borderRadius: theme.rayons.pastille,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  jaugeFond: {
    width: "100%",
    backgroundColor: theme.couleurs.bordure,
    overflow: "hidden",
  },
  criteres: {
    gap: 14,
    marginTop: 4,
  },
  critere: {
    gap: 6,
  },
  critereEntete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  flex: {
    flex: 1,
  },
  textePrimaire: {
    color: theme.couleurs.textePrimaire,
  },
  texteSecondaire: {
    color: theme.couleurs.texteSecondaire,
  },
});
