import { useCallback } from "react";
import { useTransactions } from "../api/requetes";
import { Bouton } from "../composants/Bouton";
import { BoutonExport } from "../composants/BoutonExport";
import { ChampRecherche } from "../composants/ChampRecherche";
import { Carte, Entete, Erreur, Pagination, Segments, Squelette, Vide } from "../composants/Elements";
import { FiltreDates } from "../composants/FiltreDates";
import { ListeTransactions } from "../composants/ListeTransactions";
import { TotauxTransactions } from "../composants/TotauxTransactions";
import { FILTRES_STATUT_TRANSACTION, TYPES_TRANSACTION } from "../constants/libelles";
import { nettoyerRecherche } from "../utils/recherche";
import { choixValide, useFiltres } from "../utils/useFiltres";

export function Transactions() {
  const { lire, page, changer, effacer } = useFiltres();
  const type = choixValide(lire("type"), TYPES_TRANSACTION);
  const statut = choixValide(lire("statut"), FILTRES_STATUT_TRANSACTION);
  const du = lire("du");
  const au = lire("au");
  const recherche = lire("recherche");
  const filtres = {
    type,
    ...(statut === "lent" ? { lent: "oui" } : { statut }),
    du,
    au,
    recherche: nettoyerRecherche(recherche),
  };
  const transactions = useTransactions({ page, ...filtres });
  const filtre = Boolean(type || statut || du || au || recherche);
  const rechercher = useCallback((texte: string) => changer({ recherche: texte }), [changer]);

  return (
    <>
      <Entete titre="Transactions">
        <BoutonExport liste="transactions" filtres={filtres} total={transactions.data?.total} />
      </Entete>
      <div className="filtres">
        <ChampRecherche
          nom="Rechercher une transaction"
          indication="Nom, téléphone, référence, n° FedaPay"
          valeur={recherche}
          surRecherche={rechercher}
        />
        <Segments
          nom="Type d'opération"
          valeur={type}
          options={[
            { valeur: "", titre: "Toutes" },
            { valeur: "depot", titre: "Dépôts" },
            { valeur: "retrait", titre: "Retraits" },
          ]}
          surChoix={(v) => changer({ type: v })}
        />
        <label className="filtre">
          Statut
          <select value={statut} onChange={(e) => changer({ statut: e.target.value })}>
            <option value="">Tous</option>
            {Object.entries(FILTRES_STATUT_TRANSACTION).map(([valeur, titre]) => (
              <option key={valeur} value={valeur}>
                {titre}
              </option>
            ))}
          </select>
        </label>
        <FiltreDates du={du} au={au} surChoix={changer} />
        {filtre && (
          <Bouton variante="discret" onClick={effacer}>
            Effacer les filtres
          </Bouton>
        )}
      </div>
      <Carte>
        {transactions.isPending ? (
          <Squelette lignes={8} />
        ) : transactions.isError ? (
          <Erreur erreur={transactions.error} surReessayer={() => void transactions.refetch()} />
        ) : transactions.data.elements.length === 0 ? (
          <Vide
            texte={
              filtre
                ? "Aucune transaction ne correspond à ces filtres."
                : "Aucune transaction pour l'instant."
            }
          />
        ) : (
          <div className={transactions.isPlaceholderData ? "en-attente" : undefined}>
            <TotauxTransactions filtres={filtres} />
            <ListeTransactions transactions={transactions.data.elements} />
            <Pagination
              page={page}
              limite={transactions.data.limite}
              total={transactions.data.total}
              surPage={(p) => changer({ page: p })}
            />
          </div>
        )}
      </Carte>
    </>
  );
}
