import { useActivite } from "../api/requetes";
import { formaterDate, formaterNombre } from "../utils/format";
import { Carte, Erreur, Squelette } from "./Elements";
import { GraphiqueActivite } from "./GraphiqueActivite";

/** Dépôts, retraits et inscriptions des 30 derniers jours. */
export function Activite({ montant }: { montant: (v: number) => string }) {
  const activite = useActivite();
  const d = activite.data;
  return (
    <Carte titre="Activité des 30 derniers jours">
      {activite.isError && !d ? (
        <Erreur erreur={activite.error} surReessayer={() => void activite.refetch()} />
      ) : !d ? (
        <Squelette lignes={6} />
      ) : (
        <>
          <dl className="totaux">
            {(
              [
                ["depots", "Dépôts", montant],
                ["retraits", "Retraits", montant],
                ["inscriptions", "Inscriptions", formaterNombre],
              ] as const
            ).map(([cle, titre, formater]) => (
              <div key={cle}>
                <dt>
                  {cle !== "inscriptions" && <span className={`cle cle-${cle}`} aria-hidden />}
                  {titre}
                </dt>
                <dd>
                  <strong>{formater(d.total[cle])}</strong>
                  <small>30 jours d'avant : {formater(d.precedent[cle])}</small>
                </dd>
              </div>
            ))}
          </dl>
          {d.jours.some((j) => j.depots > 0 || j.retraits > 0) ? (
            <GraphiqueActivite jours={d.jours} montant={montant} />
          ) : (
            <p className="texte-doux">Aucun dépôt ni retrait réussi sur cette période.</p>
          )}
          <details className="chiffres-jour">
            <summary>Voir les chiffres par jour</summary>
            <table className="tableau">
              <thead>
                <tr>
                  <th>Jour</th>
                  <th className="droite">Dépôts</th>
                  <th className="droite">Retraits</th>
                  <th className="droite">Inscriptions</th>
                </tr>
              </thead>
              <tbody>
                {d.jours.toReversed().map((j) => (
                  <tr key={j.jour}>
                    <td className="cellule-titre">{formaterDate(j.jour)}</td>
                    <td data-titre="Dépôts" className="droite chiffres">
                      {montant(j.depots)}
                    </td>
                    <td data-titre="Retraits" className="droite chiffres">
                      {montant(j.retraits)}
                    </td>
                    <td data-titre="Inscriptions" className="droite chiffres">
                      {formaterNombre(j.inscriptions)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </Carte>
  );
}
