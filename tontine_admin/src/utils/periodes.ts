export type Periode = "tout" | "mois" | "mois-dernier" | "annee";

const iso = (annee: number, mois: number, jour: number) =>
  new Date(Date.UTC(annee, mois, jour)).toISOString().slice(0, 10);

/** Bornes incluses (AAAA-MM-JJ) des périodes proposées en un clic. */
export function bornesPeriode(periode: Periode, jour = new Date()): { du: string; au: string } {
  const annee = jour.getFullYear();
  const mois = jour.getMonth();
  switch (periode) {
    case "tout":
      return { du: "", au: "" };
    case "mois":
      return { du: iso(annee, mois, 1), au: iso(annee, mois + 1, 0) };
    case "mois-dernier":
      return { du: iso(annee, mois - 1, 1), au: iso(annee, mois, 0) };
    case "annee":
      return { du: iso(annee, 0, 1), au: iso(annee, 11, 31) };
  }
}
