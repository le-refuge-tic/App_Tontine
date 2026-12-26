import { useState } from "react";
import { Alert, RefreshControl, Share, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type { DetailGroupe, MembreGroupe, TourGroupe } from "@/api/types";
import { BandeauRetour } from "@/components/BandeauRetour";
import { BarreProgression } from "@/components/BarreProgression";
import { Bouton } from "@/components/Bouton";
import { CalendrierChoixJour } from "@/components/CalendrierChoixJour";
import { Carte } from "@/components/Carte";
import { Ecran } from "@/components/Ecran";
import { EtatErreur } from "@/components/EtatErreur";
import { LigneApercu } from "@/components/LigneApercu";
import { NiveauMembre } from "@/components/NiveauMembre";
import { Pastille } from "@/components/Pastille";
import { SectionTitre } from "@/components/SectionTitre";
import { CarteSquelette } from "@/components/Squelette";
import { SqueletteProjet } from "@/components/SquelettesContenu";
import { useToast } from "@/components/Toast";
import { NOM_APP } from "@/constants/app";
import {
  LIB_GROUPE_ACCEPTER_ORDRE,
  LIB_GROUPE_ANNULER,
  LIB_GROUPE_ANNULER_MSG,
  LIB_GROUPE_ANNULE_MSG,
  LIB_GROUPE_ATTENTE_LANCEMENT,
  LIB_GROUPE_CAGNOTTE,
  LIB_GROUPE_CHANGER_ORDRE,
  LIB_GROUPE_CHOISIR_ORDRE,
  LIB_GROUPE_CODE,
  LIB_GROUPE_COMMISSION,
  LIB_GROUPE_CREATEUR,
  LIB_GROUPE_DATE_PASSEE,
  LIB_GROUPE_DERNIER_TOUR,
  LIB_GROUPE_DISPONIBLE,
  LIB_GROUPE_ERREUR,
  LIB_GROUPE_IMPAYES,
  LIB_GROUPE_LANCE,
  LIB_GROUPE_LANCER,
  LIB_GROUPE_LANCER_MSG,
  LIB_GROUPE_MAINS,
  LIB_GROUPE_MAINS_PRISES,
  LIB_GROUPE_MEMBRES,
  LIB_GROUPE_MES_RETARDS,
  LIB_GROUPE_MESSAGE_PARTAGE,
  LIB_GROUPE_MOI,
  LIB_GROUPE_MON_ARGENT,
  LIB_GROUPE_NON,
  LIB_GROUPE_ORDRE,
  LIB_GROUPE_ORDRE_ACCEPTE,
  LIB_GROUPE_ORDRE_A_ACCEPTER,
  LIB_GROUPE_ORDRES_VUS,
  LIB_GROUPE_PARTAGER,
  LIB_GROUPE_PARTAGER_AIDE,
  LIB_GROUPE_PAR_TOUR,
  LIB_GROUPE_PAS_ENCORE,
  LIB_GROUPE_PAYE_PAR,
  LIB_GROUPE_PAYER,
  LIB_GROUPE_PAYER_A_SA_PLACE,
  LIB_GROUPE_PREMIER_TOUR,
  LIB_GROUPE_PRET,
  LIB_GROUPE_QUITTER,
  LIB_GROUPE_QUITTER_MSG,
  LIB_GROUPE_RECU,
  LIB_GROUPE_RETIRER,
  LIB_GROUPE_RETIRER_ARGENT,
  LIB_GROUPE_RETIRER_MEMBRE,
  LIB_GROUPE_RETIRER_MSG,
  LIB_GROUPE_RETRAIT_EN_ATTENTE,
  LIB_GROUPE_RYTHME,
  LIB_GROUPE_RYTHMES,
  LIB_GROUPE_STATUTS,
  LIB_GROUPE_TOUR,
  LIB_GROUPE_TOURS,
  LIB_GROUPE_TOUR_PASSE,
  LIB_GROUPE_TOUR_PROCHAIN,
} from "@/constants/libelles";
import { useAujourdhui } from "@/hooks/useAujourdhui";
import { useAuth } from "@/hooks/useAuth";
import {
  useAccepterOrdre,
  useAnnulerGroupe,
  useGroupe,
  useLancerGroupe,
  useQuitterGroupe,
  useReglesGroupes,
  useRetirerMembre,
} from "@/hooks/useGroupes";
import { theme } from "@/theme";
import { ajouterJoursISO, formaterDateAnnee } from "@/utils/dates";
import { formaterMontant } from "@/utils/formaterMontant";
import { formaterTaux } from "@/utils/formaterTaux";
import { COULEURS_STATUT_GROUPE, messageErreurGroupe } from "@/utils/groupes";
import { hapticErreur, hapticSucces } from "@/utils/haptics";

/** Demande confirmation avant une action qui touche tout le groupe. */
function confirmer(titre: string, message: string, action: () => void, danger = true) {
  Alert.alert(titre, message, [
    { text: LIB_GROUPE_NON, style: "cancel" },
    { text: titre, style: danger ? "destructive" : "default", onPress: action },
  ]);
}

/** Lance une action, et montre la raison du serveur si elle est refusée. */
function useExecuter() {
  const { afficher } = useToast();
  return async (action: () => Promise<unknown>, apres?: () => void) => {
    try {
      await action();
      hapticSucces();
      apres?.();
    } catch (e) {
      hapticErreur();
      afficher(messageErreurGroupe(e), "erreur");
    }
  };
}

export default function DetailGroupeEcran() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const requete = useGroupe(Number(id));
  const [rafraichit, setRafraichit] = useState(false);
  const g = requete.data;

  const rafraichir = async () => {
    setRafraichit(true);
    await requete.refetch();
    setRafraichit(false);
  };

  return (
    <Ecran
      paddingBas={24}
      entete={<BandeauRetour titre={g?.nom} />}
      refreshControl={
        <RefreshControl refreshing={rafraichit} onRefresh={() => void rafraichir()} tintColor={theme.couleurs.primaire} />
      }
    >
      <View style={styles.contenu}>
        {g ? (
          <>
            <Conditions groupe={g} />
            {g.statut === "en_formation" ? <Formation groupe={g} /> : null}
            {g.statut === "annule" ? (
              <Text style={[theme.typographie.corps2, styles.secondaire]}>{LIB_GROUPE_ANNULE_MSG}</Text>
            ) : null}
            {g.argent ? <MonArgent groupeId={g.id} argent={g.argent} /> : null}
            {g.tours && g.statut !== "annule" ? <Tours groupe={g} tours={g.tours} /> : null}
            <Membres groupe={g} />
            {g.statut === "en_formation" ? <Sortie groupe={g} /> : null}
          </>
        ) : requete.isError ? (
          <EtatErreur message={LIB_GROUPE_ERREUR} onReessayer={() => void requete.refetch()} />
        ) : (
          <>
            <SqueletteProjet />
            <CarteSquelette />
          </>
        )}
      </View>
    </Ecran>
  );
}

