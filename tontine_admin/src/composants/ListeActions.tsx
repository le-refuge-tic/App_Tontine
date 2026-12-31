import { Link } from "react-router-dom";
import type { ActionAdmin } from "../api/types";
import { ACTIONS, REGLAGES_MOYEN, STATUTS_MEMBRE } from "../constants/libelles";
import { formaterDateHeure } from "../utils/format";

const estObjet = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function enTexte(valeur: unknown): string {
  if (valeur === null || valeur === undefined || valeur === "") return "vide";
  if (valeur === true) return "oui";
  if (valeur === false) return "non";
  return typeof valeur === "object" ? JSON.stringify(valeur) : String(valeur);
}

const statutEnClair = (v: unknown) =>
  STATUTS_MEMBRE[v as keyof typeof STATUTS_MEMBRE] ?? enTexte(v);

/** Détails du journal en phrases courtes (statut, avant → après, ou copie supprimée). */
function detailsEnClair({ action, entite, details }: ActionAdmin): string[] {
  if (!details) return [];
  if (action === "changer_statut") {
    const lignes = [`${statutEnClair(details.ancien)} → ${statutEnClair(details.nouveau)}`];
    if (details.motif) lignes.push(`Motif : ${enTexte(details.motif)}`);
    return lignes;
  }
  if (action === "exporter") {
    const filtres = estObjet(details.filtres) ? Object.entries(details.filtres) : [];
    return [
      `${enTexte(details.lignes)} ligne(s)`,
      filtres.length > 0
        ? `Filtres : ${filtres.map(([cle, v]) => `${cle} = ${enTexte(v)}`).join(", ")}`
        : "Sans filtre",
    ];
  }
  if (estObjet(details.apres)) {
    const avant = estObjet(details.avant) ? details.avant : null;
    const nom = (cle: string) =>
      action !== "modifier_pays"
        ? cle
        : entite === "pays"
          ? "Ouvert"
          : (REGLAGES_MOYEN[cle as keyof typeof REGLAGES_MOYEN] ?? cle);
    return Object.entries(details.apres)
      .filter(([cle, valeur]) => enTexte(avant?.[cle]) !== enTexte(valeur))
      .map(([cle, valeur]) =>
        avant ? `${nom(cle)} : ${enTexte(avant[cle])} → ${enTexte(valeur)}` : `${cle} : ${enTexte(valeur)}`,
      );
  }
  return Object.entries(details).map(([cle, valeur]) => `${cle} : ${enTexte(valeur)}`);
}

/** « MTN Mobile Money (Bénin) » si le journal garde le nom, sinon « cycle 12 ». */
const cible = ({ action, entite, entiteId, details }: ActionAdmin) =>
  action === "modifier_pays" && details?.nom
    ? enTexte(details.nom)
    : [entite?.replaceAll("_", " "), entiteId].filter(Boolean).join(" ");

export function ListeActions({
  actions,
  avecMembre = true,
}: {
  actions: ActionAdmin[];
  avecMembre?: boolean;
}) {
  return (
    <ol className="journal">
      {actions.map((a) => (
        <li key={a.id}>
          <div>
            <strong>{ACTIONS[a.action] ?? a.action}</strong>
            {avecMembre && a.membreCible && (
              <>
                {" pour "}
                <Link to={`/membres/${a.membreCible.id}`}>{a.membreCible.nom}</Link>
              </>
            )}
            {a.entite && (
              <span className="texte-doux">
                {" "}
                ({cible(a)})
              </span>
            )}
            {detailsEnClair(a).map((ligne) => (
              <p key={ligne}>{ligne}</p>
            ))}
          </div>
          <span className="journal-date">
            {formaterDateHeure(a.dateAction)}
            <small>par {a.admin?.nom ?? "inconnu"}</small>
          </span>
        </li>
      ))}
    </ol>
  );
}
