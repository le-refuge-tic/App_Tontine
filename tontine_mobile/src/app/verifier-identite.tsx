import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { ErreurApi } from "@/api";
import type { EtatKycComplet, PhotoKyc, TypePieceIdentite } from "@/api/types";
import { ouvrirDocumentLegal } from "@/components/AcceptationConditions";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Bouton } from "@/components/Bouton";
import { Carte } from "@/components/Carte";
import { CartePhotoKyc } from "@/components/CartePhotoKyc";
import { Champ } from "@/components/Champ";
import { ChoixDansListe } from "@/components/ChoixDansListe";
import { ChoixDateNaissance } from "@/components/ChoixDateNaissance";
import { Ecran } from "@/components/Ecran";
import { EtatErreur } from "@/components/EtatErreur";
import { Icone } from "@/components/Icone";
import { LigneApercu } from "@/components/LigneApercu";
import { APPARENCE_STATUT_KYC } from "@/components/PastilleKyc";
import { Squelette } from "@/components/Squelette";
import { useToast } from "@/components/Toast";
import {
  LIB_CONFIDENTIALITE_LIEN,
  LIB_CONTINUER,
  LIB_KYC_ADRESSE,
  LIB_KYC_AIDE_PIECE,
  LIB_KYC_AIDE_SELFIE,
  LIB_KYC_CONFIDENTIALITE,
  LIB_KYC_DATE_NAISSANCE,
  LIB_KYC_EN_ATTENTE_MSG,
  LIB_KYC_EN_ATTENTE_TITRE,
  LIB_KYC_ENVOYE,
  LIB_KYC_ENVOYER,
  LIB_KYC_ERREUR_ADRESSE,
  LIB_KYC_ERREUR_AGE,
  LIB_KYC_ERREUR_CHARGEMENT,
  LIB_KYC_ERREUR_DATE,
  LIB_KYC_ERREUR_DATE_INCOMPLETE,
  LIB_KYC_ERREUR_ENVOI,
  LIB_KYC_ERREUR_NOM,
  LIB_KYC_ERREUR_NUMERO,
  LIB_KYC_ERREUR_PHOTOS,
  LIB_KYC_ERREUR_TYPE_PIECE,
  LIB_KYC_ETAPE,
  LIB_KYC_ETAPE_INFOS,
  LIB_KYC_ETAPE_PHOTOS,
  LIB_KYC_ETAPE_RECAP,
  LIB_KYC_INTRO,
  LIB_KYC_INTRO_SANS_CHIFFRES,
  LIB_KYC_MOTIF,
  LIB_KYC_NOM_COMPLET,
  LIB_KYC_NUMERO_PIECE,
  LIB_KYC_PHOTO_RECTO,
  LIB_KYC_PHOTO_SELFIE,
  LIB_KYC_PHOTO_VERSO,
  LIB_KYC_PLUS_TARD,
  LIB_KYC_PROPOSITION,
  LIB_KYC_REFUSE_MSG,
  LIB_KYC_REFUSE_TITRE,
  LIB_KYC_RENVOYER,
  LIB_KYC_TITRE,
  LIB_KYC_TYPE_PIECE,
  LIB_KYC_TYPES_PIECE,
  LIB_KYC_VERIFIE_MSG,
  LIB_KYC_VERIFIE_TITRE,
} from "@/constants/libelles";
import { useAuth } from "@/hooks/useAuth";
import { useEnvoyerKyc, useMonKyc } from "@/hooks/useRequetes";
import { theme } from "@/theme";
import { dateJourLocalISO, formaterDateCourte } from "@/utils/dates";
import { formaterMontant } from "@/utils/formaterMontant";
import { hapticErreur, hapticSucces } from "@/utils/haptics";
import {
  aAgeMinimum,
  dateComplete,
  dateISOVersSaisie,
  DATE_VIDE,
  datePartiesVersISO,
  type DateEnParties,
} from "@/utils/kyc";
import { marquerPropositionKycVue } from "@/utils/propositionKyc";

const NOMBRE_ETAPES = 3;
type Etape = 1 | 2 | 3;

const TYPES_PIECE = Object.keys(LIB_KYC_TYPES_PIECE) as TypePieceIdentite[];

