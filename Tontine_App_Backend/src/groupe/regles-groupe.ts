/**
 * Règles acceptées par chaque membre avant de créer ou de rejoindre un groupe.
 * BROUILLON à faire relire par un juriste. Changer le texte = augmenter la
 * version ; l'adhésion garde la version acceptée.
 */
export const REGLES_GROUPE = {
  version: '3',
  lignes: [
    'À chaque tour, chaque main verse la même somme et une seule main reçoit la cagnotte.',
    'Si tu as plusieurs mains, tu verses plusieurs fois à chaque tour et tu reçois plusieurs fois.',
    "La cagnotte versée est l'argent réellement reçu pour le tour. Si un membre ne paie pas, elle est plus petite.",
    "L'application garde une commission à chaque tour. Elle est calculée sur la cagnotte complète, même si des membres n'ont pas encore payé, et prise une seule fois : à la date du tour ou, si personne n'a encore payé, sur le premier argent qui arrive. Son taux est affiché avant d'entrer et ne change plus.",
    'La cagnotte est attribuée à la date prévue. Si un membre paie en retard, son argent va à la personne qui aurait dû le recevoir.',
    'Si tu as des retards quand tu reçois de l’argent du groupe, ils sont déduits et donnés aux membres que tu n’as pas payés.',
    "Le groupe choisit ses membres et en est responsable. L'application n'avance pas l'argent d'un membre qui ne paie pas et ne le rembourse pas.",
    'La personne qui a créé le groupe peut payer à la place d’un membre. L’application ne la rembourse pas : ils s’arrangent entre eux.',
    'Les autres membres du groupe voient ton nom, ton titre de fiabilité et tes retards dans ce groupe. Ils ne voient ni ton numéro, ni tes points.',
    'Une fois le groupe lancé, personne ne peut entrer ni sortir : tu dois verser jusqu’au dernier tour, même après avoir reçu la cagnotte.',
  ],
} as const;
