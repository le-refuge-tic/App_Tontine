import { ArrowDownLeft, ArrowUpRight, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { usePays } from "../api/requetes";
import type { Pays, Transaction } from "../api/types";
import { TYPES_TRANSACTION } from "../constants/libelles";
import {
  formaterDate,
  formaterDateHeure,
  formaterHeure,
  formaterMontant,
  formaterTelephone,
  trouverPays,
} from "../utils/format";
import { decrireCycle, nomCycle } from "../utils/cycles";
import { Definitions, PastilleTransaction } from "./Elements";
import { Fenetre } from "./Fenetre";

const objet = (t: Transaction) =>
  t.groupe ? `Groupe « ${t.groupe.nom} »` : t.epargne ? `Projet « ${t.epargne.nom} »` : "Cotisation";
/** Même texte ; le nom d'un groupe ouvre sa fiche. */
const objetAvecLien = (t: Transaction, texte = objet(t)) =>
  t.groupe ? <Link to={`/groupes/${t.groupe.id}`}>{texte}</Link> : texte;
/** Tableau : « Cotisation · cycle n° 2 » pour un retrait de cotisation. */
const objetCourt = (t: Transaction) => (t.cycle ? `${objet(t)} · ${nomCycle(t.cycle)}` : objet(t));
const estRetraitCotisation = (t: Transaction) => t.type === "retrait" && !t.epargne && !t.groupe;

/** Tableau de transactions. `codePays` : fiche d'un membre (colonne « Membre » retirée). `dansGroupe` : fiche d'un groupe (son nom n'est pas répété). */
export function ListeTransactions({
  transactions,
  codePays,
  dansGroupe = false,
}: {
  transactions: Transaction[];
  codePays?: string;
  dansGroupe?: boolean;
}) {
  const { data: pays } = usePays();
  const [choisie, setChoisie] = useState<Transaction | null>(null);
  const avecMembre = codePays === undefined;
  const paysDe = (t: Transaction) => trouverPays(pays, codePays ?? t.membre?.codePays);

  return (
    <>
      <table className="tableau">
        <thead>
          <tr>
            <th>Opération</th>
            {avecMembre && <th>Membre</th>}
            <th>Date</th>
            <th>Statut</th>
            <th className="droite">Montant</th>
            <th>
              <span className="invisible">Détail</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t) => {
            const p = paysDe(t);
            const Icone = t.type === "depot" ? ArrowDownLeft : ArrowUpRight;
            return (
              <tr key={t.id}>
                <td className="cellule-titre">
                  <span className="avec-icone">
                    <span className={`rond rond-${t.type}`} aria-hidden>
                      <Icone size={17} />
                    </span>
                    <span>
                      <strong>{TYPES_TRANSACTION[t.type]}</strong>
                      {!dansGroupe && <small>{objetAvecLien(t, objetCourt(t))}</small>}
                    </span>
                  </span>
                </td>
                {avecMembre && (
                  <td data-titre="Membre">
                    {t.membre ? <Link to={`/membres/${t.membre.id}`}>{t.membre.nom}</Link> : "–"}
                  </td>
                )}
                <td data-titre="Date" className="date">
                  <span>
                    {formaterDate(t.dateOperation, p?.fuseau)}
                    <small>{formaterHeure(t.dateOperation, p?.fuseau)}</small>
                  </span>
                </td>
                <td data-titre="Statut">
                  <PastilleTransaction statut={t.statut} />
                </td>
                <td data-titre="Montant" className="droite montant">
                  {formaterMontant(t.montant, p?.symboleDevise ?? "")}
                </td>
                <td className="droite cellule-detail">
                  <button
                    type="button"
                    className="lien-detail"
                    onClick={() => setChoisie(t)}
                    aria-label={`Détail : ${TYPES_TRANSACTION[t.type]} n° ${t.id}`}
                  >
                    <span>Détail</span> <ChevronRight size={16} aria-hidden />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {choisie && (
        <DetailTransaction t={choisie} pays={paysDe(choisie)} surFermer={() => setChoisie(null)} />
      )}
    </>
  );
}

function DetailTransaction({
  t,
  pays,
  surFermer,
}: {
  t: Transaction;
  pays?: Pays;
  surFermer: () => void;
}) {
  const montant = (v: number) => formaterMontant(v, pays?.symboleDevise ?? "");
  const lignes: [string, React.ReactNode][] = [
    ["Statut", <PastilleTransaction key="s" statut={t.statut} />],
    ["Concerne", objetAvecLien(t)],
    ["Date", formaterDateHeure(t.dateOperation, pays?.fuseau)],
  ];
  if (t.membre) {
    lignes.push([
      "Membre",
      <>
        {t.membre.nom}
        <br />
        {formaterTelephone(t.membre.phone, pays)}
      </>,
    ]);
  }
  if (t.moyenPaiement) lignes.push(["Moyen de paiement", t.moyenPaiement.libelle]);
  if (estRetraitCotisation(t)) {
    lignes.push(["Cycle", t.cycle ? decrireCycle(t.cycle) : "–"]);
    lignes.push(["Type de retrait", t.estRetraitTotal ? "Total" : "Partiel"]);
    if (t.montantRetenu > 0) {
      const taux =
        t.tauxRetenue === null ? "" : ` (${String(t.tauxRetenue).replace(".", ",")} %)`;
      lignes.push([t.estAnticipe ? "Pénalité" : "Retenue", montant(t.montantRetenu) + taux]);
    }
  }
  if (t.fraisFedapay > 0) lignes.push(["Frais FedaPay", montant(t.fraisFedapay)]);
  lignes.push(["Référence", <code key="r">{t.referenceUnique}</code>]);
  lignes.push(["N° FedaPay", t.idFedapay ? <code>{t.idFedapay}</code> : "Pas transmis"]);

  return (
    <Fenetre titre={`${TYPES_TRANSACTION[t.type]} n° ${t.id}`} surFermer={surFermer}>
      <p className="gros-montant">{montant(t.montant)}</p>
      <Definitions lignes={lignes} />
    </Fenetre>
  );
}
