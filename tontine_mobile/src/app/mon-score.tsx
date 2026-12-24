import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import type { ScoreFiabilite } from "@/api/types";
import { BadgeNiveau } from "@/components/BadgeNiveau";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Bouton } from "@/components/Bouton";
import { Carte } from "@/components/Carte";
import { phraseProgression } from "@/components/CarteScoreAccueil";
import { Ecran } from "@/components/Ecran";
import { EtatErreur } from "@/components/EtatErreur";
import { FondFonce } from "@/components/FondFonce";
import { Icone, type NomIcone } from "@/components/Icone";
import { ParcoursNiveaux, etapesNiveaux } from "@/components/ParcoursNiveaux";
import { SectionTitre } from "@/components/SectionTitre";
import { Squelette } from "@/components/Squelette";
import { ENTREE_BADGE_NIVEAU } from "@/constants/animations";
import {
  LIB_COMMENCER_NOUVEAU_CYCLE,
  LIB_COTISER,
  LIB_NIVEAUX_SCORE,
  LIB_SCORE_ACQUIS,
  LIB_SCORE_ACTIONS,
  LIB_SCORE_COMMENT,
  LIB_SCORE_DES,
  LIB_SCORE_ERREUR,
  LIB_SCORE_EXPLICATIONS,
  LIB_SCORE_FELICITATIONS,
  LIB_SCORE_GAGNER,
  LIB_SCORE_INDISPONIBLE_MSG,
  LIB_SCORE_JUSQU_A,
  LIB_SCORE_OBJECTIF,
  LIB_SCORE_OBJECTIF_PROCHAIN,
  LIB_SCORE_SERIE,
  LIB_SCORE_SERIE_VIDE,
  LIB_SCORE_SUR_100,
  LIB_SCORE_TITRE,
} from "@/constants/libelles";
import { useNouveauNiveau } from "@/hooks/useNouveauNiveau";
import { useMonScore } from "@/hooks/useRequetes";
import { theme } from "@/theme";
import { hapticSelection, hapticSucces } from "@/utils/haptics";

/** Score du membre, présenté comme une progression. Tout est calculé par le serveur. */
export default function MonScore() {
  const requete = useMonScore();
  return (
    <Ecran entete={<BandeauRetour titre={LIB_SCORE_TITRE} />} paddingBas={24}>
      <View style={styles.contenu}>
        {requete.data ? (
          requete.data.niveau === "indisponible" ? (
            <Carte>
              <Text style={[theme.typographie.corps2, styles.secondaire]}>{LIB_SCORE_INDISPONIBLE_MSG}</Text>
            </Carte>
          ) : (
            <Progression score={requete.data} />
          )
        ) : requete.isError ? (
          <Carte sansPadding>
            <EtatErreur message={LIB_SCORE_ERREUR} onReessayer={() => void requete.refetch()} />
          </Carte>
        ) : (
          <>
            <Squelette height={280} rayon={theme.rayons.carte} />
            <Squelette height={120} rayon={theme.rayons.carte} />
            <Squelette height={240} rayon={theme.rayons.carte} />
          </>
        )}
      </View>
    </Ecran>
  );
}

function Progression({ score }: { score: ScoreFiabilite }) {
  const { etatCycle, scorePossible, serieJours } = score;
  // Inutile de montrer un objectif déjà atteint, ou un cycle déjà tout payé.
  const objectifUtile = scorePossible !== null && etatCycle !== "boucle" && scorePossible > (score.score ?? 0);

  return (
    <Animated.View entering={FadeIn.duration(280)} style={styles.blocs}>
      <Resume score={score} />

      <View style={styles.tuiles}>
        <Tuile
          icone="flame"
          valeur={serieJours > 0 ? serieJours : null}
          texte={serieJours > 0 || etatCycle !== "a_payer" ? LIB_SCORE_SERIE(serieJours) : LIB_SCORE_SERIE_VIDE}
        />
        {objectifUtile ? (
          <Tuile
            icone="flag"
            valeur={scorePossible}
            texte={etatCycle === "a_payer" ? LIB_SCORE_OBJECTIF : LIB_SCORE_OBJECTIF_PROCHAIN}
          />
        ) : null}
      </View>

      {etatCycle === "a_payer" ? (
        <Bouton libelle={LIB_COTISER} onPress={() => router.push("/cotiser")} />
      ) : etatCycle === "aucun" || etatCycle === "boucle" ? (
        <Bouton libelle={LIB_COMMENCER_NOUVEAU_CYCLE} onPress={() => router.push("/nouveau-cycle")} />
      ) : null}

      <SectionTitre titre={LIB_SCORE_GAGNER} />
      <Carte style={styles.actions}>
        {score.criteres
          .filter((c) => c.maximum > 0)
          .map((c) => (
            <LigneAction key={c.cle} critere={c} />
          ))}
      </Carte>

      <Explications seuils={score.seuils} />
    </Animated.View>
  );
}

