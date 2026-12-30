import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { usePays, useTableauDeBord, useTransactions } from "../api/requetes";
import type { StatutMembre } from "../api/types";
import { Activite } from "../composants/Activite";
import { ATraiter } from "../composants/ATraiter";
import { Carte, Entete, Erreur, Squelette, Vide } from "../composants/Elements";
import { ListeTransactions } from "../composants/ListeTransactions";
import { SOURCES_CAISSE } from "../constants/libelles";
import { formaterMontant, formaterNombre, symboleCommun } from "../utils/format";

const LIGNES_MEMBRES: { statut: StatutMembre; titre: string }[] = [
  { statut: "actif", titre: "Actifs" },
  { statut: "suspendu", titre: "Suspendus" },
  { statut: "cloture", titre: "Clôturés" },
];

export function TableauDeBord() {
  const tableau = useTableauDeBord();
  const recentes = useTransactions({ limite: 6 });
  const { data: pays } = usePays();
  const symbole = symboleCommun(pays);
  const montant = (v: number) => formaterMontant(v, symbole);

  const d = tableau.data;
  const caisse = Object.entries(d?.caisseApplication ?? {}).sort((a, b) => b[1] - a[1]);
  // Le fonds de caisse n'est plus dans le solde des membres : il appartient à l'app dès son prélèvement.
  const cotisationsDues = d ? d.soldes.cotisation : 0;
  const groupes = d ? d.soldes.groupe + d.soldes.groupeEnCours : 0;
  const plusGrand = Math.max(1, ...caisse.map(([, v]) => v));

  return (
    <>
      <Entete titre="Tableau de bord" />
      <ATraiter montant={montant} />
      {tableau.isError && (
        <Carte>
          <Erreur erreur={tableau.error} surReessayer={() => void tableau.refetch()} />
        </Carte>
      )}
      {tableau.isPending && (
        <Carte>
          <Squelette lignes={4} />
        </Carte>
      )}
      {d && (
        <>
          <section className="bandeau" aria-label="Argent des membres">
            <div>
              <span>Total dû aux membres</span>
              <strong>{montant(cotisationsDues + d.soldes.epargne + groupes)}</strong>
            </div>
            <div>
              <span>Dont cotisations</span>
              <strong>{montant(cotisationsDues)}</strong>
            </div>
            <div>
              <span>Dont projets</span>
              <strong>{montant(d.soldes.epargne)}</strong>
            </div>
            <div>
              <span>Dont groupes</span>
              <strong>{montant(groupes)}</strong>
            </div>
          </section>
          <p className="note">
            Avant pénalités et retenues éventuelles. Les fonds de caisse ne sont pas compris : ils
            appartiennent à l'application.
            {d.soldes.groupeEnCours > 0 &&
              ` Groupes : ${montant(d.soldes.groupeEnCours)} attendent la date de leur tour.`}
            {d.soldes.bloque > 0 && ` Dont ${montant(d.soldes.bloque)} bloqués en garantie.`}
          </p>

          <Activite montant={montant} />

          <div className="grille-3">
            <Carte titre="Membres">
              <ul className="liste-liens">
                {LIGNES_MEMBRES.map(({ statut, titre }) => (
                  <li key={statut}>
                    <Link to={`/membres?statut=${statut}`}>
                      <span>{titre}</span>
                      <strong>{formaterNombre(d.membres[statut] ?? 0)}</strong>
                      <ChevronRight size={17} aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </Carte>

            <Carte titre="Transactions en attente">
              <p className="chiffre">{formaterNombre(d.transactionsEnAttente.nombre)}</p>
              <p className="texte-doux">
                {d.transactionsEnAttente.nombre === 0
                  ? "Rien à surveiller."
                  : `Pour ${montant(d.transactionsEnAttente.montant)} au total.`}
              </p>
              {d.transactionsEnAttente.nombre > 0 && (
                <Link className="lien" to="/transactions?statut=en_attente">
                  Voir ces transactions
                </Link>
              )}
            </Carte>

            <Carte
              titre="Caisse de l'application"
              action={
                <Link className="lien" to="/revenus">
                  Détail
                </Link>
              }
            >
              {caisse.length === 0 ? (
                <p className="texte-doux">Aucun encaissement pour l'instant.</p>
              ) : (
                <ul className="barres">
                  {caisse.map(([source, total]) => (
                    <li key={source}>
                      <span>{SOURCES_CAISSE[source] ?? source}</span>
                      <strong>{montant(total)}</strong>
                      <span className="rail" aria-hidden>
                        <span style={{ width: `${(total / plusGrand) * 100}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Carte>
          </div>
        </>
      )}

      <Carte
        titre="Dernières transactions"
        action={
          <Link className="lien" to="/transactions">
            Tout voir
          </Link>
        }
      >
        {recentes.isPending ? (
          <Squelette />
        ) : recentes.isError ? (
          <Erreur erreur={recentes.error} surReessayer={() => void recentes.refetch()} />
        ) : recentes.data.elements.length === 0 ? (
          <Vide texte="Aucune transaction pour l'instant." />
        ) : (
          <ListeTransactions transactions={recentes.data.elements} />
        )}
      </Carte>
    </>
  );
}
