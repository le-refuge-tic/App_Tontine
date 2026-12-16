import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** « principal » (orange) : un seul par écran. */
  variante?: "principal" | "secondaire" | "danger" | "discret";
  icone?: LucideIcon;
  enCours?: boolean;
}

export function Bouton({
  variante = "secondaire",
  icone: Icone,
  enCours = false,
  disabled,
  children,
  type = "button",
  ...reste
}: Props) {
  return (
    <button
      {...reste}
      type={type}
      className={`bouton bouton-${variante}`}
      disabled={disabled || enCours}
      aria-busy={enCours}
    >
      {enCours ? <span className="rond-attente" /> : Icone && <Icone size={18} aria-hidden />}
      {children}
    </button>
  );
}
