import { lazy, type ComponentType } from "react";

/** Chaque page est un fichier à part : la connexion ne charge pas tout le site. */
const chargeurs = {
  TableauDeBord: () => import("./TableauDeBord").then((m) => m.TableauDeBord),
  Membres: () => import("./Membres").then((m) => m.Membres),
  FicheMembre: () => import("./FicheMembre").then((m) => m.FicheMembre),
  Groupes: () => import("./Groupes").then((m) => m.Groupes),
  FicheGroupe: () => import("./FicheGroupe").then((m) => m.FicheGroupe),
  Transactions: () => import("./Transactions").then((m) => m.Transactions),
  Verifications: () => import("./Verifications").then((m) => m.Verifications),
  DossierKyc: () => import("./DossierKyc").then((m) => m.DossierKyc),
  Revenus: () => import("./Revenus").then((m) => m.Revenus),
  Parametres: () => import("./Parametres").then((m) => m.Parametres),
  Pays: () => import("./Pays").then((m) => m.Pays),
  Journal: () => import("./Journal").then((m) => m.Journal),
};

const page = (charger: () => Promise<ComponentType>) =>
  lazy(async () => ({ default: await charger() }));

export const TableauDeBord = page(chargeurs.TableauDeBord);
export const Membres = page(chargeurs.Membres);
export const FicheMembre = page(chargeurs.FicheMembre);
export const Groupes = page(chargeurs.Groupes);
export const FicheGroupe = page(chargeurs.FicheGroupe);
export const Transactions = page(chargeurs.Transactions);
export const Verifications = page(chargeurs.Verifications);
export const DossierKyc = page(chargeurs.DossierKyc);
export const Revenus = page(chargeurs.Revenus);
export const Parametres = page(chargeurs.Parametres);
export const Pays = page(chargeurs.Pays);
export const Journal = page(chargeurs.Journal);

/** Une fois connecté : les autres pages arrivent en arrière-plan, le menu répond tout de suite. */
export function prechargerPages(): void {
  // Un échec ici ne gêne personne : la page sera redemandée à son ouverture.
  for (const charger of Object.values(chargeurs)) charger().catch(() => undefined);
}
