import { fuseauCourant } from "./paysCourant";

const MOIS_COURTS = [
  "janv", "févr", "mars", "avr", "mai", "juin",
  "juil", "août", "sept", "oct", "nov", "déc",
];
/** Noms des mois (janvier = indice 0), aussi utilisés par le choix de la date de naissance. */
export const MOIS_LONGS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];
const JOURS_COURTS = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];

export interface ComposantsDate {
  annee: number;
  mois: number; // 0-11
  jour: number; // 1-31
  heure: number; // 0-23
  minute: number; // 0-59
  seconde: number; // 0-59
  js: number; // 0=dimanche ... 6=samedi
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

const MINUTE_MS = 60 * 1000;
/** Un décalage horaire réel reste entre −12 h et +14 h. */
const DECALAGE_MAX_MINUTES = 14 * 60;

/** Formateurs `Intl` déjà créés, un par fuseau (leur création coûte cher). */
const formateurs = new Map<string, Intl.DateTimeFormat | null>();

function formateurPour(fuseau: string): Intl.DateTimeFormat | null {
  if (!formateurs.has(fuseau)) {
    let f: Intl.DateTimeFormat | null = null;
    try {
      f = new Intl.DateTimeFormat("en-US", {
        timeZone: fuseau,
        hourCycle: "h23",
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
      });
    } catch {
      f = null; // Fuseau inconnu de ce téléphone.
    }
    formateurs.set(fuseau, f);
  }
  return formateurs.get(fuseau) ?? null;
}

/**
 * Décalage (en minutes) entre l'heure UTC et l'heure du fuseau, à un instant
 * donné. Calculé avec `Intl` ; si le téléphone ne sait pas le faire, on prend
 * l'heure du téléphone, juste pour un membre qui se trouve dans son pays.
 */
function decalageMinutes(fuseau: string | null, instant: Date): number {
  const secours = -instant.getTimezoneOffset();
  if (!fuseau) return secours;
  const f = formateurPour(fuseau);
  if (!f) return secours;
  try {
    const p: Record<string, number> = {};
    for (const partie of f.formatToParts(instant)) {
      if (partie.type !== "literal") p[partie.type] = Number(partie.value);
    }
    const local = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute);
    const instantMinute = Math.floor(instant.getTime() / MINUTE_MS) * MINUTE_MS;
    const decalage = Math.round((local - instantMinute) / MINUTE_MS);
    return Number.isFinite(decalage) && Math.abs(decalage) <= DECALAGE_MAX_MINUTES ? decalage : secours;
  } catch {
    return secours;
  }
}

/** Convertit un instant en composants à l'heure du pays du membre. */
function enHeureLocale(instant: Date): ComposantsDate {
  const d = new Date(instant.getTime() + decalageMinutes(fuseauCourant(), instant) * MINUTE_MS);
  return {
    annee: d.getUTCFullYear(),
    mois: d.getUTCMonth(),
    jour: d.getUTCDate(),
    heure: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    seconde: d.getUTCSeconds(),
    js: d.getUTCDay(),
  };
}

/** Instant « maintenant ». */
export function maintenant(): Date {
  return new Date();
}

/** Composants de « maintenant » à l'heure du pays du membre. */
export function maintenantComposants(): ComposantsDate {
  return enHeureLocale(maintenant());
}

/** Convertit une date ISO (UTC) en composants à l'heure du pays du membre. */
export function composantsDepuisIso(iso: string): ComposantsDate {
  return enHeureLocale(new Date(iso));
}

/** Date du jour dans le pays du membre, au format AAAA-MM-JJ (comparable aux datePrevue). */
export function dateJourLocalISO(): string {
  const c = maintenantComposants();
  return `${c.annee}-${pad2(c.mois + 1)}-${pad2(c.jour)}`;
}

/** Numéro de jour dans le mois « aujourd'hui » dans le pays du membre. */
export function jourAujourdhuiNumero(): number {
  return maintenantComposants().jour;
}

/** "12 nov" */
export function formaterDateCourte(iso: string): string {
  const c = composantsDepuisIso(iso);
  return `${c.jour} ${MOIS_COURTS[c.mois]}`;
}

/** "12 nov 2026" (dates sur plusieurs mois ou années). */
export function formaterDateAnnee(iso: string): string {
  return `${formaterDateCourte(iso)} ${composantsDepuisIso(iso).annee}`;
}

/** "Novembre 2026" (depuis une ISO ou des composants {annee, mois}). */
export function formaterMoisAnnee(args: { annee: number; mois: number } | string): string {
  const c = typeof args === "string" ? composantsDepuisIso(args) : args;
  return `${MOIS_LONGS[c.mois]} ${c.annee}`;
}

/** "jeu. 12 nov" */
export function formaterJourDateCourte(iso: string): string {
  const c = composantsDepuisIso(iso);
  return `${JOURS_COURTS[c.js]}. ${c.jour} ${MOIS_COURTS[c.mois]}`;
}

