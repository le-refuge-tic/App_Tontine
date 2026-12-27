import { ArrowRight, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { usePays, useRechercheRapide } from "../api/requetes";
import { STATUTS_GROUPE, STATUTS_MEMBRE } from "../constants/libelles";
import { ONGLETS } from "../constants/navigation";
import { formaterTelephone, trouverPays } from "../utils/format";
import { adresseListe } from "../utils/positions";
import { trouverPages } from "../utils/recherche";
import { Fenetre } from "./Fenetre";

const DELAI_RECHERCHE_MS = 150;
const LONGUEUR_MIN = 2;

interface Resultat {
  vers: string;
  titre: string;
  detail?: string;
  genre: string;
  icone: LucideIcon;
}

/** Ctrl K : aller à une page, à un membre ou à un groupe, tout au clavier. */
export function RechercheRapide({ surFermer }: { surFermer: () => void }) {
  const naviguer = useNavigate();
  const id = useId();
  const [texte, setTexte] = useState("");
  const [cherche, setCherche] = useState("");
  const [choix, setChoix] = useState(0);
  /** Entrée tapée avant l'arrivée des résultats : le premier s'ouvrira dès qu'il est là. */
  const [ouvrirDesQuePret, setOuvrirDesQuePret] = useState(false);
  const { data: pays } = usePays();

  const net = texte.trim();
  const assezLong = net.length >= LONGUEUR_MIN;
  useEffect(() => {
    const minuteur = setTimeout(() => setCherche(net), DELAI_RECHERCHE_MS);
    return () => clearTimeout(minuteur);
  }, [net]);

  const { membres, groupes } = useRechercheRapide(cherche, assezLong && cherche.length >= LONGUEUR_MIN);
  // Des résultats d'une frappe précédente ne doivent jamais s'ouvrir avec Entrée.
  const pret = !assezLong || (cherche === net && !membres.isFetching && !groupes.isFetching);
  const erreur = assezLong && pret ? (membres.error ?? groupes.error) : null;

  const pages: Resultat[] = trouverPages(ONGLETS, net).map((o) => ({
    vers: adresseListe(o.vers),
    titre: o.titre,
    genre: "Page",
    icone: o.icone,
  }));
  const trouves: Resultat[] = assezLong
    ? [
        ...(membres.data?.elements ?? []).map((m) => ({
          vers: `/membres/${m.id}`,
          titre: m.nom,
          detail: [
            formaterTelephone(m.phone, trouverPays(pays, m.codePays)),
            ...(m.statut === "actif" ? [] : [STATUTS_MEMBRE[m.statut]]),
          ].join(" · "),
          genre: "Membre",
          icone: UserRound,
        })),
        ...(membres.data && membres.data.total > membres.data.elements.length
          ? [
              {
                vers: `/membres?${new URLSearchParams({ recherche: cherche })}`,
                titre: `Voir les ${membres.data.total} membres trouvés`,
                genre: "Liste",
                icone: ArrowRight,
              },
            ]
          : []),
        ...(groupes.data?.elements ?? []).map((g) => ({
          vers: `/groupes/${g.id}`,
          titre: g.nom,
          detail: `${STATUTS_GROUPE[g.statut]} · chef : ${g.createur.nom}`,
          genre: "Groupe",
          icone: UsersRound,
        })),
      ]
    : [];
  const resultats = [...pages, ...trouves];
  const actif = Math.min(choix, resultats.length - 1);
  const idResultat = (i: number) => `${id}-${i}`;

  const ouvrir = (r: Resultat | undefined) => {
    if (!r) return;
    surFermer();
    void naviguer(r.vers);
  };

  useEffect(() => {
    if (!ouvrirDesQuePret || !pret) return;
    const premier = resultats[0];
    if (premier) {
      surFermer();
      void naviguer(premier.vers);
    }
  });

  useEffect(() => {
    document.getElementById(`${id}-${actif}`)?.scrollIntoView({ block: "nearest" });
  }, [id, actif]);

  const auClavier = (e: KeyboardEvent) => {
    // Entrée ou flèches pendant la composition d'un accent : laissées au clavier.
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOuvrirDesQuePret(false);
      if (resultats.length === 0) return;
      const pas = e.key === "ArrowDown" ? 1 : -1;
      setChoix((actif + pas + resultats.length) % resultats.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      // Les pages viennent de l'écran lui-même : toujours à jour.
      if (pret || (actif >= 0 && actif < pages.length)) ouvrir(resultats[actif]);
      else setOuvrirDesQuePret(true);
    }
  };

  return (
    <Fenetre titre="Rechercher" surFermer={surFermer}>
      <div className="palette">
        <input
          type="text"
          role="combobox"
          aria-label="Page, membre ou groupe"
          aria-expanded={resultats.length > 0}
          aria-controls={`${id}-liste`}
          aria-activedescendant={actif >= 0 ? idResultat(actif) : undefined}
          aria-autocomplete="list"
          placeholder="Nom, numéro, groupe ou page"
          autoComplete="off"
          spellCheck={false}
          maxLength={100}
          data-premier-focus
          value={texte}
          onChange={(e) => {
            setTexte(e.target.value);
            setChoix(0);
            setOuvrirDesQuePret(false);
          }}
          onKeyDown={auClavier}
        />
        <ul
          id={`${id}-liste`}
          role="listbox"
          aria-label="Résultats"
          aria-busy={!pret}
        >
          {resultats.map((r, i) => (
            <li
              key={`${r.genre}-${r.vers}`}
              id={idResultat(i)}
              role="option"
              aria-selected={i === actif}
              className={!pret && i >= pages.length ? "en-attente" : undefined}
              onPointerMove={() => {
                if (i !== actif) setChoix(i);
              }}
              onClick={() => ouvrir(r)}
            >
              <r.icone size={18} aria-hidden />
              <span className="palette-texte">
                <strong>{r.titre}</strong>
                {r.detail && <small>{r.detail}</small>}
              </span>
              <span className="palette-genre">{r.genre}</span>
            </li>
          ))}
        </ul>
        <p className="palette-etat" role="status">
          {erreur
            ? erreur.message
            : !pret
              ? "Recherche…"
              : resultats.length === 0
                ? "Aucun résultat."
                : null}
        </p>
        <p className="palette-aide" aria-hidden>
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> choisir
          </span>
          <span>
            <kbd>Entrée</kbd> ouvrir
          </span>
          <span>
            <kbd>Échap</kbd> fermer
          </span>
        </p>
      </div>
    </Fenetre>
  );
}
