import { useEffect, useState } from "react";
import { Bouton } from "./Bouton";
import { Marque } from "./Marque";

/** Vrai après quelques secondes : le serveur gratuit s'endort et met ~50 s à repartir. */
export function useAttenteLongue(enAttente: boolean): boolean {
  const [longue, setLongue] = useState(false);
  useEffect(() => {
    if (!enAttente) return;
    const minuteur = setTimeout(() => setLongue(true), 4000);
    return () => {
      clearTimeout(minuteur);
      setLongue(false);
    };
  }, [enAttente]);
  return longue;
}

/** Plein écran : ouverture de la session, ou serveur injoignable. */
export function Attente({ surReessayer }: { surReessayer?: () => void }) {
  const longue = useAttenteLongue(!surReessayer);
  return (
    <main className="attente">
      <Marque />
      {surReessayer ? (
        <>
          <p role="alert">Le serveur ne répond pas. Vérifiez la connexion, puis réessayez.</p>
          <Bouton variante="principal" onClick={surReessayer}>
            Réessayer
          </Bouton>
        </>
      ) : (
        <p role="status">
          {longue ? "Le serveur se réveille, cela peut prendre une minute…" : "Ouverture…"}
        </p>
      )}
    </main>
  );
}