/** Zone bleu nuit : badge du niveau, points, chemin des niveaux, étape suivante. */
function Resume({ score }: { score: ScoreFiabilite }) {
  const { nouveau, marquerVu } = useNouveauNiveau(score.niveau);
  const niveau = LIB_NIVEAUX_SCORE[score.niveau];

  // Nouveau niveau : fêté tant que l'écran reste ouvert, mémorisé en partant.
  useEffect(() => {
    if (!nouveau) return;
    hapticSucces();
    return marquerVu;
  }, [nouveau, marquerVu]);

  return (
    <FondFonce style={styles.resume}>
      <Animated.View key={nouveau ? "nouveau" : "connu"} entering={nouveau ? ENTREE_BADGE_NIVEAU : undefined}>
        <BadgeNiveau niveau={score.niveau} taille={84} />
      </Animated.View>
      <View style={styles.centre}>
        <Text style={[theme.typographie.titre, styles.blanc]}>{niveau}</Text>
        {score.score !== null ? (
          <Text style={[theme.typographie.heroMontant, styles.blanc]}>
            {score.score}
            <Text style={[theme.typographie.corpsMedium, styles.surFonce]}> {LIB_SCORE_SUR_100}</Text>
          </Text>
        ) : null}
      </View>
      <ParcoursNiveaux score={score.score} niveau={score.niveau} seuils={score.seuils} />
      <Text style={[theme.typographie.corps2Medium, styles.surFonceFort, styles.texteCentre]}>
        {nouveau ? LIB_SCORE_FELICITATIONS(niveau) : phraseProgression(score)}
      </Text>
    </FondFonce>
  );
}

function Tuile({ icone, valeur, texte }: { icone: NomIcone; valeur: number | null; texte: string }) {
  return (
    <Carte style={styles.tuile}>
      <View style={styles.tuileHaut}>
        <Icone nom={icone} taille={24} couleur={theme.couleurs.primaire} />
        {valeur !== null ? <Text style={[theme.typographie.montantGrand, styles.primaire]}>{valeur}</Text> : null}
      </View>
      <Text style={[theme.typographie.corps2, styles.secondaire]}>{texte}</Text>
    </Carte>
  );
}

/** Une façon de gagner des points : ce qu'il reste à gagner, ou « Acquis ». */
function LigneAction({ critere }: { critere: ScoreFiabilite["criteres"][number] }) {
  const { titre, detail } = LIB_SCORE_ACTIONS[critere.cle];
  const acquis = critere.aGagner <= 0;
  return (
    <View style={styles.action} accessible>
      <View style={[styles.rond, acquis && styles.rondAcquis]}>
        <Icone
          nom={acquis ? "checkmark" : "add"}
          taille={20}
          couleur={acquis ? theme.couleurs.succes : theme.couleurs.primaire}
        />
      </View>
      <View style={styles.actionTextes}>
        <Text style={[theme.typographie.corps2Medium, styles.primaire]}>{titre}</Text>
        {acquis ? null : <Text style={[theme.typographie.legende, styles.secondaire]}>{detail}</Text>}
      </View>
      <Text style={[theme.typographie.corps2Medium, acquis ? styles.succes : styles.primaire]}>
        {acquis ? LIB_SCORE_ACQUIS : LIB_SCORE_JUSQU_A(critere.aGagner)}
      </Text>
    </View>
  );
}

/** « Comment ça marche ? », replié au départ. */
function Explications({ seuils }: { seuils: ScoreFiabilite["seuils"] }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <Carte sansPadding>
      <Pressable
        onPress={() => {
          hapticSelection();
          setOuvert((o) => !o);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: ouvert }}
        style={styles.explicationsEntete}
      >
        <Text style={[theme.typographie.titre3, styles.primaire, styles.flex]}>{LIB_SCORE_COMMENT}</Text>
        <Icone nom={ouvert ? "chevron-up" : "chevron-down"} taille={20} />
      </Pressable>
      {ouvert ? (
        <Animated.View entering={FadeIn.duration(200)} style={styles.explications}>
          {LIB_SCORE_EXPLICATIONS.map((phrase) => (
            <Text key={phrase} style={[theme.typographie.corps2, styles.secondaire]}>
              {phrase}
            </Text>
          ))}
          {etapesNiveaux(seuils).map((e) => (
            <View key={e.niveau} style={styles.niveau}>
              <BadgeNiveau niveau={e.niveau} taille={30} />
              <Text style={[theme.typographie.corps2Medium, styles.primaire, styles.flex]}>
                {LIB_NIVEAUX_SCORE[e.niveau]}
              </Text>
              <Text style={[theme.typographie.corps2, styles.secondaire]}>{LIB_SCORE_DES(e.seuil)}</Text>
            </View>
          ))}
        </Animated.View>
      ) : null}
    </Carte>
  );
}

const styles = StyleSheet.create({
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 8,
    gap: theme.espacements.interBloc,
  },
  blocs: {
    gap: theme.espacements.interBloc,
  },
  resume: {
    alignItems: "center",
    paddingVertical: 24,
    paddingHorizontal: 20,
    gap: 16,
  },
  centre: {
    alignItems: "center",
  },
  texteCentre: {
    textAlign: "center",
  },
  tuiles: {
    flexDirection: "row",
    gap: theme.espacements.interCarte,
  },
  tuile: {
    flex: 1,
    padding: 16,
    gap: 6,
  },
  tuileHaut: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  actions: {
    gap: 16,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  actionTextes: {
    flex: 1,
    minWidth: 0,
  },
  rond: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.couleurs.primaireTresClair,
  },
  rondAcquis: {
    backgroundColor: theme.couleurs.succesClair,
  },
  explicationsEntete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 20,
  },
  explications: {
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  niveau: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  primaire: {
    color: theme.couleurs.textePrimaire,
  },
  secondaire: {
    color: theme.couleurs.texteSecondaire,
  },
  succes: {
    color: theme.couleurs.succes,
  },
  blanc: {
    color: theme.couleurs.blanc,
  },
  surFonce: {
    color: theme.couleurs.texteSurFonce,
  },
  surFonceFort: {
    color: theme.couleurs.texteSurFonceFort,
  },
});
