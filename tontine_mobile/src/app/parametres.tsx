import { useState } from "react";
import { router } from "expo-router";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ErreurApi } from "@/api";
import { ouvrirDocumentLegal } from "@/components/AcceptationConditions";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Bouton } from "@/components/Bouton";
import { Carte } from "@/components/Carte";
import { Champ } from "@/components/Champ";
import { ChoixDansListe } from "@/components/ChoixDansListe";
import { DefinirCodeRetrait } from "@/components/DefinirCodeRetrait";
import { FeuilleBasse } from "@/components/FeuilleBasse";
import { GroupeReglages, LigneInterrupteur, LigneReglage } from "@/components/GroupeReglages";
import { SectionTitre } from "@/components/SectionTitre";
import { Squelette } from "@/components/Squelette";
import { useToast } from "@/components/Toast";
import { VERSION_APP } from "@/constants/app";
import {
  LIB_ANNULER,
  LIB_AUTRES_APPAREILS,
  LIB_AUTRES_APPAREILS_CONFIRMER,
  LIB_AUTRES_APPAREILS_DESCRIPTION,
  LIB_AUTRES_APPAREILS_FAIT,
  LIB_CGU_LIEN,
  LIB_CHANGER_LE_MDP,
  LIB_CHANGER_MON_MDP,
  LIB_CODE_RETRAIT_TITRE,
  LIB_CONFIDENTIALITE_LIEN,
  LIB_CONFIRMER,
  LIB_CONFIRMER_DECONNEXION,
  LIB_CRITERES_MDP,
  LIB_DECONNECTER,
  LIB_DECONNEXION,
  LIB_DEFINIR_CODE_RETRAIT,
  LIB_ENREGISTRER,
  LIB_ERREUR_AUTRES_APPAREILS,
  LIB_ERREUR_CHANGER_MDP,
  LIB_ERREUR_CHANGER_NOM,
  LIB_ERREUR_NOM,
  LIB_KYC_LIGNE_PARAMETRES,
  LIB_KYC_STATUTS,
  LIB_MASQUER_SOLDES,
  LIB_MASQUER_SOLDES_DESCRIPTION,
  LIB_MDP_ACTUEL,
  LIB_MDP_MODIFIE,
  LIB_MEMBRE_DEPUIS,
  LIB_MODIFIER_MON_NOM,
  LIB_MOYENS_PREFERES,
  LIB_MOYENS_PREFERES_NOTE,
  LIB_MOYEN_PREFERE_DEPOT,
  LIB_MOYEN_PREFERE_RETRAIT,
  LIB_NIVEAUX_SCORE,
  LIB_NOM_COMPLET,
  LIB_NOM_MODIFIE,
  LIB_NOUVEAU_MDP,
  LIB_NUMERO,
  LIB_OUTILS_REVOIR_PRESENTATION,
  LIB_PARAMETRES,
  LIB_PAYS,
  LIB_SCORE_TITRE,
  LIB_SECTION_AIDE,
  LIB_SECTION_COMPTE,
  LIB_SECTION_PREFERENCES,
  LIB_SECTION_SECURITE,
  LIB_SE_DECONNECTER,
  LIB_VERSION,
  LIB_VIBRATIONS,
  LIB_VIBRATIONS_DESCRIPTION,
} from "@/constants/libelles";
import { useAuth } from "@/hooks/useAuth";
import { useMoyenDepot, useMoyenRetrait } from "@/hooks/useMoyensPaiement";
import { useChangerPassword, useDeconnecterAutresAppareils, useModifierNom, useMonScore } from "@/hooks/useRequetes";
import { theme } from "@/theme";
import { formaterMoisAnnee } from "@/utils/dates";
import { hapticErreur, hapticSucces } from "@/utils/haptics";
import { enregistrerPreference, usePreference } from "@/utils/preferencesAffichage";
import { reinitialiserPresentation } from "@/utils/presentation";
import { formaterTelephoneAffichage } from "@/utils/telephone";

type Feuille = "nom" | "password" | "code" | null;

