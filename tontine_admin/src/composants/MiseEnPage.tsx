import { useMutation } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  ChartColumn,
  LayoutDashboard,
  LogOut,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  UsersRound,
} from "lucide-react";
import { useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import type { Membre } from "../api/types";
import { useSession } from "../session/contexte";
import { initiales } from "../utils/format";
import { Marque } from "./Marque";

const ONGLETS = [
  { vers: "/", titre: "Tableau de bord", court: "Accueil", icone: LayoutDashboard },
  { vers: "/membres", titre: "Membres", court: "Membres", icone: Users },
  { vers: "/groupes", titre: "Groupes", court: "Groupes", icone: UsersRound },
  { vers: "/transactions", titre: "Transactions", court: "Argent", icone: ArrowLeftRight },
  { vers: "/verifications", titre: "Vérifications", court: "KYC", icone: ShieldCheck },
  { vers: "/revenus", titre: "Revenus", court: "Revenus", icone: ChartColumn },
  { vers: "/parametres", titre: "Paramètres", court: "Réglages", icone: SlidersHorizontal },
  { vers: "/journal", titre: "Journal", court: "Journal", icone: ScrollText },
];

/** Menu à gauche sur grand écran, barre en bas sur téléphone. */
export function MiseEnPage({ admin }: { admin: Membre }) {
  const { deconnecter } = useSession();
  const sortie = useMutation({ mutationFn: deconnecter });
  const { pathname } = useLocation();

  // Accolades nécessaires : `scrollTo` renvoie une promesse dans les navigateurs
  // récents, que React prendrait pour une fonction de nettoyage.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="coque">
      <a className="evitement" href="#contenu">
        Aller au contenu
      </a>
      <aside className="menu">
        <Marque />
        <nav aria-label="Menu principal">
          {ONGLETS.map(({ vers, titre, court, icone: Icone }) => (
            <NavLink key={vers} to={vers} end={vers === "/"}>
              <Icone size={20} aria-hidden />
              <span className="long">{titre}</span>
              <span className="court">{court}</span>
            </NavLink>
          ))}
        </nav>
        <div className="menu-compte">
          <span className="avatar avatar-fonce" aria-hidden>
            {initiales(admin.nom)}
          </span>
          <span className="menu-nom">{admin.nom}</span>
          <button
            type="button"
            className="bouton-icone"
            onClick={() => sortie.mutate()}
            disabled={sortie.isPending}
            aria-label="Se déconnecter"
            title="Se déconnecter"
          >
            <LogOut size={19} aria-hidden />
          </button>
        </div>
        {sortie.isError && (
          <p className="menu-erreur" role="alert">
            Déconnexion impossible : le serveur ne répond pas. Réessayez.
          </p>
        )}
      </aside>
      <main id="contenu" className="contenu" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
