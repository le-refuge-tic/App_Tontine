# CONTEXTE DU PROJET TONTINE (état au 03/12/2026)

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

## 2. Dépôts et stack

| Projet | Dossier | Stack |
|---|---|---|
| Backend | `Tontine_App_Backend` | NestJS, TypeScript strict, TypeORM + PostgreSQL 18, préfixe `/api/v1`, Swagger sur `/api/docs` |
| Mobile | `tontine_mobile` | Expo Router (SDK 58), React Native, React Query, Reanimated 4 |

- Mobile : mode démo avec `EXPO_PUBLIC_MODE_DEMO=true`, mode réel sinon.
  `EXPO_PUBLIC_API_URL=http://<IP du PC>:3000/api/v1` (IP actuelle : `ipconfig`).
- Paiements : **FedaPay, environnement sandbox uniquement**.
- Dépôt GitHub : `le-refuge-tic/App_Tontine` (backend + mobile dans le même dépôt).
- Base locale : `tontine_dev` (PostgreSQL 18, service Windows). Identifiants dans
  le `.env` du backend (jamais dans Git).

### Lancer en local
- Backend : `cd Tontine_App_Backend && npm run start:dev` (port 3000).
- Mobile : `cd tontine_mobile && npx expo start --lan` puis Expo Go sur
  `exp://<IP du PC>:8081` (même Wi-Fi).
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

### Décisions de Pédro (03/12/2026) — PAS ENCORE CODÉES, plan à présenter d'abord
- **Fin de cycle** : 5 ou 2 jours avant la fin, demander au membre s'il veut
  commencer un nouveau cycle (remplace la génération automatique).
- **Plusieurs pays** (plan validé dans ses grandes lignes, détails ci-dessous) :
  pays de départ = zone FCFA ; le code ne doit **pas dépendre du FCFA** (devise
  portée par le pays) ; un pays a **plusieurs moyens de paiement** (ex. Bénin :
  MTN, Moov, Celtiis). Aujourd'hui le Bénin est codé en dur : téléphone (229,
  10 chiffres), fuseau `Africa/Porto-Novo` (jours, cycles, tâche de minuit,
  pénalité), FedaPay (`country: 'BJ'`, `XOF`), libellé « MTN Mobile Money ».
  Plan : table `pays` (code, nom, indicatif, longueur, fuseau, devise, actif) +
  table des moyens de paiement par pays, membre rattaché à un pays (existants →
  Bénin), `GET /pays` public, dates au fuseau du pays du membre, sélecteur de
  pays à l'inscription/connexion, formatage des montants selon la devise.

### Questions encore sans réponse de M. Roland (ne pas les trancher seul)
1. Récupération de compte (mot de passe / code de retrait oublié) : par SMS ou
   par un administrateur ? (En attendant, l'admin peut réinitialiser via
   `/admin/membres/:id/reinitialiser-...`.)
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
- Dernier compte : **275 tests**, 15 suites (`npm test`).
- Dernière migration : `1796100000000-JournalSuppressions` (toutes exécutées sur
  `tontine_dev`).

### Mobile
- Écrans : auth, onboarding (mise), accueil, cotiser (+ rattrapage), retirer
  (+ aperçu serveur), projets (liste, détail, nouveau, déposer, modifier,
  retirer), rapport, profil, notifications.
- Refonte UI/UX faite (mêmes couleurs) : composants communs (`EnTeteEcran`,
  `SectionTitre`, `Pastille`, `ChampMontant`, `PucesMontant`, `CarteApercuRetrait`,
  `EtatsPaiement`, `EtatsRetrait`, `ElementsRetrait`, `SquelettesContenu`),
  toasts et états d'erreur revus, squelettes en forme du contenu.
- Flux de retrait partagé : `src/hooks/useFluxRetrait.ts`.

## 6. À FAIRE (dans cet ordre conseillé)

1. **Plan « plusieurs pays »** (voir section 4) : le présenter en détail avant
   de coder (impact sur dates, téléphone, FedaPay, formatage des montants).
2. **Plan « fin de cycle »** (voir section 4) : le présenter avant de coder.
   (L'option A est codée.)
3. **FedaPay HTTP 400** (section 7) : quand Pédro pourra tester.
4. Tests manuels reportés : webhook simulé sur la cotisation (rapide ou bloqué
   par le double verrou pessimiste de `confirmer()` ?), retraits de cotisation
   et de projet de bout en bout.
5. Préparer la mise en ligne : hébergeur HTTPS (backend + base), profil EAS
   pointant vers l'URL réelle (aujourd'hui seul le profil `demo` existe).
6. Plus tard : tableau de bord admin (interface), notifications push, épargne
   obligatoire, prêts, `npx expo install --check` (quelques paquets Expo en retard).

### Dépendances : failles restantes (acceptées pour l'instant)
- Backend : 2 « high » dans `axios@0.28` utilisé par le **SDK FedaPay**
  (`fedapay@1.2.5`) — pas de correctif sans risquer de casser FedaPay.
- Mobile : 3 « moderate » (`minimatch` via Expo) — le correctif rétrograderait
  Expo 58 → 52. Ne concerne que les outils de développement.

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
- Diagnostic proposé : (1) logger le payload envoyé avant l'appel (sans numéro ni
  clé) ; (2) reproduire l'appel avec `curl.exe` vers
  `https://sandbox-api.fedapay.com/v1/transactions` pour lire le vrai message.
- La variable `msg` inutilisée du `catch` a déjà été retirée (nettoyage du lint).
  Une fois réglé : retirer le log du payload s'il a été ajouté.
- Ne jamais afficher une clé ou un vrai numéro de téléphone dans les logs ou le chat.

### Test local avec tunnel Cloudflare
- `cloudflared` n'est **pas installé** sur ce PC.
- Backend : `npm run start:dev` ; tunnel : `cloudflared tunnel --url http://localhost:3000`.
- L'adresse du tunnel **change à chaque lancement** : la recopier dans le webhook
  FedaPay sandbox (section Webhooks), avec le chemin complet (préfixe `/api/v1`).
- Pas de déploiement pour l'instant (choix de Pédro : tout en local).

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
