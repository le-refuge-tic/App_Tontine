import { useActions } from "../api/requetes";
import { Bouton } from "../composants/Bouton";
import { Carte, Entete, Erreur, Pagination, Squelette, Vide } from "../composants/Elements";
import { FiltreDates } from "../composants/FiltreDates";
import { ListeActions } from "../composants/ListeActions";
import { ACTIONS } from "../constants/libelles";
import { choixValide, useFiltres } from "../utils/useFiltres";

export function Journal() {
  const { lire, page, changer, effacer } = useFiltres();
  const action = choixValide(lire("action"), ACTIONS);
  const du = lire("du");
  const au = lire("au");
  const actions = useActions({ page, action, du, au });
  const filtre = Boolean(action || du || au);

  return (
    <>
      <Entete
        titre="Journal"
        texte="Tout ce que les administrateurs ont fait. Rien ne peut y être modifié ni effacé."
      />
      <div className="filtres">
        <label className="filtre">
          Action
          <select value={action} onChange={(e) => changer({ action: e.target.value })}>
            <option value="">Toutes</option>
            {Object.entries(ACTIONS).map(([valeur, titre]) => (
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
        {actions.isPending ? (
          <Squelette lignes={6} />
        ) : actions.isError ? (
          <Erreur erreur={actions.error} surReessayer={() => void actions.refetch()} />
        ) : actions.data.elements.length === 0 ? (
          <Vide
            texte={
              filtre
                ? "Aucune action ne correspond à ces filtres."
                : "Aucune action d'administration pour l'instant."
            }
          />
        ) : (
          <div className={actions.isPlaceholderData ? "en-attente" : undefined}>
            <ListeActions actions={actions.data.elements} />
            <Pagination
              page={page}
              limite={actions.data.limite}
              total={actions.data.total}
              surPage={(p) => changer({ page: p })}
            />
          </div>
        )}
      </Carte>
    </>
  );
}
