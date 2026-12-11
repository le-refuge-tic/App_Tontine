# CONTEXTE DU PROJET TONTINE (état au 11/12/2026, soir)

Ce fichier donne à Claude Code tout le contexte pour continuer le travail.
Ne contient aucun secret : ne jamais y en ajouter.
**Détail de la dernière session : voir `PASSATION.md` (même dossier).**

## 1. Qui, quoi, comment on travaille

- Développeur : **Pédro Akpaoka**, développeur junior (React, Nest.js, SQL). Il
  construit une app mobile de **tontine** pour **M. Roland** (le client).
- Claude (dans l'application de chat Claude) joue le rôle d'**architecte** :
  il prépare les prompts, relit les plans et les récaps. Pédro utilise aussi
  **Claude Code** sur le PC d'un collègue de Refuge TIC.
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
- **Après chaque étape, mettre à jour `CLAUDE.md` et `PASSATION.md`**
  (demande de Pédro du 11/12/2026).

## 2. Dépôts et stack

| Projet | Dossier | Stack |
|---|---|---|
| Backend | `Tontine_App_Backend` | NestJS, TypeScript strict, TypeORM + PostgreSQL 18, préfixe `/api/v1`, Swagger sur `/api/docs` |
| Mobile | `tontine_mobile` | Expo Router (SDK 58), React Native, React Query, Reanimated 4 |

- Mobile : mode démo avec `EXPO_PUBLIC_MODE_DEMO=true`, mode réel sinon.
  `EXPO_PUBLIC_API_URL=http://<IP du PC>:3000/api/v1` (IP actuelle : `ipconfig`).
- Paiements : **FedaPay, environnement sandbox uniquement**.
- Dépôt GitHub : `le-refuge-tic/App_Tontine` (backend + mobile dans le même dépôt).
- **Hébergement (depuis le 07/12/2026)** : base sur **Neon**, backend sur **Render**
  (`https://app-tontine-hrci.onrender.com/api/v1`, offre gratuite : s'endort après
  ~15 min, réveil ~50 s). APK Android via EAS, profil `preview` (mode réel → Render).
- **Poste de travail** : Pédro travaille dans **GitHub Codespaces depuis une
  tablette** (Linux). Plus de base locale `tontine_dev` ici. Identifiants dans les
  `.env` (jamais dans Git).

### Lancer en local
- Backend : `cd Tontine_App_Backend && npm run start:dev` (port 3000).
- Mobile : `cd tontine_mobile && npx expo start --tunnel` depuis le Codespace
  (`--lan` ne marche pas : la tablette n'est pas sur le même réseau), puis Expo Go.
- ⚠️ **Ne jamais lancer `npm run build` pendant que `start:dev` tourne** : le build
  vide `dist/` et fait planter le serveur. Pour vérifier la compilation :
  `npx tsc -p tsconfig.build.json --noEmit`.
- Migrations : `npm run migration:run`. Seed : `npm run seed`.
- Membre de test avec un solde (sans FedaPay) : `npm run seed:membre-solde`
  (lit `SEED_MEMBRE_PHONE` et `SEED_MEMBRE_PASSWORD` dans le `.env`). Ses
  écritures du mois précédent sont datées dans le passé via le champ `date`
  de `EcritureComptable.enregistrer`, réservé aux seeds.

## 3. Conventions à respecter

- Noms de variables, fonctions et fichiers **en français**.
- **Migrations obligatoires** pour tout changement de base. Ne **jamais**
  modifier une migration déjà exécutée (même pour du formatage) : en créer une
  nouvelle. `1794929404867-Init.ts` est exclue du lint pour cette raison.
- **Montants entiers, calculés par le serveur.** Le mobile ne recalcule aucun
  montant (aperçus fournis par le serveur : `/retraits/apercu`,
  `/epargnes/:id/apercu-retrait`).
- **Grand livre immuable** : **`EcritureComptable.enregistrer(manager, données)`**
  (méthode statique de l'entité) est la **seule** voie d'écriture. Elle vérifie
  montant entier > 0 et pas à la fois cycle + prêt. Ne jamais appeler
  `ecritureRepo.save()` directement.
- **Aucune suppression directe** : toutes les suppressions passent par
  `DELETE /admin/...` (`SuppressionsAdminService`), journalisées dans
  `actions_admin`, refusées si des paiements ou écritures y sont rattachés.
  Un membre ne se supprime pas : il se **clôture**.
- Libellés mobile : tous dans `src/constants/libelles.ts`, jamais dans les écrans.
  Couleurs : uniquement via `theme.couleurs` (aucune couleur en dur).
  Vibrations : uniquement via `utils/haptics.ts` (une seule par geste ; ne pas
  ajouter de vibration dans le `onPress` d'un `Bouton`, il vibre déjà).
- Dire **« verrouillé »** (jamais « retenu ») pour le fonds de caisse.
- **Aucun taux écrit en dur**, ni côté mobile ni côté serveur. Les taux sont lus
  dans `ParametreSysteme` : `penalite_epargne_anticipee`, `retenue_epargne_echeance`
  (projets), `penalite_retrait_cotisation`, `retenue_retrait_cotisation`
  (cotisation). Côté mobile, le taux affiché vient de `apercu.tauxApplicable`
  et passe par `src/utils/formaterTaux.ts`. Les paramètres indispensables sont
  listés dans `parametre-systeme/parametres-indispensables.ts` (non supprimables).
- Lint : backend et mobile à **0 erreur / 0 avertissement**. Le garder ainsi.
  Un paramètre volontairement inutilisé se préfixe par `_`.
- Ne jamais commiter `.env` : vérifier avec `git ls-files .env` (ne doit rien afficher).

## 4. Règles métier

### Projet (épargne)
Un **projet** = l'épargne existante. Les noms techniques (`/epargnes`, enums)
**ne changent pas**.
- Pas de date de fin, pas de montant minimum, **objectif obligatoire** (entier ≥ 1).
- L'objectif est **verrouillé après le 1er dépôt**.
- Au retrait : **objectif atteint = retenue de 2,75 %** ; **non atteint = pénalité
  de 5 %** (pas de cumul).
- `objectif_atteint_le` reste **acquis** même après un retrait partiel (confirmé
  par M. Roland le 03/12/2026).
- Grand livre : `PENALITE` (source caisse `PENALITE`) si `estAnticipe`, sinon
  `RETENUE_EPARGNE`. Voir `confirmerRetraitEpargne` dans `transaction.service.ts`.

### Cotisation
- **Cycle = mois calendaire** ; des coefficients font que la somme des jours
  vaut toujours **31** : le membre cotise `mise × 31` par mois. Fin du cycle =
  dernier jour du mois (`dateFin`). La tâche de minuit clôture le cycle échu et
  génère le suivant automatiquement.
- **Fonds de caisse** = la mise, prélevée **au premier dépôt de chaque cycle**,
  jamais rendue. Sans rapport avec la pénalité.
- **Retrait de cotisation** (décisions du 02-03/12/2026) : **avant** le dernier
  jour du cycle = pénalité de **5 %** ; ce jour-là ou après = **aucune retenue**
  (`retenue_retrait_cotisation` = 0). Sans cycle en cours = à terme.
  Retrait total : la pénalité porte sur la **partie retirable** (hors fonds de caisse).
  Écritures : `PENALITE_COTISATION` (source caisse `PENALITE`), ou
  `RETENUE_COTISATION` si la retenue à terme redevient > 0. **Ne pas utiliser
  `PENALITE`**, compté dans le solde épargne.

### Pénalité de cotisation, option A — CODÉE (03/12/2026, non commitée)
- Seul l'argent **versé depuis le 1er jour du cycle en cours** (par date de
  paiement, rattrapages compris) est pénalisé, fonds de caisse de la période
  déduit. L'argent des cycles terminés part **en premier** et sans pénalité.
- Code : `repartirRetraitCotisation` (`common/utils/retrait.util.ts`),
  `calculerPartCycleEnCours` et `determinerRetenue` (`retrait.service.ts`).
  `GET /retraits/apercu` renvoie en plus `montantSansPenalite` et `montantPenalise`.
- Pas de migration. Retrait mixte : la part libre n'a aucune retenue
  (`TODO(decision)` si la retenue à terme redevient > 0).

### Fin de cycle — décision du 03/12/2026, PAS ENCORE CODÉE (plan à présenter)
- 5 ou 2 jours avant la fin, demander au membre s'il veut commencer un nouveau
  cycle (remplace la génération automatique).

### Plusieurs pays — PLAN VALIDÉ le 11/12/2026 (lot 1 backend commité `1cf6002`, migré sur Neon, déployé ; lot 2 mobile CODÉ, non commité)
- Le code ne doit **pas dépendre du FCFA** ni du Bénin : tout est porté par les
  données (table `pays` et table `moyens_paiement`).
- `pays` : code ISO (clé), nom, indicatif, longueur du numéro local, fuseau,
  code devise (`XOF`), symbole (`FCFA`), actif.
- `moyens_paiement` : pays, code FedaPay (`mode`, ex. `mtn_open`), libellé,
  **fournisseur** (`fedapay` ; prépare un 2e fournisseur), `collecte`, `retrait`,
  actif, ordre. Un pays ne peut être actif que s'il a un moyen de **retrait**.
- Pays enregistrés : **Bénin, Côte d'Ivoire, Togo actifs** ; Sénégal et Niger
  **inactifs** (FedaPay n'y fait pas de payout d'après sa doc du 11/12/2026).
  FedaPay ne gère que le XOF.
- Membre rattaché à un pays (`code_pays`, existants → `BJ`). **Un membre ne
  change pas de pays** (sauf un admin). `GET /pays` public.
- Dates (jours, cycles, pénalité, rapport) au **fuseau du pays du membre** ;
  tâche de clôture **horaire**, qui traite les pays où il est entre 0 h et 1 h.
- **Moyen de paiement choisi à chaque retrait** (dernier utilisé présélectionné),
  envoyé à FedaPay comme `mode`.
- **Un seul jeu de paramètres système** pour tous les pays, lu par une fonction
  unique `lireParametre(cle, codePays)` (ignore le pays pour l'instant ; prête
  pour un jeu par pays si M. Roland le demande).
- **Code du lot 1** : module `src/pays/` (`PaysService` global, `GET /pays`
  public, `GET/PATCH /admin/pays`, `PATCH /admin/pays/moyens-paiement/:id`,
  journalisés `modifier_pays`) ; dates via `dateLocaleISO(fuseau)`,
  `aujourdhuiLocal`, `moisLocal` (`dates.util.ts`, plus aucune fonction
  « Benin ») ; `normaliserPhone(phone, pays)` + `estPhoneValide` ; `codePays`
  facultatif à l'inscription/connexion (`BJ` par défaut =
  `CODE_PAYS_PAR_DEFAUT`, rétro-compatibilité) ; `/auth/moi` renvoie le pays et
  ses moyens actifs ; retraits : `moyenPaiementId` facultatif → `mode` FedaPay,
  gardé dans `transactions.moyen_paiement_id` ; tâche de clôture **horaire**
  (`5 * * * *`), chaque pays avec sa date locale. Tests : faux service
  `src/pays/pays-service.faux.ts` (Bénin).
- **Code du lot 2 (mobile)** : sélecteur de pays à l'inscription **et à la
  connexion** (le serveur a besoin de l'indicatif ; dernier pays choisi gardé
  sur le téléphone) via `ChampsPaysTelephone` / `useChoixPays` (`GET /pays`) ;
  téléphone selon le pays (`utils/telephone.ts`) ; `formaterFCFA` remplacé par
  **`formaterMontant`** (symbole lu dans `utils/paysCourant.ts`, mis à jour par
  `AuthProvider` et gardé sur le téléphone ; `DEVISE_PAR_DEFAUT` avant la
  première connexion) ; dates au **fuseau du pays** (`utils/dates.ts`, `Intl`,
  secours = heure du téléphone ; `dateJourLocalISO`, `maintenant`) ; choix du
  moyen au retrait (`SelecteurMoyenPaiement`, `useMoyenRetrait`, dernier moyen
  gardé **sur le téléphone**, choix A1 de Pédro) ; dépôts : liste des moyens de
  collecte du pays ; profil : pays + numéro avec indicatif. Plus aucune
  constante Bénin (`PREFIXE_TELEPHONE`, `OFFSET_BENIN_MINUTES`, `MOYEN_PAIEMENT`
  supprimées). Composant générique `ChoixDansListe` (feuille basse).
- Autres fournisseurs que FedaPay : étude dans `ETUDE_PAIEMENTS_AFRIQUE.md`
  (piste principale : pawaPay). **Décision : on reste sur FedaPay** le temps que
  Pédro en parle avec M. Roland.

### Questions encore sans réponse de M. Roland (ne pas les trancher seul)
1. Récupération de compte (mot de passe / code de retrait oublié) : par SMS ou
   par un administrateur ? (En attendant, l'admin peut réinitialiser via
   `/admin/membres/:id/reinitialiser-...`.)
2. **Dépôt au-delà de l'objectif d'un projet** (vu par Pédro le 11/12/2026) :
   aujourd'hui **autorisé** (aucun contrôle dans `ajouterDepot`,
   `epargne.service.ts`). Options : A) laisser ainsi ; B) plafonner le dépôt
   au restant (objectif − montant, dépôts en attente compris, vérifié à la
   création du dépôt) ; C) B + permettre d'**augmenter** l'objectif après le
   1er dépôt (lié au `TODO(decision)` de `modifier`). Avis de Claude : C.