function Conditions({ groupe: g }: { groupe: DetailGroupe }) {
  return (
    <Carte style={styles.carte}>
      <View style={styles.rangee}>
        <Pastille libelle={LIB_GROUPE_STATUTS[g.statut]} couleur={COULEURS_STATUT_GROUPE[g.statut]} />
        <Text style={[theme.typographie.legende, styles.secondaire]}>
          {LIB_GROUPE_MAINS_PRISES(g.mainsPrises, g.nombreMains)}
        </Text>
      </View>
      {g.statut === "en_formation" ? <BarreProgression valeur={g.mainsPrises / g.nombreMains} hauteur={8} /> : null}
      <LigneApercu label={LIB_GROUPE_PAR_TOUR} valeur={formaterMontant(g.monVersementParTour)} gras />
      <LigneApercu label={LIB_GROUPE_CAGNOTTE} valeur={formaterMontant(g.cagnotte)} />
      <LigneApercu label={LIB_GROUPE_COMMISSION(formaterTaux(g.tauxCommission))} valeur={formaterMontant(g.commissionParTour)} />
      <LigneApercu label={LIB_GROUPE_RYTHME} valeur={LIB_GROUPE_RYTHMES[g.rythme]} />
      <LigneApercu label={LIB_GROUPE_ORDRE} valeur={LIB_GROUPE_ORDRES_VUS[g.modeOrdre]} />
      <LigneApercu label={LIB_GROUPE_PREMIER_TOUR} valeur={formaterDateAnnee(g.dateDepart)} />
      <LigneApercu label={LIB_GROUPE_DERNIER_TOUR} valeur={formaterDateAnnee(g.dateDernierTour)} />
    </Carte>
  );
}