interface Infos {
  nomComplet: string;
  dateNaissance: DateEnParties;
  adresse: string;
  typePiece: TypePieceIdentite | null;
  numeroPiece: string;
}

type ErreursInfos = Partial<Record<keyof Infos, string>>;

interface Photos {
  recto: PhotoKyc | null;
  verso: PhotoKyc | null;
  selfie: PhotoKyc | null;
}

/**
 * Vérification d'identité (KYC) : informations, photos, récapitulatif, envoi.
 * Montre aussi l'état d'un dossier déjà envoyé (en cours, vérifié, refusé).
 *
 * `?proposition=1` : ouvert une seule fois par GateNavigation (après
 * l'inscription), avec « Plus tard ». Quitter l'écran clôt la proposition.
 */
export default function VerifierIdentite() {
  const { proposition } = useLocalSearchParams<{ proposition?: string }>();
  const estProposition = proposition === "1";
  const { membre } = useAuth();
  const kycQ = useMonKyc();
  const [renvoi, setRenvoi] = useState(false);

  const membreId = membre?.id;
  useEffect(() => {
    if (!estProposition || membreId === undefined) return;
    // Retour du téléphone ou tout autre départ : ne plus proposer.
    return () => void marquerPropositionKycVue(membreId);
  }, [estProposition, membreId]);

  const quitter = () => {
    if (estProposition && membreId !== undefined) {
      // Pas de navigation ici : GateNavigation ouvre la suite (choix de la mise,
      // ou accueil). Deux redirections à la fois provoquaient une erreur.
      void marquerPropositionKycVue(membreId);
    } else {
      router.back();
    }
  };

  const entete = <BandeauRetour titre={LIB_KYC_TITRE} onRetour={quitter} />;

  if (kycQ.isPending) {
    return (
      <Ecran entete={entete}>
        <View style={styles.contenu}>
          <Squelette width="70%" height={20} />
          <Squelette width="100%" height={120} />
        </View>
      </Ecran>
    );
  }
  if (kycQ.isError) {
    return (
      <Ecran entete={entete}>
        <EtatErreur message={LIB_KYC_ERREUR_CHARGEMENT} onReessayer={() => void kycQ.refetch()} />
      </Ecran>
    );
  }

  const etat = kycQ.data;
  const formulaireVisible = etat.statut === "a_faire" || (etat.statut === "refuse" && renvoi);

  if (!formulaireVisible) {
    return (
      <Ecran entete={entete}>
        <EtatDossier
          etat={etat}
          estProposition={estProposition}
          onRenvoyer={() => setRenvoi(true)}
          onContinuer={quitter}
        />
      </Ecran>
    );
  }

  return (
    <FormulaireKyc
      etat={etat}
      estProposition={estProposition}
      onQuitter={quitter}
      onEnvoye={() => setRenvoi(false)}
    />
  );
}

// ── Dossier déjà envoyé : en cours, vérifié ou refusé ──────────────────────

function EtatDossier({
  etat,
  estProposition,
  onRenvoyer,
  onContinuer,
}: {
  etat: EtatKycComplet;
  estProposition: boolean;
  onRenvoyer: () => void;
  onContinuer: () => void;
}) {
  const apparence = APPARENCE_STATUT_KYC[etat.statut];
  let titre = LIB_KYC_EN_ATTENTE_TITRE;
  let message = LIB_KYC_EN_ATTENTE_MSG(etat.soumisLe ? formaterDateCourte(etat.soumisLe) : "—");
  if (etat.statut === "verifie") {
    titre = LIB_KYC_VERIFIE_TITRE;
    message = LIB_KYC_VERIFIE_MSG;
  } else if (etat.statut === "refuse") {
    titre = LIB_KYC_REFUSE_TITRE;
    message = LIB_KYC_REFUSE_MSG;
  }

  return (
    <View style={styles.contenu}>
      <View style={[styles.rond, { backgroundColor: apparence.fond }]}>
        <Icone nom={apparence.icone} taille={30} couleur={apparence.couleur} />
      </View>
      <Text style={[theme.typographie.titre, styles.titre]}>{titre}</Text>
      {etat.statut === "refuse" && etat.motifRefus ? (
        <Carte>
          <Text style={[theme.typographie.corps2Medium, { color: theme.couleurs.danger }]}>
            {LIB_KYC_MOTIF(etat.motifRefus)}
          </Text>
        </Carte>
      ) : null}
      <Text style={[theme.typographie.corps2, styles.secondaire]}>{message}</Text>
      {etat.statut === "refuse" ? (
        <Bouton libelle={LIB_KYC_RENVOYER} iconeGauche="refresh-outline" onPress={onRenvoyer} />
      ) : estProposition ? (
        <Bouton libelle={LIB_CONTINUER} onPress={onContinuer} />
      ) : null}
    </View>
  );
}

