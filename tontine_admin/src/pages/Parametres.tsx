import { Pencil } from "lucide-react";
import { useState } from "react";
import { useModifierParametre, useParametres, usePays } from "../api/requetes";
import { Confirmation } from "../composants/Confirmation";
import { Carte, Entete, Erreur, Pastille, Squelette } from "../composants/Elements";
import { symboleCommun } from "../utils/format";
import {
  aideSaisie,
  formaterValeur,
  grouperParametres,
  lireSaisie,
  type ParametreAffiche,
} from "../utils/parametres";

export function Parametres() {
  const parametres = useParametres();
  const { data: pays } = usePays();
  const symbole = symboleCommun(pays);
  const [choisi, setChoisi] = useState<ParametreAffiche | null>(null);

  return (
    <>
      <Entete
        titre="Paramètres"
        texte="Les règles de l'application. Chaque changement est gardé dans le journal."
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
                <li key={p.cle}>
                  <div>
                    <strong>{p.titre}</strong>
                    <p>{p.aide}</p>
                    {p.sansEffet && <Pastille ton="neutre">Non modifiable</Pastille>}
                  </div>
                  <span className="valeur chiffres">
                    {formaterValeur(p.valeur, p.unite, symbole)}
                  </span>
                  {!p.sansEffet && (
                    <button
                      type="button"
                      className="bouton-icone"
                      onClick={() => setChoisi(p)}
                      aria-label={`Modifier : ${p.titre}`}
                      title="Modifier"
                    >
                      <Pencil size={18} aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </Carte>
        ))}
      {choisi && (
        <Modifier p={choisi} symbole={symbole} surFermer={() => setChoisi(null)} />
      )}
    </>
  );
}

function Modifier({
  p,
  symbole,
  surFermer,
}: {
  p: ParametreAffiche;
  symbole: string;
  surFermer: () => void;
}) {
  const action = useModifierParametre(p.cle);
  const pourcentage = p.regle?.nature === "pourcentage";
  const [saisie, setSaisie] = useState(pourcentage ? p.valeur.replace(".", ",") : p.valeur);
  const valeur = lireSaisie(saisie, p.regle);
  const change = valeur !== null && valeur !== p.valeur;

  return (
    <Confirmation
      titre={p.titre}
      texteAction="Enregistrer"
      bloquee={!change}
      enCours={action.isPending}
      erreur={action.error}
      surConfirmer={() => {
        if (change) action.mutate(valeur, { onSuccess: surFermer });
      }}
      surFermer={surFermer}
    >
      <p>{p.aide}</p>
      <label htmlFor="valeur">Nouvelle valeur</label>
      <div className="champ-valeur">
        <input
          id="valeur"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          inputMode={p.regle?.nature === "entier" ? "numeric" : pourcentage ? "decimal" : undefined}
          autoComplete="off"
          autoFocus
          aria-describedby="aide-valeur"
          aria-invalid={valeur === null}
        />
        <span>{p.unite === "montant" ? symbole : p.unite}</span>
      </div>
      <p id="aide-valeur" className="aide">
        {aideSaisie(p.regle)}
      </p>
      {change && (
        <p className="message message-info" role="status">
          {formaterValeur(p.valeur, p.unite, symbole)} →{" "}
          <strong>{formaterValeur(valeur, p.unite, symbole)}</strong>, pour tous les membres.
        </p>
      )}
    </Confirmation>
  );
}
