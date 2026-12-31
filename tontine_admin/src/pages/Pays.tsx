import { useState } from "react";
import { useModifierMoyen, useModifierPays, usePays } from "../api/requetes";
import type { MoyenPaiement, Pays as TypePays } from "../api/types";
import { Bouton } from "../composants/Bouton";
import { Confirmation } from "../composants/Confirmation";
import { Carte, Entete, Erreur, Pastille, Squelette, Vide } from "../composants/Elements";
import { REGLAGES_MOYEN } from "../constants/libelles";
import { formaterNombre } from "../utils/format";
import { consequencesMoyen, consequencesPays, type ReglageMoyen } from "../utils/pays";

const REGLAGES = Object.keys(REGLAGES_MOYEN) as ReglageMoyen[];

export function Pays() {
  const pays = usePays();
  return (
    <>
      <Entete
        titre="Pays et paiements"
        texte="Où l'application est ouverte, et par quels moyens les membres déposent et retirent. Chaque changement est gardé dans le journal."
      />
      {pays.isPending ? (
        <Carte>
          <Squelette lignes={8} />
        </Carte>
      ) : pays.isError ? (
        <Carte>
          <Erreur erreur={pays.error} surReessayer={() => void pays.refetch()} />
        </Carte>
      ) : (
        // Pays ouverts d'abord ; l'ordre alphabétique du serveur est gardé.
        [...pays.data]
          .sort((a, b) => Number(b.actif) - Number(a.actif))
          .map((p) => <CartePays key={p.code} p={p} />)
      )}
    </>
  );
}

function CartePays({ p }: { p: TypePays }) {
  const [bascule, setBascule] = useState(false);
  const [choix, setChoix] = useState<{ moyen: MoyenPaiement; reglage: ReglageMoyen } | null>(null);
  const moyens = p.moyensPaiement ?? [];
  const n = p.nombreMembres;

  return (
    <Carte
      titre={p.nom}
      className="carte-pays"
      action={
        <span className="pays-etat">
          <Pastille ton={p.actif ? "succes" : "neutre"}>{p.actif ? "Ouvert" : "Fermé"}</Pastille>
          <Bouton onClick={() => setBascule(true)} aria-label={`${p.actif ? "Fermer" : "Ouvrir"} : ${p.nom}`}>
            {p.actif ? "Fermer" : "Ouvrir"}
          </Bouton>
        </span>
      }
    >
      <p className="texte-doux">
        +{p.indicatif} · {p.longueurNumero} chiffres · {p.symboleDevise}
        {n !== undefined && ` · ${formaterNombre(n)} membre${n > 1 ? "s" : ""}`}
      </p>
      {moyens.length === 0 ? (
        <Vide texte="Aucun moyen de paiement." />
      ) : (
        <ul className="moyens">
          {moyens.map((m) => (
            <li key={m.id}>
              <span className="moyen-nom">
                <strong>{m.libelle}</strong>
                <small>
                  <code>{m.code}</code>
                </small>
              </span>
              {REGLAGES.map((reglage) => (
                <button
                  key={reglage}
                  type="button"
                  role="switch"
                  aria-checked={m[reglage]}
                  aria-label={`${m.libelle} : ${REGLAGES_MOYEN[reglage]}`}
                  // Moyen coupé : ses deux autres réglages ne comptent plus.
                  className={`interrupteur ${reglage !== "actif" && !m.actif ? "sans-effet" : ""}`}
                  onClick={() => setChoix({ moyen: m, reglage })}
                >
                  <span aria-hidden />
                  {REGLAGES_MOYEN[reglage]}
                </button>
              ))}
            </li>
          ))}
        </ul>
      )}
      {bascule && <ConfirmerPays p={p} surFermer={() => setBascule(false)} />}
      {choix && <ConfirmerMoyen p={p} {...choix} surFermer={() => setChoix(null)} />}
    </Carte>
  );
}

function Consequences({ lignes }: { lignes: string[] }) {
  return lignes.map((ligne) => (
    <p key={ligne} className="consequence">
      {ligne}
    </p>
  ));
}

function ConfirmerPays({ p, surFermer }: { p: TypePays; surFermer: () => void }) {
  const action = useModifierPays(p.code);
  return (
    <Confirmation
      titre={p.actif ? `Fermer : ${p.nom}` : `Ouvrir : ${p.nom}`}
      texteAction={p.actif ? "Fermer aux inscriptions" : "Ouvrir aux inscriptions"}
      danger={p.actif}
      enCours={action.isPending}
      erreur={action.error}
      surConfirmer={() => action.mutate({ actif: !p.actif }, { onSuccess: surFermer })}
      surFermer={surFermer}
    >
      <Consequences lignes={consequencesPays(p)} />
    </Confirmation>
  );
}

function ConfirmerMoyen({
  p,
  moyen,
  reglage,
  surFermer,
}: {
  p: TypePays;
  moyen: MoyenPaiement;
  reglage: ReglageMoyen;
  surFermer: () => void;
}) {
  const action = useModifierMoyen(moyen.id);
  const allume = moyen[reglage];
  const quoi = reglage === "actif" ? moyen.libelle : `${REGLAGES_MOYEN[reglage].toLowerCase()} par ${moyen.libelle}`;
  return (
    <Confirmation
      titre={`${allume ? "Couper" : "Activer"} : ${quoi}`}
      texteAction={allume ? "Couper" : "Activer"}
      danger={allume}
      enCours={action.isPending}
      erreur={action.error}
      surConfirmer={() => action.mutate({ [reglage]: !allume }, { onSuccess: surFermer })}
      surFermer={surFermer}
    >
      <Consequences lignes={consequencesMoyen(p, moyen, reglage)} />
    </Confirmation>
  );
}
