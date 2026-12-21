import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useDossiersKyc, usePays } from "../api/requetes";
import type { StatutKyc } from "../api/types";
import {
  Carte,
  Entete,
  Erreur,
  Pagination,
  Segments,
  Squelette,
  Vide,
} from "../composants/Elements";
import { STATUTS_KYC, TYPES_PIECE } from "../constants/libelles";
import { formaterDateHeure, formaterTelephone, initiales, trouverPays } from "../utils/format";
import { choixValide, useFiltres } from "../utils/useFiltres";

const OPTIONS: { valeur: StatutKyc; titre: string }[] = [
  { valeur: "en_attente", titre: "À vérifier" },
  { valeur: "verifie", titre: "Vérifiés" },
  { valeur: "refuse", titre: "Refusés" },
];

const VIDE: Record<StatutKyc, string> = {
  en_attente: "Aucun dossier à vérifier pour l'instant.",
  verifie: "Aucune identité vérifiée pour l'instant.",
  refuse: "Aucun dossier refusé.",
};

/** File des dossiers KYC : les plus anciens d'abord quand ils attendent. */
export function Verifications() {
  const { lire, page, changer } = useFiltres();
  const statut: StatutKyc =
    choixValide(lire("statut"), { en_attente: 1, verifie: 1, refuse: 1 }) || "en_attente";
  const dossiers = useDossiersKyc({ page, statut });
  const { data: pays } = usePays();
  const enAttente = statut === "en_attente";

  return (
    <>
      <Entete
        titre="Vérifications d'identité"
        texte="Dossiers KYC envoyés par les membres. Tant que leur identité n'est pas vérifiée, leurs retraits sont plafonnés."
      />
      <div className="filtres">
        <Segments
          nom="Statut du dossier"
          valeur={statut}
          options={OPTIONS}
          surChoix={(v) => changer({ statut: v })}
        />
      </div>
      <Carte>
        {dossiers.isPending ? (
          <Squelette lignes={6} />
        ) : dossiers.isError ? (
          <Erreur erreur={dossiers.error} surReessayer={() => void dossiers.refetch()} />
        ) : dossiers.data.elements.length === 0 ? (
          <Vide texte={VIDE[statut]} />
        ) : (
          <div className={dossiers.isPlaceholderData ? "en-attente" : undefined}>
            <table className="tableau tableau-cliquable">
              <thead>
                <tr>
                  <th>Membre</th>
                  <th>Nom sur la pièce</th>
                  <th>Pièce</th>
                  <th>Envoyé le</th>
                  {!enAttente && <th>{STATUTS_KYC[statut]} le</th>}
                  <th>
                    <span className="invisible">Ouvrir</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {dossiers.data.elements.map((d) => {
                  const p = trouverPays(pays, d.membre.codePays);
                  return (
                    <tr key={d.id}>
                      <td className="cellule-titre">
                        <span className="avec-icone">
                          <span className="avatar" aria-hidden>
                            {initiales(d.membre.nom)}
                          </span>
                          <span>
                            <Link to={`/verifications/${d.id}`} className="lien-ligne">
                              {d.membre.nom}
                            </Link>
                            <span className="texte-doux chiffres bloc">
                              {formaterTelephone(d.membre.phone, p)}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td data-titre="Nom sur la pièce">{d.nomComplet}</td>
                      <td data-titre="Pièce">{TYPES_PIECE[d.typePiece]}</td>
                      <td data-titre="Envoyé le">{formaterDateHeure(d.soumisLe, p?.fuseau)}</td>
                      {!enAttente && (
                        <td data-titre={`${STATUTS_KYC[statut]} le`}>
                          {d.decideLe ? formaterDateHeure(d.decideLe, p?.fuseau) : "—"}
                        </td>
                      )}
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
              limite={dossiers.data.limite}
              total={dossiers.data.total}
              surPage={(p) => changer({ page: p })}
            />
          </div>
        )}
      </Carte>
    </>
  );
}
