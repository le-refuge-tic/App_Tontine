/**
 * Squelettes qui reprennent la forme exacte du contenu attendu, pour que le
 * passage « chargement → données » se fasse sans saut visuel.
 */
import { StyleSheet, View } from "react-native";
import { theme } from "@/theme";
import { FondFonce } from "./FondFonce";
import { Squelette } from "./Squelette";

const SUR_FONCE = theme.couleurs.voileSurFonce;
const JOURS_SEMAINE = 7;
const SEMAINES_CARNET = 5;

/** Solde de l'accueil, posé sur la carte bleu nuit : libellé, montant, cycle, deux boutons. */
export function SqueletteHero() {
  return (
    <View>
      <Squelette width="35%" height={14} couleur={SUR_FONCE} />
      <Squelette width="60%" height={40} rayon={12} couleur={SUR_FONCE} style={styles.marge6} />
      <View style={styles.heroStatut}>
        <Squelette width="30%" height={12} couleur={SUR_FONCE} />
        <Squelette width="100%" height={6} rayon={999} couleur={SUR_FONCE} />
      </View>
      <View style={styles.heroBoutons}>
        <Squelette height={52} rayon={theme.rayons.bouton} couleur={SUR_FONCE} style={styles.flex1} />
        <Squelette height={52} rayon={theme.rayons.bouton} couleur={SUR_FONCE} style={styles.flex1} />
      </View>
    </View>
  );
}

/** Carte de solde de Retirer (dégradé, libellé, grand montant). */
export function SqueletteSoldeRetrait() {
  return (
    <FondFonce style={styles.solde}>
      <Squelette width="40%" height={14} couleur={SUR_FONCE} />
      <Squelette width="65%" height={40} rayon={12} couleur={SUR_FONCE} />
      <Squelette width="45%" height={12} couleur={SUR_FONCE} />
    </FondFonce>
  );
}

/** Carte « Prochaine échéance » : pastille d'icône, deux lignes, montant. */
export function SqueletteEcheance() {
  return (
    <View style={[styles.carte, styles.ligneCarte]}>
      <Squelette width={44} height={44} rayon={theme.rayons.pastille} />
      <View style={styles.textes}>
        <Squelette width="55%" height={12} />
        <Squelette width="35%" height={14} />
      </View>
      <Squelette width={70} height={18} rayon={6} />
    </View>
  );
}

/** Carnet du mois : grille 7 colonnes de cases carrées + légende. */
export function SqueletteCarnet() {
  return (
    <View style={styles.carte}>
      <View style={styles.grille}>
        {Array.from({ length: SEMAINES_CARNET }).map((_, ligne) => (
          <View key={ligne} style={styles.rangee}>
            {Array.from({ length: JOURS_SEMAINE }).map((__, col) => (
              <View key={col} style={styles.case}>
                <Squelette height={1} rayon={theme.rayons.case} style={styles.caseRemplie} />
              </View>
            ))}
          </View>
        ))}
      </View>
      <View style={styles.legende}>
        {[50, 60, 50, 70].map((l, i) => (
          <Squelette key={i} width={l} height={10} />
        ))}
      </View>
    </View>
  );
}

/** Carte de projet : icône + nom, pastille, montant, barre de progression. */
export function SqueletteProjet() {
  return (
    <View style={[styles.carte, styles.projet]}>
      <View style={styles.ligneCarte}>
        <Squelette width={40} height={40} rayon={theme.rayons.pastille} />
        <Squelette width="50%" height={16} />
      </View>
      <Squelette width={60} height={22} rayon={999} />
      <View style={styles.montantProjet}>
        <Squelette width="40%" height={24} rayon={8} />
        <Squelette width="25%" height={12} />
      </View>
      <Squelette width="100%" height={8} rayon={999} />
    </View>
  );
}

/** Rangée de 3 tuiles de totaux du Rapport. */
export function SqueletteTuiles() {
  return (
    <View style={styles.tuiles}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.carte, styles.tuile]}>
          <Squelette width={32} height={32} rayon={10} />
          <Squelette width="80%" height={16} />
          <Squelette width="55%" height={10} />
        </View>
      ))}
    </View>
  );
}

/** Carte « Montant du jour » de Cotiser : pastille d'icône + libellé + montant. */
export function SqueletteMontantJour() {
  return (
    <View style={[styles.carte, styles.ligneCarte]}>
      <Squelette width={48} height={48} rayon={theme.rayons.pastille} />
      <View style={styles.textes}>
        <Squelette width="40%" height={12} />
        <Squelette width="55%" height={30} rayon={10} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroStatut: {
    marginTop: 20,
    gap: 8,
  },
  heroBoutons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 24,
  },
  solde: {
    padding: 22,
    gap: 10,
  },
  marge6: {
    marginTop: 6,
  },
  flex1: {
    flex: 1,
  },
  carte: {
    backgroundColor: theme.couleurs.surface,
    borderRadius: theme.rayons.carte,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.couleurs.bordure,
  },
  ligneCarte: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  textes: {
    flex: 1,
    gap: 8,
  },
  grille: {
    gap: 6,
  },
  rangee: {
    flexDirection: "row",
    gap: 6,
  },
  case: {
    flex: 1,
    aspectRatio: 1,
  },
  caseRemplie: {
    flex: 1,
    height: undefined,
  },
  legende: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 16,
  },
  projet: {
    gap: 12,
  },
  montantProjet: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  tuiles: {
    flexDirection: "row",
    gap: 10,
  },
  tuile: {
    flex: 1,
    padding: 12,
    gap: 8,
  },
});
