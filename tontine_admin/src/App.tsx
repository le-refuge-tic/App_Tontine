import { Navigate, Route, Routes } from "react-router-dom";
import { Attente } from "./composants/Attente";
import { MiseEnPage } from "./composants/MiseEnPage";
import { Connexion } from "./pages/Connexion";
import { FicheMembre } from "./pages/FicheMembre";
import { FicheGroupe } from "./pages/FicheGroupe";
import { Groupes } from "./pages/Groupes";
import { Journal } from "./pages/Journal";
import { Membres } from "./pages/Membres";
import { Parametres } from "./pages/Parametres";
import { Revenus } from "./pages/Revenus";
import { TableauDeBord } from "./pages/TableauDeBord";
import { Transactions } from "./pages/Transactions";
import { DossierKyc } from "./pages/DossierKyc";
import { Verifications } from "./pages/Verifications";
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
        <Route path="journal" element={<Journal />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
