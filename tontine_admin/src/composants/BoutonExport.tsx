import { Download } from "lucide-react";
import { useExporter, type Filtres } from "../api/requetes";
import { Bouton } from "./Bouton";

/** Télécharge la liste filtrée en CSV. Le serveur note chaque export dans le journal. */
export function BoutonExport({
  liste,
  filtres,
  total,
}: {
  liste: "transactions" | "membres";
  filtres: Filtres;
  total: number | undefined;
}) {
  const exporter = useExporter(liste);
  return (
    <div className="export">
      <Bouton
        icone={Download}
        enCours={exporter.isPending}
        disabled={!total}
        onClick={() => exporter.mutate(filtres)}
        data-infobulle="Lignes filtrées, téléphones masqués"
      >
        Exporter
      </Bouton>
      {exporter.isError && (
        <p className="message message-erreur" role="alert">
          {exporter.error.message}
        </p>
      )}
      <span className="invisible" role="status">
        {exporter.isSuccess ? "Fichier téléchargé." : ""}
      </span>
    </div>
  );
}
