import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useATraiter } from "../api/requetes";
import type { ATraiter as Compteurs } from "../api/types";
import { formaterNombre } from "../utils/format";
import { Carte, Erreur, Squelette } from "./Elements";

const taches = (c: Compteurs, montant: (v: number) => string) => [
  {
    vers: "/verifications",
    titre: "Identités à vérifier",
    nombre: c.kyc,
    detail: "Leurs retraits sont plafonnés d'ici là",
  },
  {
    vers: "/transactions?type=retrait&statut=en_attente",
    titre: "Retraits bloqués",
    nombre: c.retraitsLents.nombre,
    detail: `En attente depuis plus d'1 h, ${montant(c.retraitsLents.montant)}`,
  },
  {
    vers: "/membres?bloque=oui",
    titre: "Comptes bloqués",
    nombre: c.comptesBloques,
    detail: "Trop d'essais ratés",
  },
  {
    vers: "/groupes?retards=oui",
    titre: "Groupes en retard",
    nombre: c.groupesEnRetard.nombre,
    detail: `${montant(c.groupesEnRetard.montant)} à payer`,
  },
];

/** Ce qui attend un administrateur, avec un lien vers la liste déjà filtrée. */
export function ATraiter({ montant }: { montant: (v: number) => string }) {
  const compteurs = useATraiter();
  return (
    <Carte titre="À traiter">
      {compteurs.isPending ? (
        <Squelette lignes={2} />
      ) : compteurs.isError ? (
        <Erreur erreur={compteurs.error} surReessayer={() => void compteurs.refetch()} />
      ) : (
        <ul className="taches">
          {taches(compteurs.data, montant).map((t) => (
            <li key={t.vers}>
              <Link to={t.vers} className={t.nombre > 0 ? "tache tache-active" : "tache"}>
                <strong>{formaterNombre(t.nombre)}</strong>
                <span>
                  {t.titre}
                  <small>{t.nombre > 0 ? t.detail : "Rien à faire"}</small>
                </span>
                <ChevronRight size={17} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Carte>
  );
}
