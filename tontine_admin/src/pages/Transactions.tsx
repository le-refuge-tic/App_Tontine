import { useTransactions } from "../api/requetes";
import { Bouton } from "../composants/Bouton";
import { Carte, Entete, Erreur, Pagination, Segments, Squelette, Vide } from "../composants/Elements";
import { FiltreDates } from "../composants/FiltreDates";
import { ListeTransactions } from "../composants/ListeTransactions";
import { STATUTS_TRANSACTION, TYPES_TRANSACTION } from "../constants/libelles";
import { choixValide, useFiltres } from "../utils/useFiltres";

export function Transactions() {
  const { lire, page, changer, effacer } = useFiltres();
  const type = choixValide(lire("type"), TYPES_TRANSACTION);
  const statut = choixValide(lire("statut"), STATUTS_TRANSACTION);
  const du = lire("du");
  const au = lire("au");
  const transactions = useTransactions({ page, type, statut, du, au });
  const filtre = Boolean(type || statut || du || au);

  return (
    <>
      <Entete titre="Transactions" />
      <div className="filtres">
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
            {Object.entries(STATUTS_TRANSACTION).map(([valeur, titre]) => (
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
