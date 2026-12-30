import { ChevronRight } from "lucide-react";
import { useCallback } from "react";
import { Link } from "react-router-dom";
import { useMembres, usePays, usePrechargerMembre } from "../api/requetes";
import type { StatutMembre } from "../api/types";
import { ChampRecherche } from "../composants/ChampRecherche";
import {
  Carte,
  Entete,
  Erreur,
  Pagination,
  Pastille,
  PastilleMembre,
  Segments,
  Squelette,
  Vide,
} from "../composants/Elements";
import { STATUTS_MEMBRE } from "../constants/libelles";
import { formaterDate, formaterTelephone, initiales, trouverPays } from "../utils/format";
import { nettoyerRecherche } from "../utils/recherche";
import { choixValide, useFiltres } from "../utils/useFiltres";

const OPTIONS: { valeur: StatutMembre | ""; titre: string }[] = [
  { valeur: "", titre: "Tous" },
  { valeur: "actif", titre: "Actifs" },
  { valeur: "suspendu", titre: "Suspendus" },
  { valeur: "cloture", titre: "Clôturés" },
];

export function Membres() {
  const { lire, page, changer } = useFiltres();
  const statut = choixValide(lire("statut"), STATUTS_MEMBRE);
  const recherche = lire("recherche");
  const bloque = lire("bloque") === "oui" ? "oui" : "";
  const { data: pays } = usePays();
  const auSurvol = usePrechargerMembre();
  const membres = useMembres({ page, statut, bloque, recherche: nettoyerRecherche(recherche) });

  const rechercher = useCallback((texte: string) => changer({ recherche: texte }), [changer]);

  return (
    <>
      <Entete titre="Membres" />
      <div className="filtres">
        <ChampRecherche
          nom="Rechercher un membre"
          indication="Nom ou numéro de téléphone"
          valeur={recherche}
          surRecherche={rechercher}
        />
        <Segments
          nom="Statut du compte"
          valeur={statut}
          options={OPTIONS}
          surChoix={(v) => changer({ statut: v })}
        />
        <Segments
          nom="Comptes bloqués"
          valeur={bloque}
          options={[
            { valeur: "", titre: "Bloqués ou non" },
            { valeur: "oui", titre: "Bloqués" },
          ]}
          surChoix={(v) => changer({ bloque: v })}
        />
      </div>
      <Carte>
        {membres.isPending ? (
          <Squelette lignes={8} />
        ) : membres.isError ? (
          <Erreur erreur={membres.error} surReessayer={() => void membres.refetch()} />
        ) : membres.data.elements.length === 0 ? (
          <Vide
            texte={
              recherche || statut || bloque
                ? "Aucun membre ne correspond à cette recherche."
                : "Aucun membre pour l'instant."
            }
          />
        ) : (
          <div className={membres.isPlaceholderData ? "en-attente" : undefined}>
            <table className="tableau tableau-cliquable">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Téléphone</th>
                  <th>Pays</th>
                  <th>Inscrit le</th>
                  <th>Statut</th>
                  <th>
                    <span className="invisible">Ouvrir</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {membres.data.elements.map((m) => {
                  const p = trouverPays(pays, m.codePays);
                  return (
                    <tr key={m.id} {...auSurvol(m.id)}>
                      <td className="cellule-titre">
                        <span className="avec-icone">
                          <span className="avatar" aria-hidden>
                            {initiales(m.nom)}
                          </span>
                          <Link to={`/membres/${m.id}`} className="lien-ligne">
                            {m.nom}
                          </Link>
                          {m.role === "admin" && <Pastille ton="neutre">Admin</Pastille>}
                        </span>
                      </td>
                      <td data-titre="Téléphone" className="chiffres">
                        {formaterTelephone(m.phone, p)}
                      </td>
                      <td data-titre="Pays">{p?.nom ?? m.codePays}</td>
                      <td data-titre="Inscrit le">{formaterDate(m.dateInscription, p?.fuseau)}</td>
                      <td data-titre="Statut">
                        <PastilleMembre statut={m.statut} />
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
              limite={membres.data.limite}
              total={membres.data.total}
              surPage={(p) => changer({ page: p })}
            />
          </div>
        )}
      </Carte>
    </>
  );
}
