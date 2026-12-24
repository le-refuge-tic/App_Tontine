/**
 * Règles acceptées par chaque membre avant de créer ou de rejoindre un groupe.
 * BROUILLON à faire relire par un juriste. Changer le texte = augmenter la
 * version ; l'adhésion garde la version acceptée.
 */
export const REGLES_GROUPE = {
  version: '1',
  lignes: [
    'À chaque tour, chaque main verse la même somme et une seule main reçoit la cagnotte.',
    'Si tu as plusieurs mains, tu verses plusieurs fois à chaque tour et tu reçois plusieurs fois.',
    "La cagnotte versée est l'argent réellement reçu pour le tour. Si un membre ne paie pas, elle est plus petite.",
    "Le groupe choisit ses membres et en est responsable. L'application n'avance pas l'argent d'un membre qui ne paie pas et ne le rembourse pas.",
    'Une fois le groupe lancé, personne ne peut entrer ni sortir : tu dois verser jusqu’au dernier tour, même après avoir reçu la cagnotte.',
  ],
} as const;