/** "12 nov, 14:30" */
export function formaterDateHeure(iso: string): string {
  const c = composantsDepuisIso(iso);
  return `${c.jour} ${MOIS_COURTS[c.mois]}, ${pad2(c.heure)}:${pad2(c.minute)}`;
}

/** "14:30" */
export function formaterHeure(iso: string): string {
  const c = composantsDepuisIso(iso);
  return `${pad2(c.heure)}:${pad2(c.minute)}`;
}

/**
 * Relatif lisible : "à l'instant", "il y a 5 min", "il y a 2 h", "hier",
 * "il y a 3 jours", sinon "12 nov". Basé sur les jours calendaires du pays du membre.
 */
export function formaterRelatif(iso: string): string {
  const cCible = composantsDepuisIso(iso);
  const cNow = maintenantComposants();
  const ordNow = Date.UTC(cNow.annee, cNow.mois, cNow.jour);
  const ordCible = Date.UTC(cCible.annee, cCible.mois, cCible.jour);
  const diffJours = Math.round((ordNow - ordCible) / 86_400_000);

  if (diffJours === 0) {
    const diffSec = Math.round((maintenant().getTime() - new Date(iso).getTime()) / 1000);
    if (diffSec < 45) return "à l'instant";
    if (diffSec < 90) return "il y a 1 min";
    if (diffSec < 3600) return `il y a ${Math.floor(diffSec / 60)} min`;
    return `il y a ${Math.floor(diffSec / 3600)} h`;
  }
  if (diffJours === 1) return "hier";
  if (diffJours > 0 && diffJours < 7) return `il y a ${diffJours} jours`;
  return formaterDateCourte(iso);
}

/**
 * Libellé d'un jour pour regrouper des opérations : "Aujourd'hui", "Hier",
 * sinon "jeu. 12 nov". Basé sur les jours calendaires du pays du membre.
 */
export function formaterJourGroupe(iso: string, libAujourdhui: string, libHier: string): string {
  const cCible = composantsDepuisIso(iso);
  const cNow = maintenantComposants();
  const diffJours = Math.round(
    (Date.UTC(cNow.annee, cNow.mois, cNow.jour) - Date.UTC(cCible.annee, cCible.mois, cCible.jour)) / 86_400_000,
  );
  if (diffJours === 0) return libAujourdhui;
  if (diffJours === 1) return libHier;
  return formaterJourDateCourte(iso);
}

// ── Dates de calendrier (AAAA-MM-JJ, sans heure ni fuseau) ─────────────────

const MS_PAR_JOUR = 24 * 60 * 60 * 1000;

function versUTC(iso: string): number {
  const [annee, mois, jour] = iso.split("-").map(Number);
  return Date.UTC(annee!, mois! - 1, jour!);
}

function depuisUTC(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** Date AAAA-MM-JJ décalée de `n` jours (n peut être négatif). */
export function ajouterJoursISO(iso: string, n: number): string {
  return depuisUTC(versUTC(iso) + n * MS_PAR_JOUR);
}

/** Nombre de jours de `debut` à `fin` (négatif si `fin` est avant). */
export function ecartJoursISO(debut: string, fin: string): number {
  return Math.round((versUTC(fin) - versUTC(debut)) / MS_PAR_JOUR);
}

/**
 * Dernier jour d'un cycle qui commence le `dateDebut` (même règle que le
 * serveur, pour l'affichage) : veille du même jour le mois suivant ; si ce
 * jour n'existe pas (départ le 29, 30 ou 31), dernier jour du mois suivant.
 */
export function calculerDateFinCycle(dateDebut: string): string {
  const [annee, mois, jour] = dateDebut.split("-").map(Number);
  const joursMoisSuivant = new Date(Date.UTC(annee!, mois! + 1, 0)).getUTCDate();
  if (jour! > joursMoisSuivant) return depuisUTC(Date.UTC(annee!, mois!, joursMoisSuivant));
  return depuisUTC(Date.UTC(annee!, mois!, jour!) - MS_PAR_JOUR);
}

/** Jour de la semaine d'une date AAAA-MM-JJ : 0 = lundi … 6 = dimanche. */
export function jourDeLaSemaineISO(iso: string): number {
  return (new Date(versUTC(iso)).getUTCDay() + 6) % 7;
}

/** "Déc" (depuis AAAA-MM ou AAAA-MM-JJ). */
export function nomMoisCourt(iso: string): string {
  const nom = MOIS_COURTS[Number(iso.split("-")[1]) - 1]!;
  return nom.charAt(0).toUpperCase() + nom.slice(1);
}

/** Numéro du jour dans le mois (1-31) d'une date AAAA-MM-JJ. */
export function jourDuMoisISO(iso: string): number {
  return Number(iso.split("-")[2]);
}

/** Mois au format du serveur (AAAA-MM). `mois` : 0-11, comme Date.getMonth. */
export function moisISO({ annee, mois }: { annee: number; mois: number }): string {
  return `${annee}-${pad2(mois + 1)}`;
}
