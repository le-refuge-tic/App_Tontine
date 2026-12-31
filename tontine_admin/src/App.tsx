import { Navigate, Route, Routes } from "react-router-dom";
import { Attente } from "./composants/Attente";
import { MiseEnPage } from "./composants/MiseEnPage";
import { Connexion } from "./pages/Connexion";
import {
  DossierKyc,
  FicheGroupe,
  FicheMembre,
  Groupes,
  Journal,
  Membres,
  Parametres,
  Pays,
  Revenus,
  TableauDeBord,
  Transactions,
  Verifications,
} from "./pages/pages";
import { useSession } from "./session/contexte";

export function App() {
  const { etat, reessayer } = useSession();

  if (etat.etape === "chargement") return <Attente />;
  if (etat.etape === "injoignable") return <Attente surReessayer={reessayer} />;
  if (etat.etape === "deconnecte") return <Connexion message={etat.message} />;

  return (
    <Routes>
      <Route element={<MiseEnPage admin={etat.admin} />}>
        <Route index element={<TableauDeBord />} />
        <Route path="membres" element={<Membres />} />
        <Route path="membres/:id" element={<FicheMembre />} />
        <Route path="groupes" element={<Groupes />} />
        <Route path="groupes/:id" element={<FicheGroupe />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="verifications" element={<Verifications />} />
        <Route path="verifications/:id" element={<DossierKyc />} />
        <Route path="revenus" element={<Revenus />} />
        <Route path="parametres" element={<Parametres />} />
        <Route path="pays" element={<Pays />} />
        <Route path="journal" element={<Journal />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