/** Avant le lancement : un seul bouton orange, la prochaine chose à faire. */
function Formation({ groupe: g }: { groupe: DetailGroupe }) {
  const { membre } = useAuth();
  const executer = useExecuter();
  const accepter = useAccepterOrdre(g.id);
  const complet = g.mainsRestantes === 0;
  const jAiAccepte = g.membres.find((m) => m.membreId === membre?.id)?.ordreAccepte === true;

  if (!g.estCreateur) {
    const tours = g.tours;
    return tours && !jAiAccepte ? (
      <Carte style={styles.carte}>
        <Text style={[theme.typographie.corps2, styles.primaire]}>{LIB_GROUPE_ORDRE_A_ACCEPTER}</Text>
        <Bouton
          libelle={LIB_GROUPE_ACCEPTER_ORDRE}
          onPress={() => void executer(() => accepter.mutateAsync(tours.map((t) => t.membreId)))}
          chargement={accepter.isPending}
        />
      </Carte>
    ) : (
      <Text style={[theme.typographie.corps2, styles.secondaire]}>{LIB_GROUPE_ATTENTE_LANCEMENT}</Text>
    );
  }

  const partager = () =>
    void Share.share({ message: LIB_GROUPE_MESSAGE_PARTAGE(g.nom, g.codeInvitation ?? "", NOM_APP) }).catch(() => undefined);
  const ordreAFaire = complet && g.modeOrdre === "choisi" && !g.tours;

  return (
    <>
      {!complet && g.codeInvitation ? (
        <Carte style={styles.carteCode}>
          <Text style={[theme.typographie.corps2, styles.secondaire]}>{LIB_GROUPE_CODE}</Text>
          <Text style={[theme.typographie.montantGrand, styles.primaire]} selectable>
            {g.codeInvitation}
          </Text>
          <Text style={[theme.typographie.legende, styles.aideCode]}>{LIB_GROUPE_PARTAGER_AIDE}</Text>
          <Bouton libelle={LIB_GROUPE_PARTAGER} onPress={partager} iconeGauche="share-social-outline" style={styles.boutonCode} />
        </Carte>
      ) : null}
      {g.blocageLancement ? (
        <Text style={[theme.typographie.corps2, styles.secondaire]}>{g.blocageLancement}</Text>
      ) : (
        <Lancement groupe={g} />
      )}
      {complet && g.modeOrdre === "choisi" ? (
        <Bouton
          libelle={ordreAFaire ? LIB_GROUPE_CHOISIR_ORDRE : LIB_GROUPE_CHANGER_ORDRE}
          variante={ordreAFaire ? "primaire" : "secondaire"}
          onPress={() => router.push(`/groupes/${g.id}/ordre`)}
          iconeGauche="swap-vertical-outline"
        />
      ) : null}
    </>
  );
}

/** Tout est prêt. Une nouvelle date n'est demandée que si celle prévue est passée. */
function Lancement({ groupe: g }: { groupe: DetailGroupe }) {
  const aujourdhui = useAujourdhui();
  const executer = useExecuter();
  const { afficher } = useToast();
  const lancer = useLancerGroupe(g.id);
  const datePassee = g.dateDepart < aujourdhui;
  const regles = useReglesGroupes(datePassee);
  const [dateChoisie, setDate] = useState(aujourdhui);
  const nouvelleDate = dateChoisie >= aujourdhui ? dateChoisie : aujourdhui;

  return (
    <Carte style={styles.carte}>
      <Text style={[theme.typographie.corps2Medium, styles.primaire]}>
        {datePassee ? LIB_GROUPE_DATE_PASSEE : LIB_GROUPE_PRET}
      </Text>
      {datePassee && regles.data ? (
        <CalendrierChoixJour
          auPlusTot={aujourdhui}
          auPlusTard={ajouterJoursISO(aujourdhui, regles.data.delaiDepartMaxJours)}
          valeur={nouvelleDate}
          onChange={setDate}
        />
      ) : null}
      <Bouton
        libelle={LIB_GROUPE_LANCER}
        iconeGauche="rocket-outline"
        chargement={lancer.isPending}
        desactive={datePassee && !regles.data}
        onPress={() =>
          confirmer(
            LIB_GROUPE_LANCER,
            LIB_GROUPE_LANCER_MSG,
            () =>
              void executer(
                () => lancer.mutateAsync(datePassee ? nouvelleDate : undefined),
                () => afficher(LIB_GROUPE_LANCE, "succes"),
              ),
            false,
          )
        }
      />
    </Carte>
  );
}

