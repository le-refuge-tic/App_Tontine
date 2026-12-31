import {
  ArrowLeftRight,
  ChartColumn,
  Globe,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

export interface Onglet {
  vers: string;
  titre: string;
  /** Nom sous l'icône, sur tablette et téléphone. */
  court: string;
  icone: LucideIcon;
  /** Autres mots qui trouvent la page dans la recherche rapide (Ctrl K). */
  mots: string;
  /** Reste dans la barre du bas sur téléphone. Les autres pages sont sous « Plus ». */
  barre?: boolean;
}

export const GROUPES_MENU: { titre: string; onglets: Onglet[] }[] = [
  {
    titre: "Suivi",
    onglets: [
      { vers: "/", titre: "Tableau de bord", court: "Accueil", icone: LayoutDashboard, mots: "accueil resume", barre: true },
      { vers: "/verifications", titre: "Vérifications", court: "KYC", icone: ShieldCheck, mots: "kyc identite dossiers", barre: true },
      { vers: "/membres", titre: "Membres", court: "Membres", icone: Users, mots: "comptes", barre: true },
      { vers: "/groupes", titre: "Groupes", court: "Groupes", icone: UsersRound, mots: "tontines retards" },
    ],
  },
  {
    titre: "Argent",
    onglets: [
      { vers: "/transactions", titre: "Transactions", court: "Argent", icone: ArrowLeftRight, mots: "argent depots retraits", barre: true },
      { vers: "/revenus", titre: "Revenus", court: "Revenus", icone: ChartColumn, mots: "caisse commissions" },
    ],
  },
  {
    titre: "Réglages",
    onglets: [
      { vers: "/parametres", titre: "Paramètres", court: "Réglages", icone: SlidersHorizontal, mots: "reglages taux" },
      { vers: "/pays", titre: "Pays et paiements", court: "Pays", icone: Globe, mots: "moyens mobile money fedapay mtn moov" },
      { vers: "/journal", titre: "Journal", court: "Journal", icone: ScrollText, mots: "historique actions" },
    ],
  },
];

export const ONGLETS: Onglet[] = GROUPES_MENU.flatMap((g) => g.onglets);
