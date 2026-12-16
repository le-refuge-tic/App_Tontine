/** Période « du … au … », bornes incluses. */
export function FiltreDates({
  du,
  au,
  surChoix,
}: {
  du: string;
  au: string;
  surChoix: (valeurs: { du?: string; au?: string }) => void;
}) {
  return (
    <div className="filtre-dates">
      <label className="filtre">
        Du
        <input
          type="date"
          value={du}
          max={au || undefined}
          onChange={(e) => surChoix({ du: e.target.value })}
        />
      </label>
      <label className="filtre">
        Au
        <input
          type="date"
          value={au}
          min={du || undefined}
          onChange={(e) => surChoix({ au: e.target.value })}
        />
      </label>
    </div>
  );
}