export default function Parametres() {
  const { bottom } = useSafeAreaInsets();
  const { membre, seDeconnecter } = useAuth();
  const { afficher } = useToast();
  const score = useMonScore(membre !== null && membre.role !== "admin");
  const autresAppareils = useDeconnecterAutresAppareils();
  const masquerSoldes = usePreference("masquerSoldes");
  const vibrations = usePreference("vibrations");
  const moyenDepot = useMoyenDepot();
  const moyenRetrait = useMoyenRetrait();

  const [feuille, setFeuille] = useState<Feuille>(null);
  // Change à chaque ouverture : les formulaires repartent vides.
  const [ouverture, setOuverture] = useState(0);

  const ouvrir = (f: Feuille) => {
    setOuverture((n) => n + 1);
    setFeuille(f);
  };
  const fermer = () => setFeuille(null);

  const confirmerDeconnexion = () =>
    Alert.alert(LIB_DECONNEXION, LIB_CONFIRMER_DECONNEXION, [
      { text: LIB_ANNULER, style: "cancel" },
      { text: LIB_DECONNEXION, style: "destructive", onPress: () => void seDeconnecter() },
    ]);

  const confirmerAutresAppareils = () =>
    Alert.alert(LIB_AUTRES_APPAREILS, LIB_AUTRES_APPAREILS_CONFIRMER, [
      { text: LIB_ANNULER, style: "cancel" },
      {
        text: LIB_DECONNECTER,
        style: "destructive",
        onPress: () =>
          autresAppareils.mutate(undefined, {
            onSuccess: () => {
              hapticSucces();
              afficher(LIB_AUTRES_APPAREILS_FAIT, "succes");
            },
            onError: (e) => {
              hapticErreur();
              afficher(e instanceof ErreurApi ? e.message : LIB_ERREUR_AUTRES_APPAREILS, "erreur");
            },
          }),
      },
    ]);

  const moyensDisponibles = moyenDepot.moyens.length > 0 || moyenRetrait.moyens.length > 0;

  return (
    <>
      <SafeAreaView style={styles.racine} edges={["top"]}>
        <View style={styles.entete}>
          <BandeauRetour titre={LIB_PARAMETRES} />
        </View>
        <ScrollView contentContainerStyle={[styles.liste, { paddingBottom: 48 + bottom }]} showsVerticalScrollIndicator={false}>
          <Carte style={styles.identite}>
            <View style={styles.avatar}>
              <Text style={[theme.typographie.montantMoyen, styles.initiale]}>
                {(membre?.nom?.[0] ?? "?").toUpperCase()}
              </Text>
            </View>
            {membre ? (
              <Text style={[theme.typographie.titre2, styles.nom]}>{membre.nom}</Text>
            ) : (
              // Membre pas encore chargé (serveur qui se réveille) : il se
              // remplit tout seul dès que le serveur répond.
              <Squelette width={160} height={20} />
            )}
          </Carte>

          {membre ? (
            <GroupeReglages titre={LIB_SECTION_COMPTE}>
              {membre.role !== "admin" ? (
                <LigneReglage
                  icone="trophy-outline"
                  libelle={LIB_SCORE_TITRE}
                  valeur={score.data ? LIB_NIVEAUX_SCORE[score.data.niveau] : undefined}
                  onPress={() => router.push("/mon-score")}
                />
              ) : null}
              <LigneReglage icone="person-outline" libelle={LIB_MODIFIER_MON_NOM} onPress={() => ouvrir("nom")} />
              <LigneReglage
                icone="call-outline"
                libelle={LIB_NUMERO}
                valeur={formaterTelephoneAffichage(membre.phone, membre.pays)}
              />
              {membre.pays ? <LigneReglage icone="flag-outline" libelle={LIB_PAYS} valeur={membre.pays.nom} /> : null}
              <LigneReglage
                icone="calendar-outline"
                libelle={LIB_MEMBRE_DEPUIS}
                valeur={formaterMoisAnnee(membre.dateInscription)}
              />
              {membre.kyc && membre.role !== "admin" ? (
                <LigneReglage
                  icone="shield-checkmark-outline"
                  libelle={LIB_KYC_LIGNE_PARAMETRES}
                  valeur={LIB_KYC_STATUTS[membre.kyc.statut]}
                  onPress={() => router.push("/verifier-identite")}
                />
              ) : null}
            </GroupeReglages>
          ) : null}

          <GroupeReglages titre={LIB_SECTION_SECURITE}>
            <LigneReglage icone="keypad-outline" libelle={LIB_DEFINIR_CODE_RETRAIT} onPress={() => ouvrir("code")} />
            <LigneReglage icone="lock-closed-outline" libelle={LIB_CHANGER_MON_MDP} onPress={() => ouvrir("password")} />
            <LigneReglage
              icone="phone-portrait-outline"
              libelle={LIB_AUTRES_APPAREILS}
              description={LIB_AUTRES_APPAREILS_DESCRIPTION}
              onPress={confirmerAutresAppareils}
            />
          </GroupeReglages>

          <GroupeReglages titre={LIB_SECTION_PREFERENCES}>
            <LigneInterrupteur
              icone="eye-off-outline"
              libelle={LIB_MASQUER_SOLDES}
              description={LIB_MASQUER_SOLDES_DESCRIPTION}
              actif={masquerSoldes}
              onChange={(v) => enregistrerPreference("masquerSoldes", v)}
            />
            <LigneInterrupteur
              icone="pulse-outline"
              libelle={LIB_VIBRATIONS}
              description={LIB_VIBRATIONS_DESCRIPTION}
              actif={vibrations}
              onChange={(v) => enregistrerPreference("vibrations", v)}
            />
          </GroupeReglages>

          {moyensDisponibles ? (
            <View style={styles.moyens}>
              <SectionTitre titre={LIB_MOYENS_PREFERES} />
              <Text style={[theme.typographie.legende, styles.note]}>{LIB_MOYENS_PREFERES_NOTE}</Text>
              {moyenDepot.moyens.length > 0 ? (
                <ChoixDansListe
                  label={LIB_MOYEN_PREFERE_DEPOT}
                  titreFeuille={LIB_MOYEN_PREFERE_DEPOT}
                  icone="arrow-down-outline"
                  options={moyenDepot.moyens.map((m) => ({ valeur: m.id, libelle: m.libelle }))}
                  valeur={moyenDepot.moyenChoisi?.id ?? null}
                  onChange={moyenDepot.choisirParDefaut}
                />
              ) : null}
              {moyenRetrait.moyens.length > 0 ? (
                <ChoixDansListe
                  label={LIB_MOYEN_PREFERE_RETRAIT}
                  titreFeuille={LIB_MOYEN_PREFERE_RETRAIT}
                  icone="arrow-up-outline"
                  options={moyenRetrait.moyens.map((m) => ({ valeur: m.id, libelle: m.libelle }))}
                  valeur={moyenRetrait.moyenChoisi?.id ?? null}
                  onChange={moyenRetrait.choisirParDefaut}
                />
              ) : null}
            </View>
          ) : null}

          <GroupeReglages titre={LIB_SECTION_AIDE}>
            <LigneReglage icone="document-text-outline" libelle={LIB_CGU_LIEN} onPress={() => ouvrirDocumentLegal("cgu")} />
            <LigneReglage
              icone="shield-checkmark-outline"
              libelle={LIB_CONFIDENTIALITE_LIEN}
              onPress={() => ouvrirDocumentLegal("confidentialite")}
            />
            {/* GateNavigation ouvre la présentation, puis ramène à l'accueil. */}
            <LigneReglage
              icone="play-circle-outline"
              libelle={LIB_OUTILS_REVOIR_PRESENTATION}
              onPress={() => void reinitialiserPresentation()}
            />
          </GroupeReglages>

          <Bouton
            libelle={LIB_SE_DECONNECTER}
            variante="danger"
            iconeGauche="log-out-outline"
            onPress={confirmerDeconnexion}
          />
          <Text style={[theme.typographie.legende, styles.version]}>{LIB_VERSION(VERSION_APP)}</Text>
        </ScrollView>
      </SafeAreaView>

      <FeuilleBasse visible={feuille === "nom"} onClose={fermer}>
        <FormulaireNom key={ouverture} nomActuel={membre?.nom ?? ""} onTermine={fermer} />
      </FeuilleBasse>
      <FeuilleBasse visible={feuille === "password"} onClose={fermer}>
        <FormulairePassword key={ouverture} onTermine={fermer} />
      </FeuilleBasse>
      <FeuilleBasse visible={feuille === "code"} onClose={fermer}>
        <Text style={[theme.typographie.titre2, styles.titreFeuille]}>{LIB_CODE_RETRAIT_TITRE}</Text>
        <DefinirCodeRetrait key={ouverture} onTermine={fermer} />
      </FeuilleBasse>
    </>
  );
}

