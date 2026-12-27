import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { adresseListe } from "../utils/positions";

/** Retour à une liste, telle qu'elle a été laissée (filtres, page, défilement). */
export function LienRetour({ vers, titre }: { vers: string; titre: string }) {
  return (
    <Link to={adresseListe(vers)} className="retour">
      <ArrowLeft size={18} aria-hidden /> {titre}
    </Link>
  );
}
