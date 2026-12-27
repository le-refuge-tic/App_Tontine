import { Check, Pencil } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useModifierParametre, useParametres, usePays } from "../api/requetes";
import { Bouton } from "../composants/Bouton";
import { Carte, Entete, Erreur, Pastille, Squelette } from "../composants/Elements";
import { symboleCommun } from "../utils/format";
import {
  aideSaisie,
  formaterValeur,
  grouperParametres,
  lireSaisie,
  type ParametreAffiche,
} from "../utils/parametres";

/** Valeur telle qu'on la tape : virgule pour les pourcentages. */
const enSaisie = (p: ParametreAffiche) =>
  p.regle?.nature === "pourcentage" ? p.valeur.replace(".", ",") : p.valeur;

export function Parametres() {
  const parametres = useParametres();
  const { data: pays } = usePays();
  const symbole = symboleCommun(pays);
  /** Une seule ligne modifiée à la fois. */
  const [edition, setEdition] = useState<{ cle: string; saisie: string; initiale: string } | null>(null);
  const [enregistree, setEnregistree] = useState<string | null>(null);
  // Rien de tapé : on peut passer à une autre ligne. Sinon, d'abord enregistrer ou annuler.
  const brouillon = edition !== null && edition.saisie !== edition.initiale;

  return (
    <>
      <Entete
        titre="Paramètres"
        texte="Les règles de l'application. Cliquez sur une valeur pour la changer. Chaque changement est gardé dans le journal."
      />
      {parametres.isPending && (
        <Carte>
          <Squelette lignes={8} />
        </Carte>
      )}
      {parametres.isError && (
        <Carte>
          <Erreur erreur={parametres.error} surReessayer={() => void parametres.refetch()} />
        </Carte>
      )}
      {parametres.data &&
        grouperParametres(parametres.data).map((groupe) => (
          <Carte key={groupe.titre} titre={groupe.titre}>
            <ul className="parametres">
              {groupe.parametres.map((p) => (
                <Ligne
                  key={p.cle}
                  p={p}
                  symbole={symbole}
                  saisie={edition?.cle === p.cle ? edition.saisie : null}
                  bloquee={brouillon}
                  enregistree={enregistree === p.cle}
                  surOuvrir={() => {
                    setEnregistree(null);
                    setEdition({ cle: p.cle, saisie: enSaisie(p), initiale: enSaisie(p) });
                  }}
                  surSaisie={(saisie) => setEdition((e) => e && { ...e, saisie })}
                  surFermer={(reussi) => {
                    setEdition(null);
                    if (reussi) setEnregistree(p.cle);
                  }}
                />
              ))}
            </ul>
          </Carte>
        ))}
    </>
  );
}

function Ligne({
  p,
  symbole,
  saisie,
  bloquee,
  enregistree,
  surOuvrir,
  surSaisie,
  surFermer,
}: {
  p: ParametreAffiche;
  symbole: string;
  /** Texte en cours de saisie, ou null si la ligne n'est pas modifiée. */
  saisie: string | null;
  bloquee: boolean;
  enregistree: boolean;
  surOuvrir: () => void;
  surSaisie: (saisie: string) => void;
  surFermer: (reussi: boolean) => void;
}) {
  const bouton = useRef<HTMLButtonElement>(null);
  const ouverte = saisie !== null;
  const etaitOuverte = useRef(false);

  // Champ refermé : le clavier reprend sur la valeur, pas en haut de la page.
  useEffect(() => {
    if (etaitOuverte.current && !ouverte && document.activeElement === document.body) {
      bouton.current?.focus({ preventScroll: true });
    }
    etaitOuverte.current = ouverte;
  }, [ouverte]);

  const valeur = formaterValeur(p.valeur, p.unite, symbole);
  return (
    <li>
      <div>
        <strong>{p.titre}</strong>
        <p>{p.aide}</p>
        {p.sansEffet && <Pastille ton="neutre">Non modifiable</Pastille>}
      </div>
      {ouverte ? (
        <Edition p={p} symbole={symbole} saisie={saisie} surSaisie={surSaisie} surFermer={surFermer} />
      ) : p.sansEffet ? (
        <span className="valeur chiffres">{valeur}</span>
      ) : (
        <span className="valeur-ligne">
          <span role="status" className="valeur-enregistree">
            {enregistree && (
              <>
                <Check size={16} aria-hidden /> Enregistré
              </>
            )}
          </span>
          <button
            ref={bouton}
            type="button"
            className="valeur valeur-modifiable chiffres"
            onClick={surOuvrir}
            disabled={bloquee}
            aria-label={`Modifier : ${p.titre}, ${valeur}`}
            data-infobulle={bloquee ? "Terminez d'abord l'autre modification" : "Modifier"}
          >
            {valeur}
            <Pencil size={16} aria-hidden />
          </button>
        </span>
      )}
    </li>
  );
}

/** Champ à la place de la valeur. Rien n'est envoyé sans « Enregistrer » (ou Entrée). */
function Edition({
  p,
  symbole,
  saisie,
  surSaisie,
  surFermer,
}: {
  p: ParametreAffiche;
  symbole: string;
  saisie: string;
  surSaisie: (saisie: string) => void;
  surFermer: (reussi: boolean) => void;
}) {
  const action = useModifierParametre(p.cle);
  const idAide = useId();
  const valeur = lireSaisie(saisie, p.regle);
  const change = valeur !== null && valeur !== p.valeur;
  const nature = p.regle?.nature;

  return (
    <form
      className="edition"
      onSubmit={(e) => {
        e.preventDefault();
        if (change && !action.isPending) action.mutate(valeur, { onSuccess: () => surFermer(true) });
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !action.isPending) surFermer(false);
      }}
    >
      <div className="champ-valeur">
        <input
          value={saisie}
          onChange={(e) => surSaisie(e.target.value)}
          onFocus={(e) => e.target.select()}
          inputMode={nature === "entier" ? "numeric" : nature === "pourcentage" ? "decimal" : undefined}
          autoComplete="off"
          autoFocus
          readOnly={action.isPending}
          aria-label={`Nouvelle valeur : ${p.titre}`}
          aria-describedby={idAide}
          aria-invalid={valeur === null}
        />
        <span>{p.unite === "montant" ? symbole : p.unite}</span>
      </div>
      <p id={idAide} role="status">
        {change ? (
          <>
            {formaterValeur(p.valeur, p.unite, symbole)} →{" "}
            <strong>{formaterValeur(valeur, p.unite, symbole)}</strong>, pour tous les membres.
          </>
        ) : (
          aideSaisie(p.regle)
        )}
      </p>
      {action.isError && (
        <p className="message message-erreur" role="alert">
          {action.error.message}
        </p>
      )}
      <div className="edition-boutons">
        <Bouton onClick={() => surFermer(false)} disabled={action.isPending}>
          Annuler
        </Bouton>
        <Bouton type="submit" variante="principal" enCours={action.isPending} disabled={!change}>
          Enregistrer
        </Bouton>
      </div>
    </form>
  );
}