function FormulaireNom({ nomActuel, onTermine }: { nomActuel: string; onTermine: () => void }) {
  const modifier = useModifierNom();
  const { afficher } = useToast();
  const [nom, setNom] = useState(nomActuel);
  const [erreur, setErreur] = useState<string | null>(null);

  const enregistrer = async () => {
    const propre = nom.trim();
    if (propre.length < 2) {
      setErreur(LIB_ERREUR_NOM);
      hapticErreur();
      return;
    }
    setErreur(null);
    // Le nouveau nom est déjà affiché : la feuille se ferme sans attendre.
    onTermine();
    try {
      await modifier.mutateAsync(propre);
      hapticSucces();
      afficher(LIB_NOM_MODIFIE, "succes");
    } catch (e) {
      afficher(e instanceof ErreurApi ? e.message : LIB_ERREUR_CHANGER_NOM, "erreur");
      hapticErreur();
    }
  };

  return (
    <View style={styles.formulaire}>
      <Text style={[theme.typographie.titre2, styles.titreFeuille]}>{LIB_MODIFIER_MON_NOM}</Text>
      <Champ
        label={LIB_NOM_COMPLET}
        value={nom}
        onChangeText={setNom}
        iconeGauche="person-outline"
        autoCapitalize="words"
        maxLength={100}
        erreur={erreur}
      />
      <Bouton libelle={LIB_ENREGISTRER} chargement={modifier.isPending} onPress={enregistrer} />
    </View>
  );
}

