import { ChevronRight } from "lucide-react";
import { useCallback } from "react";
import { Link } from "react-router-dom";
import { useMembres, usePays, usePrechargerMembre } from "../api/requetes";
import type { StatutMembre } from "../api/types";
import { BoutonExport } from "../composants/BoutonExport";
import { ChampRecherche } from "../composants/ChampRecherche";
import {
  Carte,
  Entete,
  Erreur,
  Pagination,
  Pastille,
  PastilleKyc,
  PastilleMembre,
  Segments,
  Squelette,
  Vide,
} from "../composants/Elements";
import { STATUTS_KYC, STATUTS_MEMBRE, TRIS_MEMBRES } from "../constants/libelles";
import { formaterDate, formaterMontant, formaterTelephone, initiales, trouverPays } from "../utils/format";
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
  const kyc = choixValide(lire("kyc"), STATUTS_KYC);
  const tri = choixValide(lire("tri"), TRIS_MEMBRES);
  const filtres = { statut, bloque, kyc, tri, recherche: nettoyerRecherche(recherche) };
  const { data: pays } = usePays();
  const auSurvol = usePrechargerMembre();
  const membres = useMembres({ page, ...filtres });

  const rechercher = useCallback((texte: string) => changer({ recherche: texte }), [changer]);

  return (
    <>
      <Entete titre="Membres">
        <BoutonExport liste="membres" filtres={filtres} total={membres.data?.total} />
      </Entete>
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
        <label className="filtre">
          Identité (KYC)
          <select value={kyc} onChange={(e) => changer({ kyc: e.target.value })}>
            <option value="">Toutes</option>
            {Object.entries(STATUTS_KYC).map(([valeur, titre]) => (
              <option key={valeur} value={valeur}>
                {titre}
              </option>
            ))}
          </select>
        </label>
        <label className="filtre">
          Trier par
          <select
            value={tri || "date"}
            onChange={(e) => changer({ tri: e.target.value === "date" ? "" : e.target.value })}
          >
            {Object.entries(TRIS_MEMBRES).map(([valeur, titre]) => (
              <option key={valeur} value={valeur}>
                {titre}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Carte>
        {membres.isPending ? (
          <Squelette lignes={8} />
        ) : membres.isError ? (
          <Erreur erreur={membres.error} surReessayer={() => void membres.refetch()} />
        ) : membres.data.elements.length === 0 ? (
          <Vide
            texte={
              recherche || statut || bloque || kyc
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
                  <th className="colonne-telephone">Téléphone</th>
                  <th className="colonne-large">Pays</th>
                  <th className="colonne-large">Inscrit le</th>
                  <th>Statut</th>
                  <th>Identité</th>
                  <th className="droite">Solde</th>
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
                      <td data-titre="Téléphone" className="chiffres colonne-telephone">
                        {formaterTelephone(m.phone, p)}
                      </td>
                      <td data-titre="Pays" className="colonne-large">{p?.nom ?? m.codePays}</td>
                      <td data-titre="Inscrit le" className="colonne-large">
                        {formaterDate(m.dateInscription, p?.fuseau)}
                      </td>
                      <td data-titre="Statut">
                        <PastilleMembre statut={m.statut} />
                      </td>
                      <td data-titre="Identité">
                        {m.kyc && m.role !== "admin" ? <PastilleKyc statut={m.kyc} /> : "–"}
                      </td>
                      <td data-titre="Solde" className="droite montant">
                        {m.solde === undefined || m.role === "admin"
                          ? "–"
                          : formaterMontant(m.solde, p?.symboleDevise ?? "")}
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
