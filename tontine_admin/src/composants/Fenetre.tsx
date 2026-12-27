import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

/** Fenêtre au-dessus de la page. `<dialog>` gère le focus et la touche Échap. */
export function Fenetre({
  titre,
  surFermer,
  children,
  verrouillee = false,
}: {
  titre: string;
  surFermer: () => void;
  children: ReactNode;
  /** Action en cours, ou information à ne pas perdre : pas de fermeture par Échap ni à côté. */
  verrouillee?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitre = useId();

  useEffect(() => {
    const fenetre = ref.current;
    if (fenetre && !fenetre.open) fenetre.showModal();
    // `showModal` met le curseur sur la croix, même avec `autoFocus` sur un champ.
    fenetre?.querySelector<HTMLElement>("[data-premier-focus]")?.focus();
    return () => fenetre?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="fenetre"
      aria-labelledby={idTitre}
      onCancel={(e) => {
        e.preventDefault();
        if (!verrouillee) surFermer();
      }}
      onMouseDown={(e) => {
        if (e.target === ref.current && !verrouillee) surFermer();
      }}
    >
      <div className="fenetre-corps">
        <div className="fenetre-tete">
          <h2 id={idTitre}>{titre}</h2>
          {!verrouillee && (
            <button type="button" className="bouton-icone" onClick={surFermer} aria-label="Fermer">
              <X size={20} aria-hidden />
            </button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  );
}
