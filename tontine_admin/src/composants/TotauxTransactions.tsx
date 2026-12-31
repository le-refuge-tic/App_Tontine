import { useTotauxTransactions, type Filtres } from "../api/requetes";
import type { TotalOperations } from "../api/types";
import { formaterMontant, formaterNombre } from "../utils/format";

const operations = (n: number) => `${formaterNombre(n)} opération${n > 1 ? "s" : ""}`;

/** Argent de toute la sélection (toutes les pages), une ligne par devise. */
export function TotauxTransactions({ filtres }: { filtres: Filtres }) {
  const totaux = useTotauxTransactions(filtres);
  // Un complément : en cas d'erreur, la liste en dessous dit déjà ce qui ne va pas.
  if (!totaux.data) return null;
  return totaux.data.map((t) => {
    const case_ = (titre: string, total: TotalOperations) => (
      <div>
        <dt>{titre}</dt>
        <dd>
          <strong>{formaterMontant(total.montant, t.symbole)}</strong>
          <small>{operations(total.nombre)}</small>
        </dd>
      </div>
    );
    return (
      <dl
        key={t.devise}
        className={`totaux totaux-4 ${totaux.isPlaceholderData ? "en-attente" : ""}`}
        aria-label="Totaux de la sélection"
      >
        {case_("Dépôts réussis", t.depots.reussis)}
        {case_("Retraits réussis", t.retraits.reussis)}
        {case_("Dépôts en attente", t.depots.enAttente)}
        {case_("Retraits en attente", t.retraits.enAttente)}
      </dl>
    );
  });
}
