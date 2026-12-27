import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  useActions,
  useFicheMembre,
  usePays,
  useScoreMembre,
  useTransactions,
} from "../api/requetes";
import type { FicheMembre as Fiche, Pays } from "../api/types";
import {
  Carte,
  Definitions,
  Entete,
  Erreur,
  Pagination,
  Pastille,
  PastilleGroupe,
  PastilleKyc,
  PastilleMembre,
  Squelette,
  Vide,
} from "../composants/Elements";
import { GestionCompte } from "../composants/GestionCompte";
import { GraphiqueScore } from "../composants/GraphiqueScore";
import { ListeActions } from "../composants/ListeActions";
import { ListeTransactions } from "../composants/ListeTransactions";
import { CRITERES_SCORE, NIVEAUX_SCORE, STATUTS_PROJET } from "../constants/libelles";
import {
  formaterDate,
  formaterMontant,
  formaterNombre,
  formaterTelephone,
  trouverPays,
} from "../utils/format";
import { nombreMains } from "../utils/groupes";

/** Une clé par membre : pagination et fenêtres repartent de zéro d'une fiche à l'autre. */
export function FicheMembre() {
  const id = Number(useParams().id);
  return <Contenu key={id} id={id} />;
}

function Contenu({ id }: { id: number }) {
  const fiche = useFicheMembre(id);
  const { data: pays } = usePays();

  const retour = (
    <Link to="/membres" className="retour">
      <ArrowLeft size={18} aria-hidden /> Membres
    </Link>
  );

  if (!fiche.data) {
    return (
      <>
        {retour}
        <Entete titre="Fiche membre" />
        <Carte>
          {fiche.isError ? (
            <Erreur erreur={fiche.error} surReessayer={() => void fiche.refetch()} />
          ) : (
            <Squelette lignes={8} />
          )}
        </Carte>
      </>
    );
  }

  const { membre } = fiche.data;
  const p = trouverPays(pays, membre.codePays);
  const estMembre = membre.role === "membre";

  return (
    <>
      {retour}
      <Entete
        titre={membre.nom}
        texte={`${formaterTelephone(membre.phone, p)} · ${p?.nom ?? membre.codePays} · inscrit le ${formaterDate(membre.dateInscription, p?.fuseau)}`}
      >
        <span className="entete-pastilles">
          {!estMembre && <Pastille ton="neutre">Admin</Pastille>}
          <PastilleMembre statut={membre.statut} />
        </span>
      </Entete>

      {estMembre && <Soldes fiche={fiche.data} pays={p} />}

      <div className="colonnes">
        <div>
          {estMembre && <Cycle fiche={fiche.data} pays={p} />}
          {estMembre && <Projets fiche={fiche.data} pays={p} />}
          {estMembre && <Groupes fiche={fiche.data} pays={p} />}
          {estMembre && <TransactionsMembre id={id} codePays={membre.codePays} />}
          <Historique id={id} />
        </div>
        <div>
          {estMembre && <Identite fiche={fiche.data} pays={p} />}
          {estMembre && <Score id={id} />}
          <GestionCompte fiche={fiche.data} pays={p} />
        </div>
      </div>
    </>
  );
}

function Soldes({ fiche, pays }: { fiche: Fiche; pays?: Pays }) {
  const montant = (v = 0) => formaterMontant(v, pays?.symboleDevise ?? "");
  return (
    <section className="bandeau" aria-label="Argent du membre">
      <div>
        <span>Cotisations</span>
        <strong>{montant(fiche.portefeuille?.soldeCotisation)}</strong>
      </div>
      <div>
        <span>Projets</span>
        <strong>{montant(fiche.portefeuille?.soldeEpargne)}</strong>
      </div>
      <div>
        <span>Groupes</span>
        <strong>{montant(fiche.portefeuille?.soldeGroupe)}</strong>
      </div>
      <div>
        <span>Bloqué en garantie</span>
        <strong>{montant(fiche.portefeuille?.soldeBloque)}</strong>
      </div>
    </section>
  );
}

