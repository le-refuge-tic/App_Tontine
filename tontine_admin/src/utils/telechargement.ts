/** « transactions-2026-12-30.csv », au jour de l'ordinateur. */
export function nomExport(liste: string, date = new Date()): string {
  const deux = (n: number) => String(n).padStart(2, "0");
  return `${liste}-${date.getFullYear()}-${deux(date.getMonth() + 1)}-${deux(date.getDate())}.csv`;
}

export function telecharger(fichier: Blob, nom: string): void {
  const adresse = URL.createObjectURL(fichier);
  const lien = document.createElement("a");
  lien.href = adresse;
  lien.download = nom;
  lien.click();
  // Le navigateur a besoin de l'adresse un court instant après le clic.
  setTimeout(() => URL.revokeObjectURL(adresse), 10_000);
}
