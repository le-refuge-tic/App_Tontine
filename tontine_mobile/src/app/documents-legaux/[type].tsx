import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Ecran } from "@/components/Ecran";
import { BandeauRetour } from "@/components/BandeauRetour";
import { EtatErreur } from "@/components/EtatErreur";
import { Squelette } from "@/components/Squelette";
import { TexteDocumentLegal } from "@/components/TexteDocumentLegal";
import { useDocumentsLegaux } from "@/hooks/useRequetes";
import { LIB_DOCUMENT_INTROUVABLE, LIB_ERREUR_DOCUMENTS_LEGAUX } from "@/constants/libelles";
import { theme } from "@/theme";

/** Lecture d'un texte légal (CGU ou politique de confidentialité). Accessible connecté ou non. */
export default function DocumentLegalEcran() {
  const { type } = useLocalSearchParams<{ type: string }>();
  const documents = useDocumentsLegaux();
  const document = documents.data?.find((d) => d.type === type);

  return (
    <Ecran entete={<BandeauRetour titre={document?.titre} />}>
      <View style={styles.contenu}>
        {documents.isPending ? (
          <View style={styles.squelettes}>
            <Squelette height={22} width="70%" />
            <Squelette height={14} />
            <Squelette height={14} />
            <Squelette height={14} width="85%" />
            <Squelette height={18} width="55%" />
            <Squelette height={14} />
            <Squelette height={14} width="90%" />
          </View>
        ) : documents.isError ? (
          <EtatErreur message={LIB_ERREUR_DOCUMENTS_LEGAUX} onReessayer={() => void documents.refetch()} />
        ) : document ? (
          <View style={styles.texte}>
            <Text style={[theme.typographie.titre, styles.titre]}>{document.titre}</Text>
            <TexteDocumentLegal contenu={document.contenu} />
          </View>
        ) : (
          <Text style={[theme.typographie.corps2, styles.introuvable]}>{LIB_DOCUMENT_INTROUVABLE}</Text>
        )}
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  contenu: {
    flex: 1,
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 8,
    paddingBottom: 32,
  },
  squelettes: {
    gap: 12,
    paddingTop: 16,
  },
  texte: {
    paddingTop: 16,
    gap: 12,
  },
  titre: {
    color: theme.couleurs.textePrimaire,
  },
  introuvable: {
    color: theme.couleurs.texteSecondaire,
    paddingTop: 24,
  },
});