Plus tard : épargne obligatoire (détails) et prêts.

## 5. Où en est le projet

### Backend
- Auth, cycles, cotisation, dépôts, retraits avec jeton, épargne/projets, webhook
  idempotent, rapport.
- Pénalité de retrait de cotisation (5 % avant la fin du cycle) + aperçu
  `GET /retraits/apercu`.
- Aperçu de retrait de projet `GET /epargnes/:id/apercu-retrait`.
- **Module admin minimal** (`src/admin/`) : tableau de bord, membres, fiche,
  déblocage, réinitialisations, statut (suspendre/réactiver/clôturer),
  transactions, suppressions journalisées. Utilisable depuis Swagger.
- Plusieurs pays, lot 1 (voir section 4).
- Dernier compte : **295 tests**, 16 suites (`npm test`, 11/12/2026).
- Dernière migration : `1796200000000-PlusieursPays` — **exécutée sur Neon**
  (les migrations ne se lancent pas seules sur Render : les lancer depuis le
  Codespace avec `npm run migration:run`, `.env` pointant sur Neon).

### Mobile
- Écrans : **présentation** au premier lancement (`src/app/presentation.tsx`,
  4 pages, vue une fois pour tous, même connecté ; état dans
  `src/utils/presentation.ts`), auth, onboarding (mise), accueil, cotiser (+ rattrapage), retirer
  (+ aperçu serveur), projets (liste, détail, nouveau, déposer, modifier,
  retirer), rapport, profil, notifications.
