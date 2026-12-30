import { useMutation } from "@tanstack/react-query";
import { LogOut, Search } from "lucide-react";
import { Suspense, useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useATraiter } from "../api/requetes";
import type { Membre } from "../api/types";
import { ONGLETS } from "../constants/navigation";
import { prechargerPages } from "../pages/pages";
import { useSession } from "../session/contexte";
import { initiales } from "../utils/format";
import { adresseListe } from "../utils/positions";
import { fenetreOuverte, RACCOURCI_RECHERCHE } from "../utils/raccourcis";
import { usePositionListe } from "../utils/usePositionListe";
import { Carte, Squelette } from "./Elements";
import { ErreurPage } from "./ErreurPage";
import { Marque } from "./Marque";
import { RechercheRapide } from "./RechercheRapide";

const DELAI_PRECHARGEMENT_MS = 1500;

/** Menu à gauche sur grand écran, barre en bas sur téléphone. */
export function MiseEnPage({ admin }: { admin: Membre }) {
  const { deconnecter } = useSession();
  const naviguer = useNavigate();
  // L'adresse peut contenir un nom ou un numéro cherché : effacée en sortant.
  const sortie = useMutation({
    mutationFn: deconnecter,
    onSuccess: () => naviguer("/", { replace: true }),
  });
  const { pathname } = useLocation();

  const [recherche, setRecherche] = useState(false);
  const fermerRecherche = useCallback(() => setRecherche(false), []);
  usePositionListe();
  const kycAVerifier = useATraiter().data?.kyc ?? 0;

  // La page ouverte d'abord, les autres ensuite.
  useEffect(() => {
    const minuteur = setTimeout(prechargerPages, DELAI_PRECHARGEMENT_MS);
    return () => clearTimeout(minuteur);
  }, []);

  useEffect(() => {
    const auClavier = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== "k") return;
      e.preventDefault();
      setRecherche((ouverte) => !ouverte && !fenetreOuverte());
    };
    window.addEventListener("keydown", auClavier);
    return () => window.removeEventListener("keydown", auClavier);
  }, []);

  return (
    <div className="coque">
      <a className="evitement" href="#contenu">
        Aller au contenu
      </a>
      <aside className="menu">
        <Marque />
        <button
          type="button"
          className="menu-recherche"
          onClick={() => setRecherche(true)}
          aria-label="Rechercher"
          aria-keyshortcuts="Control+K Meta+K"
          data-infobulle={`Rechercher : ${RACCOURCI_RECHERCHE}`}
        >
          <Search size={19} aria-hidden />
          <span>Rechercher</span>
          <kbd>{RACCOURCI_RECHERCHE}</kbd>
        </button>
        <nav aria-label="Menu principal">
          {ONGLETS.map(({ vers, titre, court, icone: Icone }) => (
            // Page déjà ouverte : un clic la remet à zéro (sans filtre, en haut).
            <NavLink
              key={vers}
              to={pathname === vers ? vers : adresseListe(vers)}
              end={vers === "/"}
              onClick={() => {
                if (pathname === vers) window.scrollTo(0, 0);
              }}
            >
              <Icone size={20} aria-hidden />
              <span className="long">{titre}</span>
              <span className="court">{court}</span>
              {vers === "/verifications" && kycAVerifier > 0 && (
                <span className="compteur">
                  {kycAVerifier > 99 ? "99+" : kycAVerifier}
                  <span className="invisible"> à vérifier</span>
                </span>
              )}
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
            data-infobulle="Se déconnecter"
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
        <ErreurPage key={pathname}>
          <Suspense
            fallback={
              <Carte>
                <Squelette lignes={8} />
              </Carte>
            }
          >
            <Outlet />
          </Suspense>
        </ErreurPage>
      </main>
      {recherche && <RechercheRapide surFermer={fermerRecherche} />}
    </div>
  );
}
