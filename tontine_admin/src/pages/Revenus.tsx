import { Link } from "react-router-dom";
import { useDetailRevenus, usePays, useRevenus } from "../api/requetes";
import type { TypeRevenu } from "../api/types";
import { Carte, Entete, Erreur, Pagination, Segments, Squelette, Vide } from "../composants/Elements";
import { FiltreDates } from "../composants/FiltreDates";
import { TYPES_REVENU } from "../constants/libelles";
import { formaterDate, formaterMois, formaterMontant, symboleCommun, trouverPays } from "../utils/format";
import { bornesPeriode, type Periode } from "../utils/periodes";
import { choixValide, useFiltres } from "../utils/useFiltres";

const PERIODES: { valeur: Periode; titre: string }[] = [
  { valeur: "tout", titre: "Tout" },
  { valeur: "mois", titre: "Ce mois" },
  { valeur: "mois-dernier", titre: "Mois dernier" },
  { valeur: "annee", titre: "Cette année" },
];
const MOIS_AFFICHES = 12;

/** Ce que l'application gagne. Les frais FedaPay, payés par le membre, n'y sont pas. */
export function Revenus() {
  const { lire, page, changer } = useFiltres();
  const type = choixValide(lire("type"), TYPES_REVENU);
  const du = lire("du");
  const au = lire("au");
  const revenus = useRevenus({ du, au });
  const detail = useDetailRevenus({ page, type, du, au });
  const { data: pays } = usePays();
  const montant = (v: number) => formaterMontant(v, symboleCommun(pays));

  const periode = PERIODES.find(({ valeur }) => {
    const bornes = bornesPeriode(valeur);
    return bornes.du === du && bornes.au === au;
  });
  const d = revenus.data;
  const somme = (...types: TypeRevenu[]) => types.reduce((s, t) => s + (d?.parType[t] ?? 0), 0);
  const parType = (Object.keys(TYPES_REVENU) as TypeRevenu[])
    .map((t) => ({ cle: t, titre: TYPES_REVENU[t], total: d?.parType[t] ?? 0 }))
    .filter((l) => l.total > 0)
    .sort((a, b) => b.total - a.total);
  const parMois = (d?.parMois ?? [])
    .slice(-MOIS_AFFICHES)
    .reverse()
    .map((m) => ({ cle: m.mois, titre: formaterMois(m.mois), total: m.total }));

  return (
    <>
      <Entete titre="Revenus" texte="Ce que l'application gagne : fonds de caisse, pénalités, retenues et commissions des groupes." />
      <div className="filtres">
        <Segments
          nom="Période"
          valeur={periode?.valeur ?? ("" as Periode)}
          options={PERIODES}
          surChoix={(p) => changer(bornesPeriode(p))}
        />
        <FiltreDates du={du} au={au} surChoix={changer} />
      </div>

      {revenus.isPending ? (
        <Carte>
          <Squelette lignes={4} />
        </Carte>
      ) : revenus.isError ? (
        <Carte>
          <Erreur erreur={revenus.error} surReessayer={() => void revenus.refetch()} />
        </Carte>
      ) : (
        <div className={revenus.isPlaceholderData ? "en-attente" : undefined}>
          <section className="bandeau" aria-label="Gains de la période">
            <div>
              <span>Total gagné</span>
              <strong>{montant(revenus.data.total)}</strong>
            </div>
            <div>
              <span>Fonds de caisse</span>
              <strong>{montant(somme("fonds_caisse"))}</strong>
            </div>
            <div>
              <span>Pénalités</span>
              <strong>{montant(somme("penalite_cotisation", "penalite"))}</strong>
            </div>
          </section>
          <p className="note">
            Les dépenses (hébergement, salaires…) ne sont pas déduites. Les frais FedaPay, payés par
            le membre, ne sont pas comptés.
          </p>
          {revenus.data.total > 0 && (
            <div className="grille-2">
              <Carte titre="D'où vient l'argent">
                <Barres lignes={parType} montant={montant} />
              </Carte>
              <Carte
                titre={
                  revenus.data.parMois.length > MOIS_AFFICHES
                    ? `Mois par mois (${MOIS_AFFICHES} derniers)`
                    : "Mois par mois"
                }
              >
                <Barres lignes={parMois} montant={montant} />
              </Carte>
            </div>
          )}
        </div>
      )}

      <Carte
        titre="Détail des gains"
        action={
          <select
            aria-label="Type de gain"
            value={type}
            onChange={(e) => changer({ type: e.target.value })}
          >
            <option value="">Tous les types</option>
            {Object.entries(TYPES_REVENU).map(([valeur, titre]) => (
              <option key={valeur} value={valeur}>
                {titre}
              </option>
            ))}
          </select>
        }
      >
        {detail.isPending ? (
          <Squelette lignes={6} />
        ) : detail.isError ? (
          <Erreur erreur={detail.error} surReessayer={() => void detail.refetch()} />
        ) : detail.data.elements.length === 0 ? (
          <Vide texte={type || du || au ? "Aucun gain pour ce choix." : "Aucun gain pour l'instant."} />
        ) : (
          <div className={detail.isPlaceholderData ? "en-attente" : undefined}>
            <table className="tableau">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Membre</th>
                  <th>Date</th>
                  <th className="droite">Montant</th>
                </tr>
              </thead>
              <tbody>
                {detail.data.elements.map((l) => (
                  <tr key={l.id}>
                    <td className="cellule-titre">
                      <strong>{TYPES_REVENU[l.type]}</strong>
                    </td>
                    <td data-titre="Membre">
                      <Link to={`/membres/${l.membre.id}`}>{l.membre.nom}</Link>
                    </td>
                    <td data-titre="Date" className="date">
                      {formaterDate(l.date)}
                    </td>
                    <td data-titre="Montant" className="droite montant">
                      {formaterMontant(
                        l.montant,
                        trouverPays(pays, l.membre.codePays)?.symboleDevise ?? "",
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              page={page}
              limite={detail.data.limite}
              total={detail.data.total}
              surPage={(p) => changer({ page: p })}
            />
          </div>
        )}
      </Carte>
    </>
  );
}

function Barres({
  lignes,
  montant,
}: {
  lignes: { cle: string; titre: string; total: number }[];
  montant: (valeur: number) => string;
}) {
  const plusGrand = Math.max(1, ...lignes.map((l) => l.total));
  return (
    <ul className="barres">
      {lignes.map((l) => (
        <li key={l.cle}>
          <span>{l.titre}</span>
          <strong className="chiffres">{montant(l.total)}</strong>
          <span className="rail" aria-hidden>
            <span style={{ width: `${(l.total / plusGrand) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