function FormulairePassword({ onTermine }: { onTermine: () => void }) {
  const changer = useChangerPassword();
  const { afficher } = useToast();
  const [ancien, setAncien] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  const confirmer = async () => {
    if (nouveau.length < 8 || !/[a-zA-Z]/.test(nouveau) || !/\d/.test(nouveau)) {
      setErreur(LIB_CRITERES_MDP);
      hapticErreur();
      return;
    }
    setErreur(null);
    try {
      await changer.mutateAsync({ ancienPassword: ancien, nouveauPassword: nouveau });
      hapticSucces();
      afficher(LIB_MDP_MODIFIE, "succes");
      onTermine();
    } catch (e) {
      setErreur(e instanceof ErreurApi ? e.message : LIB_ERREUR_CHANGER_MDP);
      hapticErreur();
    }
  };

  return (
    <View style={styles.formulaire}>
      <Text style={[theme.typographie.titre2, styles.titreFeuille]}>{LIB_CHANGER_LE_MDP}</Text>
      <Champ label={LIB_MDP_ACTUEL} motDePasse value={ancien} onChangeText={setAncien} iconeGauche="lock-closed-outline" />
      <Champ
        label={LIB_NOUVEAU_MDP}
        motDePasse
        value={nouveau}
        onChangeText={setNouveau}
        iconeGauche="lock-open-outline"
        erreur={erreur}
      />
      <Bouton
        libelle={LIB_CONFIRMER}
        chargement={changer.isPending}
        desactive={ancien.length === 0}
        onPress={confirmer}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  racine: {
    flex: 1,
    backgroundColor: theme.couleurs.fond,
  },
  liste: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 8,
    gap: 20,
  },
  entete: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 8,
  },
  identite: {
    alignItems: "center",
    gap: 8,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.couleurs.primaire,
    alignItems: "center",
    justifyContent: "center",
  },
  initiale: {
    color: theme.couleurs.blanc,
  },
  nom: {
    color: theme.couleurs.textePrimaire,
    textAlign: "center",
  },
  moyens: {
    gap: 12,
  },
  note: {
    color: theme.couleurs.texteSecondaire,
  },
  version: {
    color: theme.couleurs.texteSecondaire,
    textAlign: "center",
  },
  formulaire: {
    gap: 12,
  },
  titreFeuille: {
    color: theme.couleurs.textePrimaire,
    marginBottom: 4,
  },
});