function MonArgent({ groupeId, argent }: { groupeId: number; argent: NonNullable<DetailGroupe["argent"]> }) {
  const aPayer = argent.mesVersements.length > 0;
  return (
    <Carte style={styles.carte}>
      <Text style={[theme.typographie.titre3, styles.primaire]}>{LIB_GROUPE_MON_ARGENT}</Text>
      <LigneApercu label={LIB_GROUPE_DISPONIBLE} valeur={formaterMontant(argent.disponible)} gras />
      {argent.mesRetards > 0 ? (
        <LigneApercu label={LIB_GROUPE_MES_RETARDS} valeur={formaterMontant(argent.mesRetards)} couleur={theme.couleurs.danger} gras />
      ) : null}
      {argent.retraitEnAttente > 0 ? (
        <LigneApercu label={LIB_GROUPE_RETRAIT_EN_ATTENTE} valeur={formaterMontant(argent.retraitEnAttente)} />
      ) : null}
      {aPayer ? (
        <Bouton libelle={LIB_GROUPE_PAYER} iconeGauche="card-outline" onPress={() => router.push(`/groupes/${groupeId}/payer`)} />
      ) : null}
      {argent.disponible > 0 ? (
        <Bouton
          libelle={LIB_GROUPE_RETIRER_ARGENT}
          iconeGauche="arrow-up-circle-outline"
          variante={aPayer ? "secondaire" : "primaire"}
          onPress={() => router.push(`/groupes/${groupeId}/retirer`)}
        />
      ) : null}
    </Carte>
  );
}

function Tours({ groupe, tours }: { groupe: DetailGroupe; tours: TourGroupe[] }) {
  const { membre } = useAuth();
  const prochain = groupe.statut === "lance" ? tours.find((t) => t.argent?.statut === "ouvert")?.numero : undefined;
  return (
    <View style={styles.section}>
      <SectionTitre titre={LIB_GROUPE_TOURS} />
      <Carte style={styles.liste}>
        {tours.map((t) => (
          <LigneTour key={t.numero} tour={t} estMoi={t.membreId === membre?.id} estProchain={t.numero === prochain} />
        ))}
      </Carte>
    </View>
  );
}

function LigneTour({ tour: t, estMoi, estProchain }: { tour: TourGroupe; estMoi: boolean; estProchain: boolean }) {
  const passe = t.argent?.statut === "cloture";
  // Sa part dans son propre tour lui reviendrait : elle n'est jamais attendue.
  const impayes = t.argent?.impayes
    .filter((i) => i.membreId !== t.membreId)
    .map((i) => i.nom)
    .join(", ");
  return (
    <View style={styles.tour}>
      <View style={styles.rangee}>
        <Text style={[theme.typographie.corpsMedium, styles.nom]} numberOfLines={1}>
          {estMoi ? LIB_GROUPE_MOI(t.nom) : t.nom}
        </Text>
        {passe || estProchain ? (
          <Pastille
            libelle={passe ? LIB_GROUPE_TOUR_PASSE : LIB_GROUPE_TOUR_PROCHAIN}
            couleur={passe ? theme.couleurs.texteSecondaire : theme.couleurs.primaire}
          />
        ) : null}
      </View>
      <Text style={[theme.typographie.legende, styles.secondaire]}>
        {LIB_GROUPE_TOUR(t.numero)} · {formaterDateAnnee(t.date)}
      </Text>
      {t.argent && (passe || estProchain) ? (
        <Text style={[theme.typographie.legende, styles.secondaire]}>{LIB_GROUPE_RECU(formaterMontant(t.argent.recu))}</Text>
      ) : null}
      {impayes && (passe || estProchain) ? (
        <Text style={[theme.typographie.legende, passe ? styles.danger : styles.secondaire]}>
          {passe ? LIB_GROUPE_IMPAYES(impayes) : LIB_GROUPE_PAS_ENCORE(impayes)}
        </Text>
      ) : null}
      {t.argent?.payesParAutrui.map((p) => (
        <Text key={p.membreId} style={[theme.typographie.legende, styles.secondaire]}>
          {LIB_GROUPE_PAYE_PAR(p.payePar, p.nom)}
        </Text>
      ))}
    </View>
  );
}

