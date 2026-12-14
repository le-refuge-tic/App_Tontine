/**
 * Verrou du portefeuille pour les faux repositories des tests unitaires : il ne
 * fait rien. Le vrai verrou est testé sur PostgreSQL (`npm run test:integrite`).
 */
const requete = {
  setLock: () => requete,
  where: () => requete,
  getOne: () => Promise.resolve(null),
};

export const verrouPortefeuilleFaux = { createQueryBuilder: () => requete };
