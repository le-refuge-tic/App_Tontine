import { useEffect, useRef, useState, type PointerEvent } from "react";
import { formaterDate } from "../utils/format";

const HAUTEUR = 150;
const MARGE = { haut: 12, droite: 10, bas: 22, gauche: 30 };

/** Évolution du score (0 à 100). Une seule courbe : le titre de la carte la nomme. */
export function GraphiqueScore({ points }: { points: { date: string; score: number }[] }) {
  const cadre = useRef<HTMLDivElement>(null);
  const [largeur, setLargeur] = useState(0);
  const [survol, setSurvol] = useState<number | null>(null);

  useEffect(() => {
    const element = cadre.current;
    if (!element) return;
    const observateur = new ResizeObserver(([e]) => setLargeur(e?.contentRect.width ?? 0));
    observateur.observe(element);
    return () => observateur.disconnect();
  }, []);

  const temps = points.map((p) => Date.parse(p.date));
  const debut = temps[0] ?? 0;
  const duree = (temps.at(-1) ?? 0) - debut || 1;
  const utile = Math.max(0, largeur - MARGE.gauche - MARGE.droite);
  const x = (i: number) => MARGE.gauche + (((temps[i] ?? 0) - debut) / duree) * utile;
  const y = (score: number) =>
    MARGE.haut + (1 - score / 100) * (HAUTEUR - MARGE.haut - MARGE.bas);

  const suivre = (e: PointerEvent<SVGSVGElement>) => {
    const position = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let proche = 0;
    points.forEach((_, i) => {
      if (Math.abs(x(i) - position) < Math.abs(x(proche) - position)) proche = i;
    });
    setSurvol(proche);
  };

  const dernier = points.length - 1;
  const actif = survol !== null ? points[survol] : undefined;

  return (
    <div className="graphique" ref={cadre}>
      {largeur > 0 && (
        <svg
          width={largeur}
          height={HAUTEUR}
          role="img"
          aria-label={`Score du ${formaterDate(points[0]!.date)} au ${formaterDate(points[dernier]!.date)}, de ${points[0]!.score} à ${points[dernier]!.score} sur 100.`}
          onPointerMove={suivre}
          onPointerDown={suivre}
          onPointerLeave={() => setSurvol(null)}
        >
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line className="grille" x1={MARGE.gauche} x2={largeur - MARGE.droite} y1={y(v)} y2={y(v)} />
              <text x={MARGE.gauche - 8} y={y(v) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          <text x={MARGE.gauche} y={HAUTEUR - 4}>
            {formaterDate(points[0]!.date)}
          </text>
          <text x={largeur - MARGE.droite} y={HAUTEUR - 4} textAnchor="end">
            {formaterDate(points[dernier]!.date)}
          </text>
          <polyline
            className="courbe"
            points={points.map((p, i) => `${x(i)},${y(p.score)}`).join(" ")}
          />
          {survol !== null && actif && (
            <line className="repere" x1={x(survol)} x2={x(survol)} y1={MARGE.haut} y2={y(0)} />
          )}
          <circle
            className="point"
            r={4.5}
            cx={x(survol ?? dernier)}
            cy={y(points[survol ?? dernier]!.score)}
          />
        </svg>
      )}
      {survol !== null && actif && (
        <div
          className="infobulle"
          style={{ left: Math.min(Math.max(x(survol), 60), largeur - 60) }}
        >
          <strong>{actif.score} / 100</strong>
          <span>{formaterDate(actif.date)}</span>
        </div>
      )}
    </div>
  );
}
