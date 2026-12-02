# CONTEXTE DU PROJET TONTINE (état au 27/11/2026)

Ce fichier donne à Claude Code tout le contexte pour continuer le travail.
À placer à la racine de `tontine_mobile` (et, si utile, une copie dans
`Tontine_App_Backend`). Ne contient aucun secret : ne jamais y en ajouter.

## 1. Qui, quoi, comment on travaille

- Développeur : **Pédro Akpaoka**, développeur junior (React, Nest.js, SQL). Il
  construit une app mobile de **tontine** pour **M. Roland** (le client).
- Claude (dans l'application de chat Claude) joue le rôle d'**architecte** :
  il prépare les prompts, relit les plans et les récaps. Jusqu'ici l'outil de
  code était Kiro (crédits épuisés puis revenus). Désormais Pédro peut aussi
  utiliser **Claude Code** sur le PC d'un collègue de Refuge TIC.
- Réponds **toujours en français**, avec des étapes **détaillées et claires**
  (Pédro est junior : dis où cliquer, quelle commande lancer, quoi vérifier).
- **Signale clairement tout changement de plan.**
- **Avant d'écrire du code** pour une nouvelle fonctionnalité : lis les fichiers
  concernés, puis présente un plan (fichiers, endpoints, points incertains) et
  **attends l'accord** de Pédro.
- **Exige toujours les résultats réels** de `build`, `tests` et `lint` (sorties
  copiées du terminal). Ne jamais écrire « les tests passent » sans les avoir
  lancés.
- **Ne fais aucun commit ni push** : Pédro s'en occupe, après relecture.

## 2. Dépôts et stack

| Projet | Dossier (PC de Pédro, hors service) | Stack |
|---|---|---|
| Backend | `Tontine_App_Backend` | NestJS, TypeScript strict, TypeORM + PostgreSQL, préfixe `/api/v1`, Swagger sur `/api/docs` |
| Mobile | `tontine_mobile` | Expo Router, React Native, React Query |

- Mobile : mode démo avec `EXPO_PUBLIC_MODE_DEMO=true`, mode réel sinon.
- Paiements : **FedaPay, environnement sandbox uniquement**.
- Les dépôts sont sur GitHub (organisation `le-refuge-tic`). Sur ce PC, vérifier
  que le `.env` du backend existe (jamais dans Git) avant de lancer quoi que ce
  soit.

## 3. Conventions à respecter

- Noms de variables, fonctions et fichiers **en français**.
- **Migrations obligatoires** pour tout changement de base. Ne **jamais**
  modifier une migration déjà exécutée : en créer une nouvelle.
- **Montants entiers en FCFA, calculés par le serveur.** Le mobile ne recalcule
  aucun montant.
- **Grand livre immuable** : `EcritureComptable.enregistrer()` est la seule voie
  d'écriture.
- Libellés mobile : tous dans `src/constants/libelles.ts`, jamais dans les écrans.
- Dire **« verrouillé »** (jamais « retenu ») pour le fonds de caisse.
- **Aucun taux écrit en dur**, ni côté mobile ni côté serveur. Les taux sont lus
  dans `ParametreSysteme` (`penalite_epargne_anticipee`, `retenue_epargne_echeance`).
  Côté mobile, le taux affiché vient de `apercu.tauxApplicable` et passe par
  `src/utils/formaterTaux.ts`.
- Ne jamais commiter `.env` : vérifier avec `git ls-files .env` (ne doit rien afficher).

## 4. Règle métier du « projet » (décidée par M. Roland)

Un **projet** = l'épargne existante. Les noms techniques (`/epargnes`, enums)
**ne changent pas**.

- Pas de date de fin, pas de montant minimum, **objectif obligatoire** (entier ≥ 1).
- L'objectif est **verrouillé après le 1er dépôt**.
- Au retrait : **objectif atteint = retenue de 2,75 %** ; **objectif non atteint =
  pénalité de 5 %** (pas de cumul, provisoire).
- `objectif_atteint_le` reste **acquis** même après un retrait partiel.
- Écriture grand livre : `PENALITE` (source caisse `PENALITE`) si `estAnticipe`,
  sinon `RETENUE_EPARGNE` (source caisse `RETENUE_EPARGNE`). Voir
  `confirmerRetraitEpargne` dans `transaction.service.ts`.

### Décisions de M. Roland (transmises par Pédro le 02/12/2026)
- **Pas de cumul** : 5 % pour un retrait avant échéance, 2,75 % pour un retrait
  à terme. Jamais 5 % + 2,75 %.
- Ces taux s'appliquent **aux projets ET au retrait de cotisation**.
  - Projet : « échéance » = objectif atteint (`objectifAtteintLe`).
  - Cotisation : « échéance » = **dernier jour du cycle** (`dateFin`) ; retrait ce
    jour-là ou après = 2,75 %, avant = 5 %.
  - Paramètres dédiés à la cotisation (`penalite_retrait_cotisation`,
    `retenue_retrait_cotisation`) ; écritures `PENALITE` / `RETENUE_COTISATION`.
- **Fonds de caisse** = la mise du membre, prélevée une seule fois **au premier
  dépôt de chaque cycle** (déjà le comportement du code). Il n'a rien à voir avec
  la pénalité : la pénalité ne va pas au fonds de caisse.

### Questions encore sans réponse de M. Roland (ne pas les trancher seul)
1. Objectif atteint puis retrait partiel : le projet reste-t-il « atteint » pour
   les retraits suivants ?
2. Sens du « 31 » de la cotisation : 31 paiements, ou mois calendaire ?
   (détermine aussi l'« échéance » d'un retrait de cotisation)
Plus tard : épargne obligatoire (détails) et prêts.

## 5. Où en est le projet

### Backend (commité, sauf 7b à vérifier)
- Prompts 1 à 6c : authentification, cycles, cotisation, dépôts, retraits avec
  jeton, épargne, idempotence du webhook.
- Prompt 7 (projet v1 : nom, objectif, progression) et 7b.
- Dernier compte connu : **207 tests** (à confirmer avec `npm test`).
- Migration `1795700000000` : à exécuter si ce n'est pas fait.
- `1795600000000-AjoutProjet.ts` contient un `TODO(decision)` périmé (objectif
  « optionnel », durée libre) : ne pas le modifier.

### Mobile (fait)
- M1 : auth, cotiser, retirer, rapport.
- M2 : rattrapage dans Cotiser + écrans Projet.
- M2b : écrans adaptés à la règle sans date.

### Corrigé à la main le 27/11 (à vérifier avant de continuer)
- `libelles.ts` : `LIB_APERCU_RETRAIT_ATTEINT` et `LIB_APERCU_RETRAIT_NON_ATTEINT`
  sont maintenant des fonctions qui reçoivent le taux (chaîne). `LIB_FRAIS_RETRAIT`
  = « Frais si retrait maintenant » (objectif atteint), `LIB_PENALITE` sinon.
- `src/utils/formaterTaux.ts` créé. Version attendue (gère absent/illisible) :

```ts
export function formaterTaux(taux: number | string | null | undefined): string {
  if (taux === null || taux === undefined || String(taux).trim() === "") {
    return "—";
  }
  const n = Number(String(taux).replace("%", "").replace(",", ".").trim());
  if (Number.isNaN(n)) return "—";
  return String(n).replace(".", ",");
}
```
  Vérifier que le fichier se termine bien par `}`.
- `src/app/projets/[id].tsx` adapté pour utiliser `apercu.tauxApplicable`
  via `formaterTaux`.

## 6. À FAIRE (dans cet ordre)

### A. Vérifications (sans nouvelle fonctionnalité)
1. Dans `tontine_mobile` : `npx tsc --noEmit` (doit être vert).
2. Dans `Tontine_App_Backend` : `npm run build` et `npm test` (verts).
3. Recherche de `2,75`, `2.75`, `5 %`, `5%` dans `tontine_mobile/src` : aucun
   taux en dur ne doit rester.
4. **Vérifier ce que renvoie `apercu.tauxApplicable`** : `2.75` (pourcentage) ou
   `0.0275` (fraction). Si c'est une fraction, il faut multiplier par 100 avant
   l'affichage, sinon l'écran montrera « 0,0275 % ».
5. Vérifier que `src/app/projets/[id]-modifier.tsx` et `[id]-deposer.tsx` sont des
   routes valides d'Expo Router. Sinon les restructurer en
   `projets/[id]/modifier.tsx` et `projets/[id]/deposer.tsx` (mettre à jour les
   liens).
6. Vérifier dans le service d'épargne côté backend comment `estAnticipe` est
   **calculé** : il doit reposer sur `objectifAtteintLe` (non renseigné =
   pénalité), jamais sur une date de fin.
7. Si tout est vert : Pédro fait `git status`, `git ls-files .env` (rien ne doit
   s'afficher), puis le commit.

### B. Petits ajustements facultatifs (3 changements de texte)
Le libellé serveur « Pénalité retrait anticipé » (défini dans
`transaction.service.ts`, variable `descriptionRetenue`, et vérifié par
`rapport.service.spec`) n'a plus de sens sans date de fin. Proposition :
- `transaction.service.ts` : remplacer par « Pénalité : objectif non atteint »
  (aligné sur `LIB_PENALITE_RAPPORT` côté mobile) ; mettre à jour le
  commentaire de `confirmerRetraitEpargne`.
- `rapport.service.spec` : remplacer les 3 occurrences du même texte.
- Relancer `npx jest rapport.service transaction.service`.
Les anciennes écritures de test gardent l'ancien texte : pas de migration pour ça.

### C. M3 : écran de retrait d'un projet (priorité)
Créer l'écran de retrait de projet, accessible depuis le bouton « Retirer » de
`projets/[id].tsx` (actuellement « Bientôt disponible », à activer ; désactivé si
le solde est nul).
- Même **code de retrait** que le retrait de cotisation : réutiliser la logique
  ou le composant existant, sans dupliquer.
- Aperçu fourni par le serveur (taux applicable, frais ou pénalité, net estimé),
  rafraîchi avec un petit délai quand le montant change.
- Après succès : invalider les données du projet, de la liste des projets et du
  rapport, puis revenir à l'écran du projet.
- Fonctionne en mode démo ET en mode réel.
- Procédure : lire, **présenter un plan, attendre l'accord**, coder, puis
  fournir un récap avec les sorties réelles de `tsc`, `lint`, `npm test`.

### D. Tests manuels reportés
- Webhook simulé sur la cotisation : la réponse est-elle rapide, ou bloque-t-elle
  à cause du double verrou pessimiste dans `confirmer()` ?
- Tests de retrait de cotisation et de projet.

### E. Plus tard
Tableau de bord admin, notifications, épargne obligatoire, prêts, nettoyage des
erreurs de lint dans les anciens tests.

## 7. Problème FedaPay en cours : création de dépôt (HTTP 400)

- Le 401 initial venait d'une mauvaise clé secrète (corrigé en remplaçant la clé
  sandbox du `.env`). Maintenant, `FedaPay.Transaction.create` répond **400** et
  le SDK renvoie `errors: {}` (le détail du refus n'apparaît pas).
- Fichier : `src/fedapay/fedapay-client.impl.ts` (méthode `creerTransaction`).
  Envoie : `description`, `amount`, `currency: { iso: 'XOF' }`, `callback_url`,
  `customer { firstname, lastname, phone_number: { number, country: 'BJ' } }`.
  Le téléphone stocké est `229XXXXXXXXXX` ; le code retire le préfixe `229` et
  envoie **10 chiffres locaux** (il y a un `TODO(verifier)` à ce sujet).
- Suspects, par ordre de probabilité : `callbackUrl` vide ou non HTTPS ; format du
  téléphone (essayer 8 chiffres au lieu de 10) ; code pays `BJ` contre `bj` ;
  montant non entier ou trop faible.
- Diagnostic proposé : (1) logger le payload envoyé avant l'appel ; (2) reproduire
  l'appel avec `curl.exe` vers `https://sandbox-api.fedapay.com/v1/transactions`
  pour lire le vrai message d'erreur.
- **Nettoyage à faire une fois réglé** : retirer le log du payload ; dans le
  `catch` de `creerTransaction`, supprimer la variable `msg` devenue inutile (le
  lint se plaindra) et remettre un message de log propre.
- Ne jamais afficher une clé ou un vrai numéro de téléphone dans les logs ou le chat.

### Test local avec tunnel Cloudflare
- Backend : `npm run start:dev` ; tunnel : `cloudflared tunnel --url http://localhost:3000`
  (adapter le port).
- L'adresse du tunnel **change à chaque lancement** : la recopier à chaque fois
  dans le webhook FedaPay sandbox (tableau de bord, section Webhooks), avec le
  chemin complet de la route webhook (préfixe `/api/v1` compris).
- Pas de déploiement sur Render pour l'instant (choix de Pédro : tout en local).

## 8. Règles de sécurité et d'hygiène

- Ne jamais lire à voix haute, afficher ou commiter le contenu du `.env`.
- Ne jamais écrire de clé FedaPay, de secret JWT ou de mot de passe dans un
  fichier versionné, un test ou un message de commit.
- Sur ce PC (prêté), ne rien enregistrer de personnel : identité Git en **local**
  uniquement (`git config user.name` / `user.email` sans `--global`), et supprimer
  les identifiants GitHub à la fin de la session.
- Respecter la limite d'utilisation de ce PC : demandes ciblées, pas d'exploration
  inutile de tout le dépôt.

## 9. Première action recommandée pour Claude Code

1. Lis ce fichier en entier.
2. Fais l'état des lieux de la section 6.A (commandes de vérification) et
   rapporte les sorties réelles à Pédro.
3. Demande à Pédro quelle priorité attaquer (6.C : M3, ou 7 : problème FedaPay).
4. Pour toute nouvelle fonctionnalité : plan d'abord, accord ensuite, code après.
