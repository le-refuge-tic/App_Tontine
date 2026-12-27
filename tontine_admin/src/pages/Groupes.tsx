import { ChevronRight } from "lucide-react";
import { useCallback } from "react";
import { Link } from "react-router-dom";
import { useGroupes, usePays, usePrechargerGroupe } from "../api/requetes";
import type { StatutGroupe } from "../api/types";
import { ChampRecherche } from "../composants/ChampRecherche";
import {
  Carte,
  Entete,
  Erreur,
  Pagination,
  PastilleGroupe,
  Segments,
  Squelette,
  Vide,
} from "../composants/Elements";
import { STATUTS_GROUPE } from "../constants/libelles";
import { formaterDate, formaterMontant, trouverPays } from "../utils/format";
import { choixValide, useFiltres } from "../utils/useFiltres";

const OPTIONS: { valeur: StatutGroupe | ""; titre: string }[] = [
  { valeur: "", titre: "Tous" },
  { valeur: "en_formation", titre: "En formation" },
  { valeur: "lance", titre: "Lancés" },
  { valeur: "termine", titre: "Terminés" },
  { valeur: "annule", titre: "Annulés" },
];

export function Groupes() {
  const { lire, page, changer } = useFiltres();
  const statut = choixValide(lire("statut"), STATUTS_GROUPE);
  const recherche = lire("recherche");
  const retards = lire("retards") === "oui" ? "oui" : "";
  const { data: pays } = usePays();
  const auSurvol = usePrechargerGroupe();
  const groupes = useGroupes({ page, statut, retards, recherche: recherche.trim() });
  const rechercher = useCallback((texte: string) => changer({ recherche: texte }), [changer]);

  return (
    <>
      <Entete
        titre="Groupes"
        texte="Tontines de groupe des membres. Consultation seulement : pour suspendre un membre, ouvrez sa fiche."
      />
      <div className="filtres">
        <ChampRecherche
          nom="Rechercher un groupe"
          indication="Nom du groupe"
          valeur={recherche}
          surRecherche={rechercher}
        />
        <Segments
          nom="Statut du groupe"
          valeur={statut}
          options={OPTIONS}
          surChoix={(v) => changer({ statut: v })}
        />
        <Segments
          nom="Retards"
          valeur={retards}
          options={[
            { valeur: "", titre: "Avec ou sans retard" },
            { valeur: "oui", titre: "En retard" },
          ]}
          surChoix={(v) => changer({ retards: v })}
        />
      </div>
      <Carte>
        {groupes.isPending ? (
          <Squelette lignes={8} />
        ) : groupes.isError ? (
          <Erreur erreur={groupes.error} surReessayer={() => void groupes.refetch()} />
        ) : groupes.data.elements.length === 0 ? (
          <Vide
            texte={
              recherche || statut || retards
                ? "Aucun groupe ne correspond à cette recherche."
                : "Aucun groupe pour l'instant."
            }
          />
        ) : (
          <div className={groupes.isPlaceholderData ? "en-attente" : undefined}>
            <table className="tableau tableau-cliquable">
              <thead>
                <tr>
                  <th>Groupe</th>
                  <th>Mains</th>
                  <th className="droite">Par main et par tour</th>
                  <th>Tours</th>
                  <th className="droite">Retards</th>
                  <th>Statut</th>
                  <th>
                    <span className="invisible">Ouvrir</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {groupes.data.elements.map((g) => {
                  const montant = (v: number) =>
                    formaterMontant(v, trouverPays(pays, g.codePays)?.symboleDevise ?? "");
                  return (
                    <tr key={g.id} {...auSurvol(g.id)}>
                      <td className="cellule-titre">
                        <span>
                          <Link to={`/groupes/${g.id}`} className="lien-ligne">
                            {g.nom}
                          </Link>
                          <small>Chef : {g.createur.nom}</small>
                        </span>
                      </td>
                      <td data-titre="Mains" className="chiffres">
                        {g.mainsPrises} / {g.nombreMains}
                      </td>
                      <td data-titre="Par main et par tour" className="droite montant">
                        {montant(g.cotisation)}
                      </td>
                      <td data-titre="Tours">
                        <span>
                          {g.toursClotures} / {g.nombreMains}
                          {g.prochainTour && <small>Prochain : {formaterDate(g.prochainTour)}</small>}
                        </span>
                      </td>
                      <td data-titre="Retards" className="droite">
                        {g.retards > 0 ? (
                          <span className="retard">
                            {montant(g.retards)}
                            <small>
                              {g.membresEnRetard} membre{g.membresEnRetard > 1 ? "s" : ""}
                            </small>
                          </span>
                        ) : (
                          "–"
                        )}
                      </td>
                      <td data-titre="Statut">
                        <PastilleGroupe statut={g.statut} />
                      </td>
                      <td className="droite fleche">
                        <ChevronRight size={18} aria-hidden />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination
              page={page}
              limite={groupes.data.limite}
              total={groupes.data.total}
              surPage={(p) => changer({ page: p })}
            />
          </div>
        )}
      </Carte>
    </>
  );
}