// ── Formulaire en 3 étapes ─────────────────────────────────────────────────

function FormulaireKyc({
  etat,
  estProposition,
  onQuitter,
  onEnvoye,
}: {
  etat: EtatKycComplet;
  estProposition: boolean;
  onQuitter: () => void;
  onEnvoye: () => void;
}) {
  const { membre } = useAuth();
  const { afficher } = useToast();
  const envoyer = useEnvoyerKyc();
  const [etape, setEtape] = useState<Etape>(1);
  const [infos, setInfos] = useState<Infos>({
    nomComplet: membre?.nom ?? "",
    dateNaissance: DATE_VIDE,
    adresse: "",
    typePiece: null,
    numeroPiece: "",
  });
  const [erreurs, setErreurs] = useState<ErreursInfos>({});
  const [photos, setPhotos] = useState<Photos>({ recto: null, verso: null, selfie: null });
  const [erreurPhotos, setErreurPhotos] = useState<string | null>(null);
  const [erreurEnvoi, setErreurEnvoi] = useState<string | null>(null);

  const sansVerso = infos.typePiece === "passeport";
  const changer = <K extends keyof Infos>(cle: K, valeur: Infos[K]) => {
    setInfos((i) => ({ ...i, [cle]: valeur }));
    setErreurs((e) => ({ ...e, [cle]: undefined }));
  };

  const retour = () => {
    if (etape > 1) setEtape((e) => (e - 1) as Etape);
    else onQuitter();
  };

  const validerInfos = (): boolean => {
    const e: ErreursInfos = {};
    if (infos.nomComplet.trim().length < 3) e.nomComplet = LIB_KYC_ERREUR_NOM;
    const iso = datePartiesVersISO(infos.dateNaissance);
    if (!dateComplete(infos.dateNaissance)) e.dateNaissance = LIB_KYC_ERREUR_DATE_INCOMPLETE;
    else if (!iso || iso >= dateJourLocalISO()) e.dateNaissance = LIB_KYC_ERREUR_DATE;
    else if (!aAgeMinimum(iso, etat.ageMinimum, dateJourLocalISO())) e.dateNaissance = LIB_KYC_ERREUR_AGE(etat.ageMinimum);
    if (infos.adresse.trim().length < 5) e.adresse = LIB_KYC_ERREUR_ADRESSE;
    if (!infos.typePiece) e.typePiece = LIB_KYC_ERREUR_TYPE_PIECE;
    if (infos.numeroPiece.trim().length < 3) e.numeroPiece = LIB_KYC_ERREUR_NUMERO;
    setErreurs(e);
    return Object.keys(e).length === 0;
  };

  const photosCompletes = photos.recto !== null && photos.selfie !== null && (sansVerso || photos.verso !== null);

  const continuer = () => {
    if (etape === 1) {
      if (!validerInfos()) {
        hapticErreur();
        return;
      }
      setEtape(2);
    } else if (etape === 2) {
      if (!photosCompletes) {
        setErreurPhotos(LIB_KYC_ERREUR_PHOTOS);
        hapticErreur();
        return;
      }
      setErreurPhotos(null);
      setErreurEnvoi(null);
      setEtape(3);
    }
  };

  const confirmerEnvoi = async () => {
    const dateNaissance = datePartiesVersISO(infos.dateNaissance);
    if (!dateNaissance || !infos.typePiece || !photos.recto || !photos.selfie) return;
    setErreurEnvoi(null);
    try {
      await envoyer.mutateAsync({
        nomComplet: infos.nomComplet.trim(),
        dateNaissance,
        adresse: infos.adresse.trim(),
        typePiece: infos.typePiece,
        numeroPiece: infos.numeroPiece.trim(),
        recto: photos.recto,
        verso: sansVerso ? null : photos.verso,
        selfie: photos.selfie,
      });
      hapticSucces();
      afficher(LIB_KYC_ENVOYE, "succes");
      onEnvoye();
    } catch (e) {
      hapticErreur();
      setErreurEnvoi(e instanceof ErreurApi ? e.message : LIB_KYC_ERREUR_ENVOI);
    }
  };

  const titreEtape = etape === 1 ? LIB_KYC_ETAPE_INFOS : etape === 2 ? LIB_KYC_ETAPE_PHOTOS : LIB_KYC_ETAPE_RECAP;
  const plafond = etat.plafond;

  return (
    <Ecran entete={<BandeauRetour titre={LIB_KYC_TITRE} onRetour={retour} />} paddingBas={24}>
      <View style={styles.contenu}>
        {etape === 1 ? (
          <View style={styles.intro}>
            <Text style={[theme.typographie.corps2, styles.secondaire]}>
              {plafond.plafond > 0
                ? LIB_KYC_INTRO(formaterMontant(plafond.plafond), plafond.dureeJours)
                : LIB_KYC_INTRO_SANS_CHIFFRES}
            </Text>
            {estProposition ? (
              <Text style={[theme.typographie.corps2, styles.secondaire]}>{LIB_KYC_PROPOSITION}</Text>
            ) : null}
          </View>
        ) : null}

        <View>
          <Text style={[theme.typographie.legende, styles.secondaire]}>{LIB_KYC_ETAPE(etape, NOMBRE_ETAPES)}</Text>
          <Text style={[theme.typographie.titre2, styles.titre]}>{titreEtape}</Text>
        </View>

        {etape === 1 ? (
          <View style={styles.champs}>
            <Champ
              label={LIB_KYC_NOM_COMPLET}
              value={infos.nomComplet}
              onChangeText={(v) => changer("nomComplet", v)}
              iconeGauche="person-outline"
              autoCapitalize="words"
              maxLength={150}
              erreur={erreurs.nomComplet}
            />
            <ChoixDateNaissance
              label={LIB_KYC_DATE_NAISSANCE}
              valeur={infos.dateNaissance}
              onChange={(v) => changer("dateNaissance", v)}
              anneeMax={Number(dateJourLocalISO().slice(0, 4)) - etat.ageMinimum}
              erreur={erreurs.dateNaissance}
            />
            <Champ
              label={LIB_KYC_ADRESSE}
              value={infos.adresse}
              onChangeText={(v) => changer("adresse", v)}
              iconeGauche="home-outline"
              autoCapitalize="sentences"
              maxLength={255}
              erreur={erreurs.adresse}
            />
            <View style={styles.champ}>
              <ChoixDansListe
                label={LIB_KYC_TYPE_PIECE}
                titreFeuille={LIB_KYC_TYPE_PIECE}
                icone="id-card-outline"
                options={TYPES_PIECE.map((t) => ({ valeur: t, libelle: LIB_KYC_TYPES_PIECE[t] }))}
                valeur={infos.typePiece}
                onChange={(t) => changer("typePiece", t)}
              />
              {erreurs.typePiece ? (
                <Text style={[theme.typographie.legende, styles.erreur]}>{erreurs.typePiece}</Text>
              ) : null}
            </View>
            <Champ
              label={LIB_KYC_NUMERO_PIECE}
              value={infos.numeroPiece}
              onChangeText={(v) => changer("numeroPiece", v)}
              iconeGauche="document-text-outline"
              autoCapitalize="characters"
              maxLength={50}
              erreur={erreurs.numeroPiece}
            />
          </View>
        ) : null}

        {etape === 2 ? (
          <View style={styles.champs}>
            <CartePhotoKyc
              titre={LIB_KYC_PHOTO_RECTO}
              aide={LIB_KYC_AIDE_PIECE}
              nomFichier="recto"
              photo={photos.recto}
              onChange={(p) => {
                setPhotos((ph) => ({ ...ph, recto: p }));
                setErreurPhotos(null);
              }}
              onErreur={setErreurPhotos}
            />
            {!sansVerso ? (
              <CartePhotoKyc
                titre={LIB_KYC_PHOTO_VERSO}
                aide={LIB_KYC_AIDE_PIECE}
                nomFichier="verso"
                photo={photos.verso}
                onChange={(p) => {
                  setPhotos((ph) => ({ ...ph, verso: p }));
                  setErreurPhotos(null);
                }}
                onErreur={setErreurPhotos}
              />
            ) : null}
            <CartePhotoKyc
              titre={LIB_KYC_PHOTO_SELFIE}
              aide={LIB_KYC_AIDE_SELFIE}
              nomFichier="selfie"
              photo={photos.selfie}
              onChange={(p) => {
                setPhotos((ph) => ({ ...ph, selfie: p }));
                setErreurPhotos(null);
              }}
              onErreur={setErreurPhotos}
              selfie
            />
            {erreurPhotos ? <Text style={[theme.typographie.corps2, styles.erreur]}>{erreurPhotos}</Text> : null}
          </View>
        ) : null}

        {etape === 3 ? (
          <View style={styles.champs}>
            <Carte style={styles.recap}>
              <LigneApercu label={LIB_KYC_NOM_COMPLET} valeur={infos.nomComplet.trim()} />
              <LigneApercu
                label={LIB_KYC_DATE_NAISSANCE}
                valeur={dateISOVersSaisie(datePartiesVersISO(infos.dateNaissance) ?? "")}
              />
              <LigneApercu label={LIB_KYC_ADRESSE} valeur={infos.adresse.trim()} />
              <LigneApercu
                label={LIB_KYC_TYPE_PIECE}
                valeur={infos.typePiece ? LIB_KYC_TYPES_PIECE[infos.typePiece] : "—"}
              />
              <LigneApercu label={LIB_KYC_NUMERO_PIECE} valeur={infos.numeroPiece.trim()} />
            </Carte>
            <View style={styles.confidentialite}>
              <Icone nom="lock-closed-outline" taille={16} couleur={theme.couleurs.texteSecondaire} />
              <Text style={[theme.typographie.legende, styles.secondaire, styles.flex]}>
                {LIB_KYC_CONFIDENTIALITE}{" "}
                <Text
                  style={styles.lien}
                  onPress={() => ouvrirDocumentLegal("confidentialite")}
                  accessibilityRole="link"
                >
                  {LIB_CONFIDENTIALITE_LIEN}
                </Text>
              </Text>
            </View>
            {erreurEnvoi ? <Text style={[theme.typographie.corps2, styles.erreur]}>{erreurEnvoi}</Text> : null}
          </View>
        ) : null}

        <View style={styles.actions}>
          {etape < 3 ? (
            <Bouton libelle={LIB_CONTINUER} iconeDroite="arrow-forward" onPress={continuer} />
          ) : (
            <Bouton
              libelle={LIB_KYC_ENVOYER}
              iconeGauche="send-outline"
              chargement={envoyer.isPending}
              onPress={() => void confirmerEnvoi()}
            />
          )}
          {estProposition && etape === 1 ? (
            <Bouton libelle={LIB_KYC_PLUS_TARD} variante="fantome" plein onPress={onQuitter} />
          ) : null}
        </View>
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  contenu: {
    flex: 1,
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 16,
    gap: 18,
  },
  intro: {
    gap: 8,
  },
  champs: {
    gap: theme.espacements.interChamp,
  },
  champ: {
    gap: 4,
  },
  rond: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  titre: {
    color: theme.couleurs.textePrimaire,
  },
  secondaire: {
    color: theme.couleurs.texteSecondaire,
  },
  erreur: {
    color: theme.couleurs.danger,
  },
  recap: {
    gap: 10,
  },
  confidentialite: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
  },
  flex: {
    flex: 1,
  },
  lien: {
    color: theme.couleurs.primaire,
    textDecorationLine: "underline",
  },
  actions: {
    gap: 8,
    marginTop: 4,
  },
});
