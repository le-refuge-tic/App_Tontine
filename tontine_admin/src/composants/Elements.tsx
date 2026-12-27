import { ChevronLeft, ChevronRight, Inbox, type LucideIcon } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import type { StatutGroupe, StatutKycMembre, StatutMembre, StatutTransaction } from "../api/types";
import { NOM_APP, STATUTS_GROUPE, STATUTS_KYC, STATUTS_MEMBRE, STATUTS_TRANSACTION } from "../constants/libelles";
import { formaterNombre } from "../utils/format";
import { Bouton } from "./Bouton";

export function Entete({
  titre,
  texte,
  children,
}: {
  titre: string;
  texte?: string;
  children?: ReactNode;
}) {
  useEffect(() => {
    document.title = `${titre} · ${NOM_APP}`;
  }, [titre]);
  return (
    <header className="entete">
      <div>
        <h1>{titre}</h1>
        {texte && <p>{texte}</p>}
      </div>
      {children}
    </header>
  );
}

export function Carte({
  titre,
  action,
  children,
  className = "",
}: {
  titre?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`carte ${className}`}>
      {titre && (
        <div className="carte-tete">
          <h2>{titre}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

type Ton = "succes" | "attente" | "danger" | "neutre";

export function Pastille({ ton, children }: { ton: Ton; children: ReactNode }) {
  return <span className={`pastille pastille-${ton}`}>{children}</span>;
}

const TONS_MEMBRE: Record<StatutMembre, Ton> = {
  actif: "succes",
  suspendu: "attente",
  cloture: "neutre",
};
const TONS_TRANSACTION: Record<StatutTransaction, Ton> = {
  reussi: "succes",
  en_attente: "attente",
  echoue: "danger",
  annule: "neutre",
};

export const PastilleMembre = ({ statut }: { statut: StatutMembre }) => (
  <Pastille ton={TONS_MEMBRE[statut]}>{STATUTS_MEMBRE[statut]}</Pastille>
);
export const PastilleTransaction = ({ statut }: { statut: StatutTransaction }) => (
  <Pastille ton={TONS_TRANSACTION[statut]}>{STATUTS_TRANSACTION[statut]}</Pastille>
);

const TONS_KYC: Record<StatutKycMembre, Ton> = {
  a_faire: "neutre",
  en_attente: "attente",
  verifie: "succes",
  refuse: "danger",
};
export const PastilleKyc = ({ statut }: { statut: StatutKycMembre }) => (
  <Pastille ton={TONS_KYC[statut]}>{STATUTS_KYC[statut]}</Pastille>
);

const TONS_GROUPE: Record<StatutGroupe, Ton> = {
  en_formation: "attente",
  lance: "succes",
  termine: "neutre",
  annule: "neutre",
};
export const PastilleGroupe = ({ statut }: { statut: StatutGroupe }) => (
  <Pastille ton={TONS_GROUPE[statut]}>{STATUTS_GROUPE[statut]}</Pastille>
);

/** Lignes grises pendant le chargement. */
export function Squelette({ lignes = 5 }: { lignes?: number }) {
  return (
    <div className="squelette" role="status" aria-label="Chargement">
      {Array.from({ length: lignes }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}

export function Erreur({ erreur, surReessayer }: { erreur: Error; surReessayer: () => void }) {
  return (
    <div className="etat" role="alert">
      <p>{erreur.message}</p>
      <Bouton onClick={surReessayer}>Réessayer</Bouton>
    </div>
  );
}

export function Vide({ texte, icone: Icone = Inbox }: { texte: string; icone?: LucideIcon }) {
  return (
    <div className="etat">
      <Icone size={26} aria-hidden />
      <p>{texte}</p>
    </div>
  );
}

/** Choix exclusif en boutons côte à côte. */
export function Segments<T extends string>({
  nom,
  valeur,
  options,
  surChoix,
}: {
  nom: string;
  valeur: T;
  options: { valeur: T; titre: string }[];
  surChoix: (valeur: T) => void;
}) {
  return (
    <div className="segments" role="group" aria-label={nom}>
      {options.map((o) => (
        <button
          key={o.valeur}
          type="button"
          aria-pressed={o.valeur === valeur}
          onClick={() => surChoix(o.valeur)}
        >
          {o.titre}
        </button>
      ))}
    </div>
  );
}

export function Pagination({
  page,
  limite,
  total,
  surPage,
}: {
  page: number;
  limite: number;
  total: number;
  surPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / limite));
  if (total === 0) return null;
  return (
    <nav className="pagination" aria-label="Pages">
      <span>
        {formaterNombre(Math.min((page - 1) * limite + 1, total))} à{" "}
        {formaterNombre(Math.min(page * limite, total))} sur {formaterNombre(total)}
      </span>
      {pages > 1 && (
        <span className="pagination-boutons">
          <Bouton
            icone={ChevronLeft}
            aria-label="Page précédente"
            disabled={page <= 1}
            onClick={() => surPage(page - 1)}
          />
          <span>
            Page {page} / {pages}
          </span>
          <Bouton
            icone={ChevronRight}
            aria-label="Page suivante"
            disabled={page >= pages}
            onClick={() => surPage(page + 1)}
          />
        </span>
      )}
    </nav>
  );
}

/** Paires « libellé : valeur ». */
export function Definitions({ lignes }: { lignes: [string, ReactNode][] }) {
  return (
    <dl className="definitions">
      {lignes.map(([titre, valeur]) => (
        <div key={titre}>
          <dt>{titre}</dt>
          <dd>{valeur}</dd>
        </div>
      ))}
    </dl>
  );
}
