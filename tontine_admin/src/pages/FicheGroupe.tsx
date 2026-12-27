import { ArrowLeft } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useGroupe, usePays, useTransactions } from "../api/requetes";
import type { DetailGroupe, Pays, TourGroupe } from "../api/types";
import {
  Carte,
  Definitions,
  Entete,
  Erreur,
  Pagination,
  Pastille,
  PastilleGroupe,
  PastilleMembre,
  Squelette,
  Vide,
} from "../composants/Elements";
import { ListeTransactions } from "../composants/ListeTransactions";
import { ORDRES_GROUPE, RYTHMES_GROUPE } from "../constants/libelles";
import { formaterDate, formaterMontant, trouverPays } from "../utils/format";
import { etatTour, nombreMains, type EtatTour } from "../utils/groupes";

/** Une clé par groupe : la pagination repart de zéro d'un groupe à l'autre. */
export function FicheGroupe() {
  const id = Number(useParams().id);
  return <Contenu key={id} id={id} />;
}

interface Props {
  groupe: DetailGroupe;
  pays?: Pays;
}

function Contenu({ id }: { id: number }) {
  const detail = useGroupe(id);
  const { data: pays } = usePays();

  const retour = (
    <Link to="/groupes" className="retour">
      <ArrowLeft size={18} aria-hidden /> Groupes
    </Link>
  );

  if (!detail.data) {
    return (
      <>
        {retour}
        <Entete titre="Fiche groupe" />
        <Carte>
          {detail.isError ? (
            <Erreur erreur={detail.error} surReessayer={() => void detail.refetch()} />
          ) : (
            <Squelette lignes={8} />
          )}
        </Carte>
      </>
    );
  }

  const g = detail.data;
  const p = trouverPays(pays, g.codePays);
  const montant = (v: number) => formaterMontant(v, p?.symboleDevise ?? "");

  return (
    <>
      {retour}
      <Entete titre={g.nom} texte={`${p?.nom ?? g.codePays} · créé le ${formaterDate(g.creeLe, p?.fuseau)}`}>
        <span className="entete-pastilles">
          {g.retards > 0 && <Pastille ton="danger">En retard</Pastille>}
          <PastilleGroupe statut={g.statut} />
        </span>
      </Entete>

      <section className="bandeau" aria-label="Argent du groupe">
        <div>
          <span>Cagnotte d'un tour</span>
          <strong>{montant(g.cagnotte)}</strong>
        </div>
        <div>
          <span>Retards</span>
          <strong>{montant(g.retards)}</strong>
        </div>
        <div>
          <span>À retirer par les membres</span>
          <strong>{montant(g.membres.reduce((total, m) => total + m.disponible, 0))}</strong>
        </div>
      </section>

      <div className="colonnes">
        <Membres groupe={g} pays={p} />
        <Reglages groupe={g} pays={p} />
      </div>
      <Tours groupe={g} pays={p} />
      <TransactionsGroupe id={id} />
    </>
  );
}

function Reglages({ groupe: g, pays }: Props) {
  const montant = (v: number) => formaterMontant(v, pays?.symboleDevise ?? "");
  const lignes: [string, ReactNode][] = [
    ["Chef du groupe", <Link key="c" to={`/membres/${g.createur.id}`}>{g.createur.nom}</Link>],
    ["Mains prises", `${g.mainsPrises} sur ${g.nombreMains}`],
    ["Maximum par personne", nombreMains(g.maxMainsParPersonne)],
    ["Par main et par tour", montant(g.cotisation)],
    [`Commission (${String(g.tauxCommission).replace(".", ",")} %)`, `${montant(g.commissionParTour)} par tour`],
    ["Rythme", RYTHMES_GROUPE[g.rythme]],
    ["Ordre des tours", ORDRES_GROUPE[g.modeOrdre]],
    ["Premier tour", formaterDate(g.dateDepart)],
    ["Dernier tour", formaterDate(g.dateDernierTour)],
  ];
  if (g.lanceLe) lignes.push(["Lancé le", formaterDate(g.lanceLe, pays?.fuseau)]);
  if (g.termineLe) lignes.push(["Terminé le", formaterDate(g.termineLe, pays?.fuseau)]);
  if (g.annuleLe) lignes.push(["Annulé le", formaterDate(g.annuleLe, pays?.fuseau)]);
  return (
    <Carte titre="Réglages">
      <Definitions lignes={lignes} />
    </Carte>
  );
}

