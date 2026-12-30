import { useState, type PointerEvent } from "react";
import type { Activite } from "../api/types";
import { formaterCourt, hautAxe } from "../utils/echelle";
import { formaterDate } from "../utils/format";
import { useLargeur } from "../utils/useLargeur";

const HAUTEUR = 190;
const MARGE = { haut: 10, droite: 4, bas: 24, gauche: 46 };
const BAS = HAUTEUR - MARGE.bas;
const SERIES = ["depots", "retraits"] as const;

/** Barre posée sur l'axe, arrondie en haut seulement. */
function barre(x: number, y: number, largeur: number): string {
  const r = Math.min(4, largeur / 2, BAS - y);
  return `M${x},${BAS}V${y + r}Q${x},${y} ${x + r},${y}H${x + largeur - r}Q${x + largeur},${y} ${x + largeur},${y + r}V${BAS}Z`;
}

/** Dépôts et retraits réussis, jour par jour. La légende est au-dessus (`Activite`, tableau de bord). */
export function GraphiqueActivite({
  jours,
  montant,
}: {
  jours: Activite["jours"];
  montant: (v: number) => string;
}) {
  const { cadre, largeur } = useLargeur();
  const [survol, setSurvol] = useState<number | null>(null);

  const haut = hautAxe(Math.max(...jours.flatMap((j) => [j.depots, j.retraits])));
  const pas = Math.max(0, largeur - MARGE.gauche - MARGE.droite) / jours.length;
  const epaisseur = Math.max(1, Math.min(12, (pas * 0.7 - 2) / 2));
  const milieu = (i: number) => MARGE.gauche + (i + 0.5) * pas;
  const y = (v: number) => BAS - (haut > 0 ? v / haut : 0) * (BAS - MARGE.haut);

  const suivre = (e: PointerEvent<SVGSVGElement>) => {
    const position = e.clientX - e.currentTarget.getBoundingClientRect().left - MARGE.gauche;
    setSurvol(Math.min(jours.length - 1, Math.max(0, Math.floor(position / pas))));
  };
  const actif = survol === null ? undefined : jours[survol];

  return (
    <div className="graphique graphique-activite" ref={cadre}>
      {largeur > 0 && (
        <svg
          width={largeur}
          height={HAUTEUR}
          role="img"
          aria-label="Dépôts et retraits par jour. Les chiffres sont dans le tableau en dessous."
          onPointerMove={suivre}
          onPointerDown={suivre}
          onPointerLeave={() => setSurvol(null)}
        >
          {survol !== null && (
            <rect
              className="colonne-survol"
              x={milieu(survol) - pas / 2}
              y={MARGE.haut}
              width={pas}
              height={BAS - MARGE.haut}
            />
          )}
          {(haut > 0 ? [0, haut / 2, haut] : [0]).map((v) => (
            <g key={v}>
              <line className="grille" x1={MARGE.gauche} x2={largeur - MARGE.droite} y1={y(v)} y2={y(v)} />
              <text x={MARGE.gauche - 8} y={y(v) + 4} textAnchor="end">
                {formaterCourt(v)}
              </text>
            </g>
          ))}
          {jours.map((j, i) =>
            SERIES.map(
              (serie, rang) =>
                j[serie] > 0 && (
                  <path
                    key={`${j.jour}-${serie}`}
                    className={`barre-${serie}`}
                    d={barre(
                      milieu(i) + (rang === 0 ? -epaisseur - 1 : 1),
                      // Un petit montant reste visible.
                      Math.min(y(j[serie]), BAS - 2),
                      epaisseur,
                    )}
                  />
                ),
            ),
          )}
          <text x={MARGE.gauche} y={HAUTEUR - 5}>
            {formaterDate(jours[0]!.jour)}
          </text>
          <text x={largeur - MARGE.droite} y={HAUTEUR - 5} textAnchor="end">
            {formaterDate(jours.at(-1)!.jour)}
          </text>
        </svg>
      )}
      {survol !== null && actif && (
        <div
          className="infobulle"
          style={{ left: Math.min(Math.max(milieu(survol), 95), largeur - 95) }}
        >
          <strong>{formaterDate(actif.jour)}</strong>
          <span>Dépôts : {montant(actif.depots)}</span>
          <span>Retraits : {montant(actif.retraits)}</span>
        </div>
      )}
    </div>
  );
}
