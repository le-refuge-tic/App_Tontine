import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ecran } from "@/components/Ecran";
import { Bouton } from "@/components/Bouton";
import { Carte } from "@/components/Carte";
import { Icone } from "@/components/Icone";
import { EtatErreur } from "@/components/EtatErreur";
import { Squelette } from "@/components/Squelette";
import { AcceptationConditions, ouvrirDocumentLegal } from "@/components/AcceptationConditions";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/hooks/useAuth";
import { useAccepterDocuments, useDocumentsLegaux, versionsDesDocuments } from "@/hooks/useRequetes";
import { ErreurApi } from "@/api";
import {
  LIB_ACCEPTER_ET_CONTINUER,
  LIB_CONDITIONS_MISES_A_JOUR,
  LIB_CONDITIONS_MISES_A_JOUR_TEXTE,
  LIB_ERREUR_ACCEPTATION,
  LIB_ERREUR_DOCUMENTS_LEGAUX,
  LIB_LIRE,
  LIB_SE_DECONNECTER,
} from "@/constants/libelles";
import { theme } from "@/theme";
import { hapticErreur, hapticSucces } from "@/utils/haptics";

/**
 * Membre connecté qui n'a pas accepté la version en cours des textes légaux
 * (`membre.documentsAAccepter` non vide). GateNavigation l'amène ici et l'y
 * garde tant qu'il n'a pas accepté.
 */
export default function AccepterConditions() {
  const { membre, seDeconnecter } = useAuth();
  const documents = useDocumentsLegaux();
  const accepter = useAccepterDocuments();
  const { afficher } = useToast();
  const [coche, setCoche] = useState(false);
  const [tentative, setTentative] = useState(false);

  const aAccepter = documents.data?.filter((d) => membre?.documentsAAccepter?.includes(d.type)) ?? [];
  const versions = versionsDesDocuments(documents.data);

  const valider = async () => {
    setTentative(true);
    if (!coche) {
      hapticErreur();
      return;
    }
    if (!versions) return;
    try {
      await accepter.mutateAsync(versions);
      hapticSucces();
      // GateNavigation quitte cet écran dès que le membre rechargé n'a plus rien à accepter.
    } catch (e) {
      // 400 : les textes ont changé entre-temps → on recharge les nouveaux.
      if (e instanceof ErreurApi && e.statut === 400) void documents.refetch();
      afficher(e instanceof ErreurApi ? e.message : LIB_ERREUR_ACCEPTATION, "erreur");
    }
  };

  return (
    <Ecran>
      <View style={styles.contenu}>
        <View style={styles.haut}>
          <View style={styles.rond}>
            <Icone nom="document-text-outline" taille={30} couleur={theme.couleurs.primaire} />
          </View>
          <Text style={[theme.typographie.titre, styles.titre]}>{LIB_CONDITIONS_MISES_A_JOUR}</Text>
          <Text style={[theme.typographie.corps2, styles.sousTitre]}>{LIB_CONDITIONS_MISES_A_JOUR_TEXTE}</Text>

          {documents.isPending ? (
            <View style={styles.liste}>
              <Squelette height={56} rayon={16} />
              <Squelette height={56} rayon={16} />
            </View>
          ) : documents.isError ? (
            <EtatErreur message={LIB_ERREUR_DOCUMENTS_LEGAUX} onReessayer={() => void documents.refetch()} />
          ) : (
            <View style={styles.liste}>
              {aAccepter.map((d) => (
                <Carte key={d.type} onPress={() => ouvrirDocumentLegal(d.type)} style={styles.ligne}>
                  <Icone nom="reader-outline" taille={20} couleur={theme.couleurs.primaire} />
                  <Text style={[theme.typographie.corps2Medium, styles.nomDocument]}>{d.titre}</Text>
                  <Text style={[theme.typographie.legende, styles.lire]}>{LIB_LIRE}</Text>
                  <Icone nom="chevron-forward" taille={18} couleur={theme.couleurs.texteSecondaire} />
                </Carte>
              ))}
            </View>
          )}

          <AcceptationConditions coche={coche} onChange={setCoche} enErreur={tentative} />
        </View>

        <View style={styles.bas}>
          <Bouton
            libelle={LIB_ACCEPTER_ET_CONTINUER}
            chargement={accepter.isPending}
            desactive={!versions}
            onPress={valider}
          />
          <Bouton libelle={LIB_SE_DECONNECTER} variante="fantome" onPress={() => void seDeconnecter()} />
        </View>
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  contenu: {
    flex: 1,
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 32,
    paddingBottom: 24,
    justifyContent: "space-between",
    gap: 24,
  },
  haut: {
    gap: theme.espacements.interChamp,
  },
  rond: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.couleurs.primaireTresClair,
    alignItems: "center",
    justifyContent: "center",
  },
  titre: {
    color: theme.couleurs.textePrimaire,
  },
  sousTitre: {
    color: theme.couleurs.texteSecondaire,
  },
  liste: {
    gap: 10,
  },
  ligne: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  nomDocument: {
    flex: 1,
    color: theme.couleurs.textePrimaire,
  },
  lire: {
    color: theme.couleurs.texteSecondaire,
  },
  bas: {
    gap: 8,
  },
});
