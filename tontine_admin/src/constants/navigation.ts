import {
  ArrowLeftRight,
  ChartColumn,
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
}

export const ONGLETS: Onglet[] = [
  { vers: "/", titre: "Tableau de bord", court: "Accueil", icone: LayoutDashboard, mots: "accueil resume" },
  { vers: "/membres", titre: "Membres", court: "Membres", icone: Users, mots: "comptes" },
  { vers: "/groupes", titre: "Groupes", court: "Groupes", icone: UsersRound, mots: "tontines retards" },
  { vers: "/transactions", titre: "Transactions", court: "Argent", icone: ArrowLeftRight, mots: "argent depots retraits" },
  { vers: "/verifications", titre: "Vérifications", court: "KYC", icone: ShieldCheck, mots: "kyc identite dossiers" },
  { vers: "/revenus", titre: "Revenus", court: "Revenus", icone: ChartColumn, mots: "caisse commissions" },
  { vers: "/parametres", titre: "Paramètres", court: "Réglages", icone: SlidersHorizontal, mots: "reglages taux" },
  { vers: "/journal", titre: "Journal", court: "Journal", icone: ScrollText, mots: "historique actions" },
];