function Membres({ groupe: g, pays }: Props) {
  const montant = (v: number) => formaterMontant(v, pays?.symboleDevise ?? "");
  const avecAccord = g.statut === "en_formation" && g.modeOrdre === "choisi" && g.tours !== null;
  return (
    <Carte titre="Membres">
      <table className="tableau">
        <thead>
          <tr>
            <th>Membre</th>
            <th>Mains</th>
            {avecAccord && <th>Ordre accepté</th>}
            <th className="droite">Retards</th>
            <th className="droite">À retirer</th>
          </tr>
        </thead>
        <tbody>
          {g.membres.map((m) => (
            <tr key={m.membreId}>
              <td className="cellule-titre">
                <span>
                  <Link to={`/membres/${m.membreId}`}>{m.nom}</Link>
                  {m.estCreateur && <small>Chef du groupe</small>}
                  {m.statut !== "actif" && (
                    <>
                      {" "}
                      <PastilleMembre statut={m.statut} />
                    </>
                  )}
                </span>
              </td>
              <td data-titre="Mains" className="chiffres">
                {m.nombreMains}
              </td>
              {avecAccord && <td data-titre="Ordre accepté">{m.ordreAccepte || m.estCreateur ? "Oui" : "Pas encore"}</td>}
              <td data-titre="Retards" className="droite">
                {m.retards > 0 ? <span className="retard">{montant(m.retards)}</span> : "–"}
              </td>
              <td data-titre="À retirer" className="droite">
                <span>
                  {m.disponible > 0 ? <span className="montant">{montant(m.disponible)}</span> : "–"}
                  {m.retraitEnAttente > 0 && <small>Retrait en attente : {montant(m.retraitEnAttente)}</small>}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Carte>
  );
}

const ETATS_TOUR: Record<EtatTour, { titre: string; ton: "succes" | "attente" | "danger" | "neutre" }> = {
  complet: { titre: "Complet", ton: "succes" },
  retards: { titre: "Retards", ton: "danger" },
  prochain: { titre: "Prochain", ton: "attente" },
  a_venir: { titre: "À venir", ton: "neutre" },
};

function Tours({ groupe: g, pays }: Props) {
  if (!g.tours) {
    return (
      <Carte titre="Tours">
        <p className="texte-doux">
          {g.modeOrdre === "tirage"
            ? "L'ordre sera tiré au sort au lancement."
            : "Le chef du groupe n'a pas encore choisi l'ordre."}
        </p>
      </Carte>
    );
  }
  const tours = g.tours;
  return (
    <Carte titre={g.statut === "en_formation" ? "Tours (ordre proposé)" : "Tours"}>
      <table className="tableau">
        <thead>
          <tr>
            <th>Tour</th>
            <th>Reçoit la cagnotte</th>
            <th className="droite">Versé</th>
            <th className="droite">Commission</th>
            <th>État</th>
          </tr>
        </thead>
        <tbody>
          {tours.map((t) => (
            <LigneTour key={t.numero} t={t} etat={etatTour(t, tours)} pays={pays} />
          ))}
        </tbody>
      </table>
    </Carte>
  );
}

function LigneTour({ t, etat, pays }: { t: TourGroupe; etat: EtatTour; pays?: Pays }) {
  const montant = (v: number) => formaterMontant(v, pays?.symboleDevise ?? "");
  const { titre, ton } = ETATS_TOUR[etat];
  // Un tour à venir n'attend encore personne : la liste de tous n'apprend rien.
  const aPayer = etat === "retards" || etat === "prochain" ? (t.argent?.impayes ?? []) : [];
  return (
    <tr>
      <td className="cellule-titre">
        <span>
          <strong>Tour {t.numero}</strong>
          <small className="date">{formaterDate(t.date)}</small>
        </span>
      </td>
      <td data-titre="Reçoit la cagnotte">{t.nom}</td>
      <td data-titre="Versé" className="droite montant">
        {t.argent ? montant(t.argent.recu) : "–"}
      </td>
      <td data-titre="Commission" className="droite">
        {t.argent && t.argent.commission > 0 ? montant(t.argent.commission) : "–"}
      </td>
      <td data-titre="État">
        <span className="liste-courte">
          <span>
            <Pastille ton={ton}>{titre}</Pastille>
          </span>
          {aPayer.map((i) => (
            <small key={i.membreId}>
              {i.nom} : {etat === "retards" ? "doit" : "attendu"} {montant(i.reste)}
            </small>
          ))}
          {t.argent?.payesParAutrui.map((x) => (
            <small key={`autrui-${x.membreId}`}>
              {x.nom} : payé par {x.payePar}
            </small>
          ))}
        </span>
      </td>
    </tr>
  );
}

function TransactionsGroupe({ id }: { id: number }) {
  const [page, setPage] = useState(1);
  const transactions = useTransactions({ groupeId: id, page, limite: 10 });
  return (
    <Carte titre="Transactions">
      {transactions.isPending ? (
        <Squelette />
      ) : transactions.isError ? (
        <Erreur erreur={transactions.error} surReessayer={() => void transactions.refetch()} />
      ) : transactions.data.elements.length === 0 ? (
        <Vide texte="Aucun versement ni retrait dans ce groupe." />
      ) : (
        <div className={transactions.isPlaceholderData ? "en-attente" : undefined}>
          <ListeTransactions transactions={transactions.data.elements} dansGroupe />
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