function Progression({ valeur, maximum, titre }: { valeur: number; maximum: number; titre: string }) {
  const part = maximum > 0 ? Math.min(100, (valeur / maximum) * 100) : 0;
  return (
    <span
      className="rail"
      role="progressbar"
      aria-label={titre}
      aria-valuemin={0}
      aria-valuemax={maximum}
      aria-valuenow={Math.min(valeur, maximum)}
    >
      <span style={{ width: `${part}%` }} />
    </span>
  );
}

function Cycle({ fiche, pays }: { fiche: Fiche; pays?: Pays }) {
  const { cycleEnCours: cycle, avancementCycle: avancement } = fiche;
  if (!cycle) {
    return (
      <Carte titre="Cycle en cours">
        <p className="texte-doux">Pas de cycle en cours.</p>
      </Carte>
    );
  }
  return (
    <Carte titre={`Cycle n° ${cycle.numero} en cours`}>
      {avancement && (
        <>
          <p className="progression-texte">
            <strong>{avancement.joursPayes}</strong> jours payés sur {avancement.joursTotal}
          </p>
          <Progression
            titre="Jours payés"
            valeur={avancement.joursPayes}
            maximum={avancement.joursTotal}
          />
        </>
      )}
      <Definitions
        lignes={[
          ["Mise par jour", formaterMontant(cycle.miseBase, pays?.symboleDevise ?? "")],
          ["Début", formaterDate(cycle.dateDebut)],
          ["Fin", formaterDate(cycle.dateFin)],
        ]}
      />
    </Carte>
  );
}

const TEXTES_KYC = {
  a_faire: "Pas encore envoyée : ses retraits sont plafonnés.",
  en_attente: "Dossier envoyé, à vérifier : ses retraits restent plafonnés d'ici là.",
  verifie: "Identité vérifiée : ses retraits ne sont pas plafonnés.",
  refuse: "Dossier refusé : ses retraits restent plafonnés jusqu'à un nouvel envoi.",
} as const;

function Identite({ fiche, pays }: { fiche: Fiche; pays?: Pays }) {
  const { kyc } = fiche;
  return (
    <Carte titre="Identité (KYC)" action={<PastilleKyc statut={kyc.statut} />}>
      <p className="texte-doux">{TEXTES_KYC[kyc.statut]}</p>
      {kyc.motifRefus && <p className="texte-doux">Motif : {kyc.motifRefus}</p>}
      {kyc.dossierId !== null && (
        <p>
          <Link to={`/verifications/${kyc.dossierId}`}>
            Voir le dossier
            {kyc.soumisLe && ` du ${formaterDate(kyc.soumisLe, pays?.fuseau)}`}
          </Link>
        </p>
      )}
    </Carte>
  );
}

function Projets({ fiche, pays }: { fiche: Fiche; pays?: Pays }) {
  const montant = (v: number) => formaterMontant(v, pays?.symboleDevise ?? "");
  return (
    <Carte titre="Projets">
      {fiche.projets.length === 0 ? (
        <p className="texte-doux">Aucun projet.</p>
      ) : (
        <ul className="projets">
          {fiche.projets.map((projet) => (
            <li key={projet.id}>
              <div>
                <strong>{projet.nom}</strong>
                <Pastille ton={projet.objectifAtteintLe ? "succes" : "neutre"}>
                  {projet.objectifAtteintLe ? "Objectif atteint" : STATUTS_PROJET[projet.statut]}
                </Pastille>
              </div>
              <span className="chiffres">
                {montant(projet.montant)} sur {montant(projet.objectifMontant)}
              </span>
              <Progression
                titre={`Avancement de ${projet.nom}`}
                valeur={projet.montant}
                maximum={projet.objectifMontant}
              />
            </li>
          ))}
        </ul>
      )}
    </Carte>
  );
}