- Refonte UI/UX faite (mêmes couleurs) : composants communs (`EnTeteEcran`,
  `SectionTitre`, `Pastille`, `ChampMontant`, `PucesMontant`, `CarteApercuRetrait`,
  `EtatsPaiement`, `EtatsRetrait`, `ElementsRetrait`, `SquelettesContenu`),
  toasts et états d'erreur revus, squelettes en forme du contenu.
- Flux de retrait partagé : `src/hooks/useFluxRetrait.ts`.
- Session restaurée : `useAuth` redemande `GET /auth/moi` (délai croissant,
  retour au premier plan) tant que le membre n'est pas chargé (Render endormi).

## 6. À FAIRE (dans cet ordre conseillé)

1. **Plusieurs pays** (voir section 4) : lot 1 en ligne. **Lot 2 mobile codé**
   → Pédro relit, teste dans Expo Go (démo puis réel), vérifie le fuseau sur
   l'APK, commite.
   À vérifier en sandbox : codes `mode` FedaPay (`mtn_open` ou `mtn` ?) et
   format du numéro pour CI et TG.
2. **Plan « fin de cycle »** (voir section 4) : le présenter avant de coder.
   (L'option A est codée.)
3. Tests manuels : retraits de cotisation et de projet de bout en bout sur
   Render. (FedaPay 400 réglé, verrou du webhook corrigé dans `ec87a53`.)
4. Possible : mieux gérer le réveil de Render côté mobile (délai 20 s,
   `DELAI_TIMEOUT_REQUETE_MS`) — proposé, non décidé.
5. Plus tard : tableau de bord admin (interface), notifications push, épargne
   obligatoire, prêts, `npx expo install --check` (quelques paquets Expo en retard).

### Dépendances : failles restantes (acceptées pour l'instant)
- Backend : 2 « high » dans `axios@0.28` utilisé par le **SDK FedaPay**
  (`fedapay@1.2.5`) — pas de correctif sans risquer de casser FedaPay.
- Mobile : 3 « moderate » (`minimatch` via Expo) — le correctif rétrograderait
  Expo 58 → 52. Ne concerne que les outils de développement.

## 7. FedaPay

- Le HTTP 400 à la création de dépôt est **réglé par Pédro** (décembre 2026) :
  les dépôts fonctionnent. Code : `src/fedapay/fedapay-client.impl.ts`.
- Retour de paiement : route `paiement-retour` (commit `ec87a53`).
- Ne jamais afficher une clé ou un vrai numéro de téléphone dans les logs ou le chat.

## 8. Règles de sécurité et d'hygiène

- Ne jamais lire à voix haute, afficher ou commiter le contenu du `.env`.
  Pour utiliser un identifiant du `.env` dans une commande, le lire sans l'afficher.
- Ne jamais écrire de clé FedaPay, de secret JWT ou de mot de passe dans un
  fichier versionné, un test ou un message de commit.
- Le compte admin vient du `.env` (`ADMIN_PHONE`, `ADMIN_PASSWORD`) via `npm run seed`.
- Sur ce PC (prêté) : supprimer les identifiants GitHub à la fin de la session.
- Respecter la limite d'utilisation de ce PC : demandes ciblées, pas d'exploration
  inutile de tout le dépôt.

## 9. Première action recommandée pour Claude Code

1. Lis ce fichier en entier, puis `PASSATION.md`.
2. Vérifie l'état : `npm test` et `npx eslint src test` (backend),
   `npx tsc --noEmit` et `npm run lint` (mobile). Rapporte les sorties réelles.
3. Demande à Pédro la priorité (section 6).
4. Pour toute nouvelle fonctionnalité : plan d'abord, accord ensuite, code après.