function Membres({ groupe: g }: { groupe: DetailGroupe }) {
  return (
    <View style={styles.section}>
      <SectionTitre titre={LIB_GROUPE_MEMBRES} />
      <Carte style={styles.liste}>
        {g.membres.map((m) => (
          <LigneMembre key={m.membreId} groupe={g} membre={m} />
        ))}
      </Carte>
    </View>
  );
}

function LigneMembre({ groupe: g, membre: m }: { groupe: DetailGroupe; membre: MembreGroupe }) {
  const { membre: moi } = useAuth();
  const executer = useExecuter();
  const retirer = useRetirerMembre(g.id);
  const enFormation = g.statut === "en_formation";
  // Chef du groupe : ce membre a un retard ou le prochain tour à payer.
  const aAider = g.argent?.aPayerPourAutrui?.some((a) => a.membreId === m.membreId) === true;
  const details = [
    LIB_GROUPE_MAINS(m.nombreMains),
    m.estCreateur ? LIB_GROUPE_CREATEUR : null,
    enFormation && g.tours && m.ordreAccepte ? LIB_GROUPE_ORDRE_ACCEPTE : null,
  ].filter((d) => d !== null);

  return (
    <View style={styles.rangee}>
      <View style={styles.membre}>
        <Text style={[theme.typographie.corpsMedium, styles.primaire]} numberOfLines={1}>
          {m.membreId === moi?.id ? LIB_GROUPE_MOI(m.nom) : m.nom}
        </Text>
        <Text style={[theme.typographie.legende, styles.secondaire]}>{details.join(" · ")}</Text>
        <NiveauMembre niveau={m.niveau} />
      </View>
      {enFormation && g.estCreateur && !m.estCreateur ? (
        <Bouton
          libelle={LIB_GROUPE_RETIRER}
          variante="fantome"
          chargement={retirer.isPending}
          onPress={() =>
            confirmer(LIB_GROUPE_RETIRER_MEMBRE(m.nom), LIB_GROUPE_RETIRER_MSG, () =>
              void executer(() => retirer.mutateAsync(m.membreId)),
            )
          }
        />
      ) : null}
      {aAider ? (
        <Bouton
          libelle={LIB_GROUPE_PAYER_A_SA_PLACE}
          variante="fantome"
          onPress={() => router.push({ pathname: "/groupes/[id]/payer", params: { id: g.id, pour: m.membreId } })}
        />
      ) : null}
    </View>
  );
}

/** Quitter (membre) ou annuler (créateur) : possible avant le lancement seulement. */
function Sortie({ groupe: g }: { groupe: DetailGroupe }) {
  const executer = useExecuter();
  const quitter = useQuitterGroupe(g.id);
  const annuler = useAnnulerGroupe(g.id);
  return g.estCreateur ? (
    <Bouton
      libelle={LIB_GROUPE_ANNULER}
      variante="danger"
      chargement={annuler.isPending}
      onPress={() => confirmer(LIB_GROUPE_ANNULER, LIB_GROUPE_ANNULER_MSG, () => void executer(() => annuler.mutateAsync()))}
    />
  ) : (
    <Bouton
      libelle={LIB_GROUPE_QUITTER}
      variante="danger"
      chargement={quitter.isPending}
      onPress={() =>
        confirmer(LIB_GROUPE_QUITTER, LIB_GROUPE_QUITTER_MSG, () =>
          void executer(
            () => quitter.mutateAsync(),
            () => router.back(),
          ),
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    gap: theme.espacements.interBloc,
  },
  carte: {
    gap: 12,
  },
  carteCode: {
    alignItems: "center",
    gap: 8,
  },
  aideCode: {
    color: theme.couleurs.texteSecondaire,
    textAlign: "center",
  },
  boutonCode: {
    alignSelf: "stretch",
    marginTop: 4,
  },
  section: {
    gap: 8,
  },
  liste: {
    gap: 16,
  },
  rangee: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  tour: {
    gap: 2,
  },
  nom: {
    flex: 1,
    minWidth: 0,
    color: theme.couleurs.textePrimaire,
  },
  membre: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  primaire: {
    color: theme.couleurs.textePrimaire,
  },
  secondaire: {
    color: theme.couleurs.texteSecondaire,
  },
  danger: {
    color: theme.couleurs.danger,
  },
});