function Groupes({ fiche, pays }: { fiche: Fiche; pays?: Pays }) {
  const groupes = fiche.groupes ?? [];
  return (
    <Carte titre="Tontines de groupe">
      {groupes.length === 0 ? (
        <p className="texte-doux">Aucun groupe.</p>
      ) : (
        <ul className="projets">
          {groupes.map((g) => (
            <li key={g.id}>
              <div>
                <strong>
                  <Link to={`/groupes/${g.id}`}>{g.nom}</Link>
                </strong>
                <PastilleGroupe statut={g.statut} />
              </div>
              <span className="chiffres">
                {nombreMains(g.nombreMains)}
                {g.estCreateur && " · chef du groupe"}
              </span>
              {g.retards > 0 && (
                <span className="retard">
                  En retard de {formaterMontant(g.retards, pays?.symboleDevise ?? "")}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Carte>
  );
}

function TransactionsMembre({ id, codePays }: { id: number; codePays: string }) {
  const [page, setPage] = useState(1);
  const transactions = useTransactions({ membreId: id, page, limite: 10 });
  return (
    <Carte titre="Transactions">
      {transactions.isPending ? (
        <Squelette />
      ) : transactions.isError ? (
        <Erreur erreur={transactions.error} surReessayer={() => void transactions.refetch()} />
      ) : transactions.data.elements.length === 0 ? (
        <Vide texte="Ce membre n'a encore fait aucune transaction." />
      ) : (
        <div className={transactions.isPlaceholderData ? "en-attente" : undefined}>
          <ListeTransactions transactions={transactions.data.elements} codePays={codePays} />
          <Pagination
            page={page}
            limite={transactions.data.limite}
            total={transactions.data.total}
            surPage={setPage}
          />
        </div>
      )}
    </Carte>
  );
}

function Historique({ id }: { id: number }) {
  const [page, setPage] = useState(1);
  const actions = useActions({ membreId: id, page, limite: 5 });
  return (
    <Carte titre="Actions des administrateurs">
      {actions.isPending ? (
        <Squelette lignes={2} />
      ) : actions.isError ? (
        <Erreur erreur={actions.error} surReessayer={() => void actions.refetch()} />
      ) : actions.data.elements.length === 0 ? (
        <p className="texte-doux">Aucune action sur ce compte.</p>
      ) : (
        <>
          <ListeActions actions={actions.data.elements} avecMembre={false} />
          <Pagination
            page={page}
            limite={actions.data.limite}
            total={actions.data.total}
            surPage={setPage}
          />
        </>
      )}
    </Carte>
  );
}

function Score({ id }: { id: number }) {
  const score = useScoreMembre(id);
  if (!score.data) {
    return (
      <Carte titre="Score de fiabilité">
        {score.isError ? (
          <Erreur erreur={score.error} surReessayer={() => void score.refetch()} />
        ) : (
          <Squelette lignes={4} />
        )}
      </Carte>
    );
  }
  const { actuel, historique } = score.data;
  const points = historique.flatMap((h) =>
    h.score === null ? [] : [{ date: h.date, score: h.score }],
  );
  return (
    <Carte titre="Score de fiabilité">
      {actuel.score === null ? (
        <p className="texte-doux">
          {actuel.niveau === "en_construction"
            ? "En construction : il faut au moins un cycle terminé."
            : "Indisponible : le compte n'est pas actif."}
        </p>
      ) : (
        <>
          <p className="score">
            <strong>{actuel.score}</strong>
            <span>sur 100</span>
            <em>{NIVEAUX_SCORE[actuel.niveau]}</em>
          </p>
          <ul className="barres">
            {actuel.criteres.map((c) => (
              <li key={c.cle}>
                <span>{CRITERES_SCORE[c.cle]}</span>
                <strong>
                  {formaterNombre(c.points)} / {formaterNombre(c.maximum)}
                </strong>
                <Progression titre={CRITERES_SCORE[c.cle]} valeur={c.points} maximum={c.maximum} />
              </li>
            ))}
          </ul>
        </>
      )}
      {points.length > 1 && (
        <>
          <h3>Évolution</h3>
          <GraphiqueScore points={points} />
        </>
      )}
    </Carte>
  );
}
