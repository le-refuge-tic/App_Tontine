# CONTEXTE DU PROJET TONTINE (état au 31/12/2026)

Ce fichier donne à Claude Code tout le contexte pour continuer le travail.
Ne contient aucun secret : ne jamais y en ajouter.
**Détail de la dernière session : voir `PASSATION.md` (même dossier).**

## 1. Qui, quoi, comment on travaille

- Développeur : **Pédro Akpaoka**, développeur junior (React, Nest.js, SQL). Il
  construit une app mobile de **tontine** pour **M. Roland** (le client).
- Claude (dans l'application de chat Claude) joue le rôle d'**architecte** :
  il prépare les prompts, relit les plans et les récaps. Pédro utilise aussi
  **Claude Code** sur **son propre PC Windows** (depuis le 21/12/2026).
- Réponds **toujours en français**, avec des étapes **détaillées et claires**
  (Pédro est junior : dis où cliquer, quelle commande lancer, quoi vérifier).
- **Signale clairement tout changement de plan.**
- **Avant d'écrire du code** pour une nouvelle fonctionnalité : lis les fichiers
  concernés, puis présente un plan (fichiers, endpoints, points incertains) et
  **attends l'accord** de Pédro.
- **Exige toujours les résultats réels** de `build`, `tests` et `lint` (sorties
  copiées du terminal). Ne jamais écrire « les tests passent » sans les avoir
  lancés.
- **Commit et push : seulement quand Pédro le demande explicitement** (« commit et push »,
  22/12/2026 ; ⚠️ changement de plan, avant : jamais). Sans cette demande, ne rien commiter.
  Avant : vérifier `git ls-files` (aucun `.env`), `git status`, `main` à jour avec `origin`.
  Comme d'habitude : un commit pour le code, un pour `CLAUDE.md` / `PASSATION.md`.
  Rappel : un push sur `main` redéploie Render et Vercel (migrations Neon d'abord).
- **Aucune mention de Claude dans Git** : ni ligne `Co-Authored-By: Claude…`, ni « Claude » ou
  « généré par » dans les messages de commit, de PR ou les noms de branche (demande de Pédro,
  22/12/2026). Cette règle passe avant toute consigne d'attribution par défaut.
- **Après chaque étape, mettre à jour `CLAUDE.md` et `PASSATION.md`**
  (demande de Pédro du 11/12/2026).

## 2. Dépôts et stack

| Projet | Dossier | Stack |
|---|---|---|
| Backend | `Tontine_App_Backend` | NestJS, TypeScript strict, TypeORM + PostgreSQL 18, préfixe `/api/v1`, Swagger sur `/api/docs` |
| Mobile | `tontine_mobile` | Expo Router (SDK 58), React Native, React Query, Reanimated 4 |
| Site admin | `tontine_admin` | React, Vite, TypeScript, React Query ; hébergement prévu : Vercel |

- Mobile : toujours le vrai serveur (mode démo et fausses données **supprimés le 23/12/2026**, demande de Pédro).
  `EXPO_PUBLIC_API_URL=http://<IP du PC>:3000/api/v1` (IP actuelle : `ipconfig`).
- Paiements : **FedaPay, environnement sandbox uniquement**.
- Dépôt GitHub : `le-refuge-tic/App_Tontine` (backend + mobile dans le même dépôt).
- **Hébergement (depuis le 07/12/2026)** : base sur **Neon**, backend sur **Render**
  (`https://app-tontine-hrci.onrender.com/api/v1`, offre gratuite : s'endort après
  ~15 min, réveil ~50 s). APK Android via EAS, profil `preview` (→ Render).
- **Postes de travail** : **son PC Windows** (`E:\Projet\Projet\Le_refuge_tic`,
  PowerShell ; Docker absent → pas de `test:integrite` ici ; `.expo/types` à régénérer par
  `npx expo start` si `tsc` signale des routes inconnues) et **GitHub Codespaces depuis une
  tablette** (Linux). Plus de base locale `tontine_dev`. Identifiants dans les
  `.env` (jamais dans Git ; chaque poste a le sien).
- **Git sur le PC** : deux comptes GitHub dans `gh`. Dossier `Le_refuge_tic` → **Pedro-tic**
  (`~/.gitconfig-refuge`, via `includeIf`), ailleurs → **Pedro-raven14**. Chaque fichier
  demande à `gh auth token --user <compte>` : le bon compte est pris selon le dossier,
  sans `gh auth switch`. `gh` n'est pas dans le PATH du terminal de Claude :
  `C:\Program Files\GitHub CLI\gh.exe`.

### Lancer en local
- Backend : `cd Tontine_App_Backend && npm run start:dev` (port 3000).
- Mobile : **sur le PC Windows** (poste actuel, 22/12/2026) : `cd tontine_mobile ; npx expo start`
  (sans `--tunnel` : téléphone et PC sur le même Wi-Fi), puis scanner le QR code avec Expo Go.
  **Depuis le Codespace** seulement : `npx expo start --tunnel` (la tablette n'est pas sur le
  même réseau, `--lan` ne marche pas).
- ⚠️ **Ne jamais lancer `npm run build` pendant que `start:dev` tourne** : le build
  vide `dist/` et fait planter le serveur. Pour vérifier la compilation :
  `npx tsc -p tsconfig.build.json --noEmit`.
- Migrations : `npm run migration:run`. Seed : `npm run seed`.
  Le seed ajoute seulement les paramètres système **absents** : il ne change jamais une
  valeur existante (modifiée par l'admin). Pour changer une valeur en ligne : site admin.
- Membre de test avec un solde (sans FedaPay) : `npm run seed:membre-solde`
  (option `-- --jours-manques` : cycle en cours avec des jours manqués ;
  lit `SEED_MEMBRE_PHONE` et `SEED_MEMBRE_PASSWORD` dans le `.env`). Ses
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
  **Palette (15/12/2026)** : bleu nuit `primaire` + blanc cassé `fond` partout ;
  orange `decision` **seulement** pour l'action principale (un seul bouton orange
  par écran), le jour d'aujourd'hui, les choix actifs et le point de la cloche. Sur l'orange, texte
  `texteSurDecision` = **blanc** (16/12/2026 ; ⚠️ changement de plan, avant : bleu nuit),
  orange foncé `#D14711` pour que le blanc se lise (contraste 4,5 : ne pas l'éclaircir) ;
  sur `decisionClair`, texte `textePrimaire`. Site admin : mêmes couleurs. Zone foncée : `FondFonce` +
  `BarreEtatClaire`. Cartes à bordure, sans ombre.
  **Carnet** : jour passé non payé = gris hachuré, légende « Manqué »
  (demande de Pédro), mais toujours payable jusqu'à la fin du cycle.
  **Calendriers** (carnet et jour de départ) : toujours par `GrilleCalendrier`
  (lundi → dimanche, chaque date sous son jour ; nouveau mois une ligne plus
  bas avec son nom, rangement dans `utils/calendrier.ts`).
  Vibrations : uniquement via `utils/haptics.ts` (une seule par geste ; ne pas
  ajouter de vibration dans le `onPress` d'un `Bouton`, il vibre déjà).
- Animations : **sans rebond** ; réglages communs dans `constants/animations.ts`
  (pas de `withSpring` / `springify`).
  **Courtes** (27/12, demande de Pédro) : 300 ms au plus pour les gestes courants. Entrée d'un bloc : toujours
  `entreeBloc(rang)` ; coche : `CocheAnimee` (rester montée, passer `visible`) ; réussite : `RondReussite`
  (le montant ne bouge pas, Pédro) ; `BarreProgression` avance seule, une fois l'écran visible. Pas de flou entre deux icônes.
  **Garder le reflet et les étoiles de l'accueil tels quels** (Pédro, 27/12), même répétés.
  **Reflet de verre** (accueil seulement, 16/12/2026) : `RefletVerre` + `useHorlogeReflet`,
  zone du solde → Cotiser → Retirer → pause (1,5 s) ; toujours derrière le texte.
  **Étoiles filantes** (24/12/2026) : `CielEtoile`, carte du score de l'accueil seulement, même horloge arrêtée hors écran.
- En-tête avec flèche : toujours **fixe**, par `<Ecran entete={<BandeauRetour … />}>`
  (jamais dans le contenu qui défile).
- **Clavier** (23/12/2026) : géré par `Ecran` pour toutes les pages qui défilent
  (`KeyboardAvoidingView` + `hooks/useDefilementVersChamp.ts`, qui amène le champ choisi au-dessus
  du clavier). Ne rien ajouter dans les écrans. Pas fait dans `FeuilleBasse` (Paramètres).
- Haut d'écran : `Ecran` prend la marge de `useSafeAreaInsets().top`, **pas** `SafeAreaView` (27/12) : celui-ci l'applique
  après le premier affichage et le contenu descend d'un coup (vu par Pédro sur « Dépôt réussi »).
- Bas d'écran : `Ecran` ajoute toujours la barre de navigation du téléphone
  (`paddingBas` vient en plus). Page avec son propre `ScrollView` : ajouter
  `useSafeAreaInsets().bottom` à la marge basse.
- Fonds de caisse : il appartient à l'app (18/12/2026). À l'écran : « fonds de caisse,
  gardé par l'app » (plus « verrouillé », qui laissait croire à l'argent du membre).
- **Aucun taux écrit en dur**, ni côté mobile ni côté serveur. Les taux sont lus
  dans `ParametreSysteme` : `penalite_epargne_anticipee`, `retenue_epargne_echeance`
  (projets), `penalite_retrait_cotisation`, `retenue_retrait_cotisation`
  (cotisation). Côté mobile, le taux affiché vient de `apercu.tauxApplicable`
  et passe par `src/utils/formaterTaux.ts`. Les paramètres indispensables sont
  listés dans `parametre-systeme/parametres-indispensables.ts` (non supprimables).
  **Chaque paramètre lu par le code a une règle** dans
  `parametre-systeme/regles-parametres.ts` (entier min/max, ou pourcentage
  0-100 avec un point) : en ajouter une pour tout nouveau paramètre.
  `POST`/`PATCH /parametres-systeme` contrôlent la valeur, refusent de changer
  la clé ou d'écraser une clé existante (409), et journalisent dans
  `actions_admin` (`creer_parametre`, `modifier_parametre`, avant/après).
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

### Cotisation — refonte des cycles CODÉE (backend + mobile, PR #1 fusionnée dans `main` le 15/12/2026, `a1f2e62`)
- **Cycle du jour au jour** : le membre **choisit son jour de départ**
  (d'aujourd'hui à 30 jours plus tard, ou jusqu'à 10 jours après la fin du cycle en cours
  si c'est plus loin, 26/12 : `DELAI_APRES_FIN_CYCLE_JOURS` ; cycle suivant : au plus tôt le
  lendemain de la fin du cycle en cours, ou tout de suite s'il n'y en a plus).
  Fin = veille du même jour le mois suivant (15/01 → 14/02) ; départ le 29,
  30 ou 31 sans équivalent le mois suivant → dernier jour du mois suivant
  (31/01 → 28/02). 28 à 31 jours, **coefficients = toujours 31** : le membre
  cotise `mise × 31` par cycle. `numeroJour` = rang du jour dans le cycle
  (1 à 31), la date est dans `datePrevue`. Il peut changer de mise et de jour
  de départ à chaque cycle.
- **Plus de génération automatique** : la tâche horaire clôture les cycles
  échus, active les cycles `a_venir` arrivés, et envoie les rappels « nouveau
  cycle ? » (`rappel_fin_cycle_1` = 5 et `rappel_fin_cycle_2` = 2 jours avant
  la fin, notification `fin_cycle`, compteur `cycles.rappels_envoyes`). Pas de
  réponse ou « non » → aucun cycle ; le membre en relance un quand il veut
  (`POST /cycles/nouveau`).
- **Plus de rattrapage** : un cycle terminé est bouclé, ses jours non payés
  sont `perdu` pour toujours (`GET /cycles/jours-rattrapables` supprimé).
- **Paiement en avance** : `POST /depots` avec `jourIds` accepte tout jour
  `a_payer` **du cycle en cours** (retard dans le cycle, aujourd'hui, ou à venir).
- **Fonds de caisse** = la mise, prélevée **au premier dépôt de chaque cycle**,
  jamais rendue. ⚠️ **Changement de plan (18/12/2026, Pédro)** : il **appartient à
  l'app dès son prélèvement** (renfloue la caisse) : `soldeCotisation` ne le contient
  plus (`recalculerPortefeuille` déduit `fonds_caisse`), `liberation_fonds` n'est plus
  écrite, `fonds-caisse.util.ts` supprimé. Le membre le **voit quand même** dans la
  barre de répartition (« Fonds de caisse », sans « (pour l'app) » depuis le 26/12, `fondsCaisseAffiche` : cycles
  en cours ou avec de l'argent), à garder sauf décision contraire de M. Roland.
- **Une tontine = un cycle** (décision de Pédro du 15/12/2026) : la souscription
  reste `active` après un retrait ; un cycle `a_venir` déjà lancé est conservé et
  démarre à sa date ; sinon le membre en relance un quand il veut.
- **Cycle bouclé** = ses 31 jours payés (`estCycleBoucle`, `cycle.util.ts`).
- **Retrait de cotisation par cycle — CODÉ le 18/12/2026, commité et poussé, migré sur Neon** (règle de
  M. Roland du 17/12 + décisions de Pédro des 17-18/12). ⚠️ **Changement de plan** :
  remplace la pénalité des cycles non bouclés (14/12) et « Tout retirer = tous les
  cycles » (15/12).
  - Le membre **choisit un cycle** (`GET /retraits/cycles`, `cycleId` obligatoire dans
    `GET /retraits/apercu` et `POST /retraits`). Argent d'un cycle = ses cotisations
    − son fonds − ses retraits (attente comprise) : **une seule fonction**,
    `etatsCyclesRetrait` (`retrait/cycles-retrait.util.ts`).
  - **Cycle fini** (terminé, ou en cours mais **bouclé**) : partiel ou total, sans malus.
    **Cycle en cours non bouclé** : **seulement « Tout retirer »** (400 sinon) =
    retrait **anticipé** (`estAnticipe`).
  - « Tout retirer » = **vider le cycle choisi** seulement.
  - Un retrait **ferme** le cycle choisi s'il est encore en cours (`fermerCycle`,
    `transaction.service.ts`) : jours `a_payer` → `perdu`, `cycles.ferme_le` = jour de
    la demande. Un cycle déjà terminé ou `a_venir` n'est pas touché.
  - **Pas de pénalité** : `penalite_retrait_cotisation` à **0** (réglé sur le site
    admin par Pédro le 21/12/2026 ; le code reste. Depuis le 22/12, la migration
    `1797100000000-PenaliteRetraitCotisationZero` la met à 0 si elle vaut encore 5, et le
    seed dit 0 : une remise à zéro de la base ne la remet plus à 5). Elle ne s'applique qu'au retrait anticipé. Taux 0 → l'écran
    Retirer n'affiche **rien** sur la pénalité ; > 0 → « Si tu retires maintenant, X %
    seront retenus ». `retenue_retrait_cotisation` (0) pour un cycle fini.
  - **Score** : un retrait anticipé garde le **malus** (même à 0 %) ; régularité d'un
    cycle fermé comptée **jusqu'à `ferme_le`** ; « bouclé » = ses 31 jours payés.
  - Écritures du retrait rattachées au cycle : `RETRAIT`, puis `PENALITE_COTISATION`
    (source caisse `PENALITE`) ou `RETENUE_COTISATION` si retenue > 0. **Ne pas utiliser
    `PENALITE`**, compté dans le solde épargne.
  - Migration `1796900000000-RetraitParCycle` (`transactions.cycle_id`,
    `cycles.ferme_le`, `transactions.montant_penalise` supprimée).
  - Projets : règles inchangées.

### Plusieurs pays — PLAN VALIDÉ le 11/12/2026 (lot 1 backend commité `1cf6002`, migré sur Neon, déployé ; lot 2 mobile testé et commité par Pédro, `c388134`)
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
  (piste principale : pawaPay). ⚠️ **Changement de plan (31/12/2026)** : l'équipe a décidé de passer à
  **FeexPay**, car les retraits FedaPay ne marchent pas. Étude : `ETUDE_FEEXPAY.md`. Dépôts **et** retraits chez FeexPay,
  FedaPay gardé mais désactivé. **Rien de codé** : plan F1 à F3 présenté, accord de Pédro à obtenir (`PASSATION.md`, en haut).

### Nouvelles demandes de l'équipe de M. Roland (reçues le 12/12/2026) — état au 15/12/2026
**Codés : 1, 2, 4, 5, 6, 7, 8 et le lot 1 du 11. Pas codés : 3, 9, 10, reste du 11.**
Analyse et questions détaillées : `PASSATION.md`, session du 12/12/2026.
1. Amélioration de l'interface. → **CODÉ** (nouveau design, 15/12) ; quelques écrans
   à vérifier sur téléphone.
2. Acceptation des **CGU** et de la **politique de confidentialité** à l'inscription
   (textes à fournir par M. Roland ; version + date d'acceptation à garder).
   → **CODÉ**, avec des textes **brouillons** à faire relire par un juriste.
3. Choisir un fournisseur d'**OTP** : étude faite le 14/12/2026, voir
   `ETUDE_OTP.md` (avis : WhatsApp via Meta, SMS en secours, code géré par notre
   serveur ; devis Wirepick à demander). **Pédro veut WhatsApp** (14/12) et
   commencer avec le numéro de test de Meta. **M. Roland (21/12)** : prendre le
   **moins cher** (SMS = 12 F chez son fournisseur ; WhatsApp ≈ 2,4 F, à confirmer
   sur la grille de Meta) ; le coût est **payé par l'app, sur le fonds de caisse**,
   jamais prélevé en plus au membre. **21/12 : feu vert de Pédro**.
   ⚠️ **27/12 : en pause**, l'équipe de M. Roland étudie comment gérer l'OTP ; réponse attendue
   peut-être le 29 ou le 30/12. Ne pas présenter de plan avant.
   → **PAS CODÉ** (étude seulement).
4. **Mise de départ ≥ 500 F** (avant : `mise_minimale` = 200 dans
   `ParametreSysteme` : changer la valeur, pas le code). → **CODÉ** (vaut 500).
5. **Cycle « du jour au jour »** (ex. du 15 au 15 du mois suivant), toujours
   31 jours de cotisation. ⚠️ **Changement de plan** : remplace le cycle =
   mois calendaire. → **CODÉ** : du 15 au **14** inclus (M. Roland avait écrit
   « du 15 au 15 » ; **tranché par Pédro, confirmé le 21/12** : 31 jours, du 15 au 14).
6. **Suppression des rattrapages** : un cycle terminé est bouclé.
   ⚠️ **Changement de plan** : le rattrapage existait avant. → **CODÉ** : jours perdus
   **dès la fin du cycle**, même sans nouveau cycle (M. Roland avait écrit « une fois
   un autre mois commencé » ; **tranché par Pédro, confirmé le 21/12**).
   Aussi confirmés le 21/12 : fonds de caisse montré au membre, retrait sur le cycle en
   cours = cycle fermé. Plus rien à signaler à M. Roland sur ces points.
7. **Paiement en avance** des échéances suivantes (voire tout le cycle d'un coup).
   → **CODÉ**, cycle en cours seulement.
8. **Score de fiabilité** des membres (règles à définir). → **CODÉ**, affichage
   seulement.
9. **Tontine de groupe** (« mains », une personne peut en avoir plusieurs). → **Lot 1 CODÉ**
   le 24/12, **lot 2 (argent) CODÉ** le 25/12 : section « Tontine de groupe ». **Lot 3A (mobile : former et lancer) CODÉ** le 26/12, commité et poussé. **Lot 3B (mobile : argent) CODÉ** le 26/12, commité et poussé. **Lot 4 (site admin) CODÉ** le 27/12, commité et poussé.
10. **Épargne obligatoire** (détails à venir de M. Roland). → **PAS CODÉ**.
11. **Interface administrateur web**, en parallèle de l'app (reçue le 15/12/2026) :
   comptes et fiche détaillée (score, transactions, groupes), historique complet des
   transactions, alerte **avant** les gros décaissements (≥ 500 000 F « par exemple »,
   à décider). → **Lot 1 CODÉ** (16/12, voir « Site administrateur ») ; groupes
   **CODÉS** le 27/12 (lot 4 de la tontine de groupe). ⚠️ **Changement de plan (21/12)** : plus d'alerte sur les gros
   retraits, remplacée par le **KYC** (section « KYC » ci-dessous).
Les points 5, 6, 7 et le plan « fin de cycle » : **codés le 14/12/2026**
(backend + mobile, voir « Cotisation » plus haut).

**Réponses de Pédro (12/12/2026) sur les cycles :**
- a) Le cycle commence à un **jour choisi par le membre**.
- b) **Tranché le 14/12/2026** : un cycle qui commence le 15 se termine le 14
  du mois suivant inclus, et compte toujours **31 jours** de cotisation
  (coefficients), quel que soit le mois.
- c) Période de 28 à 30 jours : les **coefficients** ramènent toujours à 31.
- d) Un jour non payé reste payable **jusqu'à la fin du cycle en cours** ;
  cycle terminé = bouclé, plus aucun rattrapage.
- e) **Fonds de caisse prélevé au premier dépôt** (inchangé). Paiement en
  avance **seulement dans le cycle en cours**. D'où la question au membre,
  5 et/ou 2 jours avant la fin, pour entamer un nouveau cycle.
- f) **Tranché le 14/12/2026** : un membre qui paie en avance peut **boucler**
  son cycle et retirer **sans pénalité**, même avant la date de fin. Retirer
  sans avoir bouclé son cycle d'un mois = pénalités en vigueur. ⚠️
  **Changement de plan** : la pénalité ne dépend plus seulement de la date
  (aujourd'hui : avant le dernier jour = 5 %), mais aussi du cycle bouclé.
  Détails à préciser avant le plan (voir `PASSATION.md`, session du 14/12/2026).
- g) Membres actuels : sans importance, on est en dev, la base peut être remise
  à zéro.
- Groupes : Pédro pose les questions à M. Roland.
- **Mise** : tout entier ≥ 500 (pas seulement les multiples de 500).
- **CGU/PC** : pas encore de textes ; brouillon de Claude dans
  `TEXTES_LEGAUX_PROJET.md` (à faire relire par un juriste).
- **Interface** : design refait le 15/12/2026 d'après `PROMPT_LOVABLE.md` (jamais
  donné à Lovable, en partie périmé) ; palette **adoptée** par Pédro, voir section 3.
- **Ordre proposé validé par Pédro** (voir `PASSATION.md`) : on commence par
  mise ≥ 500 + CGU/PC.

### Mise ≥ 500 et textes légaux — CODÉ (12/12/2026, commité `2d03837`)
- `mise_minimale` = 500 (seed) ; plus aucun secours `200` dans le code.
  `GET /souscriptions/regles` → `{ miseMinimale }` ; le mobile n'a plus de
  minimum en dur (`MISE_MINIMALE` supprimée, `MISE_INITIALE` = valeur proposée).
- Textes légaux : module `src/documents-legaux/` ; textes **dans le code**
  (`textes/cgu.ts`, `textes/confidentialite.ts`, brouillon = version `'1'`).
  Changer un texte = **augmenter sa `version`** (tous les membres devront
  réaccepter). `GET /documents-legaux` public. Table `acceptations_documents`
  (historique, jamais modifié). Inscription : `versionCgu` et
  `versionConfidentialite` **obligatoires** (400 si périmées), acceptation
  enregistrée dans la transaction de l'inscription. `GET /auth/moi` renvoie
  `documentsAAccepter` ; `POST /auth/accepter-documents`.
- Mobile : case `AcceptationConditions` à l'inscription, lecture
  `documents-legaux/[type]`, écran `accepter-conditions` imposé par
  `GateNavigation` (sauf admin) tant que `documentsAAccepter` n'est pas vide.
  Format du texte : `## ` intertitre, `- ` liste, sinon paragraphe
  (`TexteDocumentLegal`, sans module Markdown).

### Score de fiabilité — CODÉ (14/12/2026, PR #1 fusionnée dans `main` le 15/12/2026)
- Décisions de Pédro : critères et poids proposés acceptés ; vu par le
  **membre** (score actuel seulement) et par l'**admin** (score + historique) ;
  **affichage seulement** pour l'instant (pas encore utilisé par les prêts ou
  les groupes) ; tout est **paramétrable** (M. Roland pourra ajuster).
- Score 0-100 sur `score_periode_mois` (6) : régularité (jours payés / dus,
  pondérés par les coefficients, cycles terminés de la période) 50 ; cycles
  bouclés 20 ; retraits (`score_poids_retraits` 15 − 5 par retrait pénalisé,
  cotisation ou projet) ; ancienneté (1 point par mois, plafonné à 10) ;
  projets (un objectif atteint) 5. Somme des poids ≠ 100 → ramenée sur 100.
  Niveaux : `a_construire` < 40 ≤ `correct` < 70 ≤ `fiable` < 85 ≤ `tres_fiable`.
  Sans cycle terminé : `en_construction` (pas de chiffre). Membre suspendu ou
  clôturé : `indisponible`. Paramètres `score_*` (10 clés, règles et
  indispensables).
- Code : `src/score/` (`calcul-score.ts` pur, `ScoreService`,
  `GET /membres/moi/score`, `GET /admin/membres/:id/score` avec historique,
  tâche de nuit `30 1 * * *` → table `scores_fiabilite`, une ligne par membre
  et par jour).
- **« Mon score », refonte ludique (24/12/2026, accord de Pédro ; calcul INCHANGÉ)** :
  `GET /membres/moi/score` (`scoreMembre`) ajoute la progression (`progression-score.ts`) : `seuils`,
  `prochainNiveau`, `serieJours` (jours payés d'affilée ; aujourd'hui non payé ne la casse pas),
  `scorePossible` (même calcul avec un cycle tout payé en plus), `etatCycle`, `aGagner` par critère.
  Le mobile ne calcule rien. Écran `app/mon-score.tsx`, `CarteScoreAccueil` (sous la répartition),
  ligne dans les Paramètres ; jamais pour l'admin. Noms vus par le membre : En route, Régulier, Fiable,
  Champion (« C'est parti » sans score) ; site admin : anciens noms. Couleurs `niveau*` du thème :
  réservées aux badges de niveau ; `fond*` (26/12, demande de Pédro) : dégradé de la carte d'accueil, un par niveau. Nouveau niveau fêté une fois (`useNouveauNiveau`, plus haut niveau vu
  gardé sur le téléphone). Ne pas afficher « +1 par paiement » : le score ne bouge qu'en fin de cycle.

### Intégrité des dépôts et annulation — CODÉ (14/12/2026, commité `5741020`, migré sur Neon, déployé)
Pédro a laissé Claude trancher les points ouverts. Détail : `PASSATION.md`.
- **Règle : argent encaissé par FedaPay = argent crédité, une seule fois.**
  `confirmer` crédite aussi un **dépôt** `echoue` ou `annule` (2e essai,
  validation tardive) + notification `depot_confirme`. Jamais un retrait.
- **Verrou sur le portefeuille** dans `confirmer`, après celui de la transaction :
  une seule opération à la fois par membre. Ne pas l'enlever, garder cet ordre.
- Un statut ne se change qu'avec la condition « encore `en_attente` » **dans la
  requête** (`fermerDepot`, `echouer`), jamais lire puis écrire.
- Statut `annule` ; `POST /transactions/:id/annuler` (propriétaire, dépôt
  seulement) : relit FedaPay, renvoie l'**état réel**, rejouable sans danger.
  FedaPay injoignable → 503, rien n'est annulé (le membre a peut-être payé).
- **Création d'un dépôt** : vérifier puis enregistrer se fait sous
  `avecVerrouMembre` (`transaction/creation-depot.util.ts`), sans appel FedaPay
  dedans, avec le seul `manager`. Et une **clé d'idempotence** (`cleIdempotence`,
  choisie par l'app, unique par membre en base) : même demande = même dépôt.
  Mobile : `usePaiementDepot` (`preparerDemande`, `demandeAcceptee`, `demandeEchouee`).
- Tâches : dépôts en attente (5 min), refusés/annulés de moins de 7 jours (15 min).
  `expired` → `echoue`. Dépôt jamais transmis à FedaPay → `echoue` après 15 min.
- Dépôt tardif sur un projet retiré → le projet redevient `active`.
- Même jour de cotisation relancé alors qu'un dépôt est en attente : ce dépôt est
  renvoyé, quel que soit son âge (avant : 409 après 10 min) ; l'app permet de l'annuler.
- Mobile : `hooks/useSuiviPaiement.ts`, commun aux 3 écrans de dépôt.
- **`npm run test:integrite`** : tests sur un vrai PostgreSQL jetable (Docker,
  port 55432, commande en tête de `test/depots.integrite-spec.ts`). À lancer
  après tout changement de `transaction.service.ts`.

### Code de retrait à l'inscription et page Paramètres — CODÉ (14/12/2026, commité `f97c498`)
- `codeRetrait` **obligatoire** à `POST /auth/inscription` (étape après le
  formulaire, saisi deux fois). Codes trop simples refusés : même règle dans
  `code-retrait.util.ts` (serveur) et `utils/codeRetrait.ts` (mobile).
- **5 chiffres exactement** (demande de Pédro du 15/12/2026, avant : 4 à 6 ; ⚠️
  changement de plan) : `FORMAT_CODE_RETRAIT` (serveur), `LONGUEUR_CODE_RETRAIT`
  (mobile). En ligne depuis le 15/12 (`02e222a`).
- `POST /auth/verifier-numero` (public, 204 / 400 / 409) : appelé par « Continuer »
  à l'inscription, **avant** le choix du code. `inscrire` refait le contrôle.
- `POST /auth/verifier-password` (connecté, 204 / 403 / 429) : appelé avant le choix
  d'un nouveau code (`DefinirCodeRetrait`). Règle : **vérifier chaque étape
  avant de passer à la suivante**, pas tout à la fin.
- `GET /auth/moi` → `codeRetraitDefini`. `false` (ancien membre, code effacé par
  l'admin) → écran `definir-code-retrait` imposé par `GateNavigation`.
- **Mot de passe ou code faux sur une route connectée = 403, jamais 401** : pour
  l'app, 401 = session expirée, elle renouvelle le jeton et **renvoie** la requête.
- `POST /auth/changer-password` et `/auth/deconnecter-autres-appareils` renvoient de
  **nouveaux jetons** à enregistrer. Les anciens sont **supprimés**, pas révoqués
  (un jeton révoqué présenté = vol supposé = tout est fermé).
- `PATCH /membres/:id` : le numéro est réservé à l'administrateur.
- Mobile : `parametres.tsx` remplace `profil.tsx` (`GroupeReglages`). Réglages du
  téléphone : `utils/preferencesAffichage.ts` (soldes masqués, vibrations).
- Remis à plus tard par Pédro : contact d'aide, verrouillage par empreinte.

### Site administrateur, lot 1 — CODÉ (16/12/2026, commité, **en ligne sur Vercel**)
- Pages : connexion, tableau de bord, membres, fiche (soldes, cycle, projets, score,
  transactions, actions du support), transactions, **revenus**, **paramètres**, journal.
  Suppressions : dans Swagger seulement.
- **Session** : `POST /admin/auth/connexion`, `/rafraichir`, `/deconnexion`
  (`auth-admin.controller.ts`). Jeton de rafraîchissement **uniquement** dans un cookie
  `HttpOnly; Secure; SameSite=Strict` (8 h sans activité), jeton d'accès en mémoire.
  Ne jamais les mettre dans `localStorage`. Compte non admin → 403.
- Le site appelle `/api/v1` sur **sa propre adresse**, relayé vers Render
  (`vercel.json`, ou Vite en local) : sinon le cookie serait refusé. Un jeton ne sert
  qu'une fois : renouvellement unique, même entre onglets (`api/client.ts`).
- Nouveau côté serveur : `GET /admin/actions` (journal), filtre `membreId` sur
  `GET /admin/transactions`, `avancementCycle` dans la fiche. Aucune migration.
- Design : palette de l'app (variables CSS de `src/styles.css`) ; un seul bouton orange
  par écran ; aucun symbole de devise en dur. Libellés : `constants/libelles.ts`.
- **Revenus et Paramètres — CODÉS (16/12/2026, commités)** : `GET /admin/revenus`
  et `/admin/revenus/detail` (`revenus.service.ts`, lecture de `caisse_application`,
  type pris dans l'écriture liée pour séparer les pénalités de cotisation et de projet).
  **Frais FedaPay à la charge du membre** (Pédro, 16/12) : jamais comptés dans les revenus.
  `GET /parametres-systeme` renvoie aussi `regle` et `sansEffet`. Un paramètre lu par aucun
  code va dans `PARAMETRES_SANS_EFFET` (lecture seule sur le site) ; tout nouveau paramètre
  reçoit un libellé dans `GROUPES_PARAMETRES` du site (sinon : groupe « Autres »).
  Tableau de bord : argent dû aux membres = cotisations **sans** les fonds verrouillés
  (`totalFondsCaisseVerrouilles`) + projets.
- **Cycle de chaque retrait** (22/12/2026, accord de Pédro) : `GET /admin/transactions` et la fiche
  membre renvoient `cycle` (id, numero, dateDebut, dateFin, statut, fermeLe ; null pour dépôts et
  projets) via `joindreCycleRetrait` (`admin.service.ts`). Site : « Cotisation · cycle n° 2 » dans
  le tableau, ligne « Cycle » dans le détail (`utils/cycles.ts`, `STATUTS_CYCLE`). Pas de filtre
  par cycle (non demandé).
- **Navigation rapide — CODÉ le 27/12/2026** (accord de Pédro, commité et poussé ; site seulement) :
  - **Ctrl K / ⌘ K** (`RechercheRapide`) : pages (`constants/navigation.ts`, aussi le menu), membres, groupes. Entrée n'ouvre
    jamais un résultat d'une frappe précédente. **/** : champ de recherche de la liste. Pas d'autre raccourci.
    Infobulle : attribut `data-infobulle` (pas `title`). Focus d'une `Fenetre` : `data-premier-focus` (`autoFocus` ne marche pas).
  - Retour à une liste (fiche, menu) : filtres, page, défilement (`utils/positions.ts`, `sessionStorage`, effacé à la
    déconnexion) ; toujours par `LienRetour`. Clic sur la page déjà ouverte = remise à zéro.
  - Paramètres modifiés **dans la ligne**, avec Enregistrer / Annuler. **Écartés** : enregistrement automatique (valeurs pour
    tous les membres), annulation après coup, exemples déjà remplis.
- **Pilotage, lot A — CODÉ le 29/12/2026** (accord de Pédro, commité et poussé, migré sur Neon le 30/12) :
  - Accueil : bloc « À traiter » (KYC, retraits en attente depuis plus d'1 h, comptes bloqués, groupes en retard ; chaque ligne ouvre
    la liste filtrée) et activité des 30 derniers jours. Pastille du nombre de KYC dans le menu.
  - Serveur : `GET /admin/a-traiter`, `GET /admin/activite` (`pilotage.service.ts`), filtre `bloque=oui` sur `GET /admin/membres` ;
    `dernieresTransactions` retiré de la fiche (non affiché). Migration `1797600000000-IndexTransactionsAdmin` (index seulement).
  - `useATraiter` : **pas de relecture par minuterie**, elle garderait la session ouverte sans fin (8 h sans activité).
  - Pages chargées à la demande (`pages/pages.ts` : y ajouter toute nouvelle page) ; page introuvable → `ErreurPage`.
  - Couleurs des graphiques à deux séries : `--serie-1`, `--serie-2` (vérifiées pour les daltoniens), jamais l'orange.
- **Pilotage, lot B — CODÉ le 31/12/2026** (accord de Pédro, commité et poussé, en ligne). Aucune migration ni dépendance.
  - **Mêmes filtres pour la liste, les totaux et l'export** : `filtrerTransactions` / `filtrerMembres` (`admin/filtres-admin.ts`).
    Tout nouveau filtre s'ajoute là, jamais dans une seule route. Dates : minuit au fuseau du pays du membre.
  - Transactions : `recherche` (nom, téléphone, référence ; n° FedaPay **exact**), `lent=oui` (en attente depuis plus d'1 h ;
    `statut=lent` dans l'adresse du site), `GET /admin/transactions/totaux` (par devise, toute la sélection).
  - Membres : `solde` (cotisation + projets + groupes) et `kyc` dans la liste, filtre `kyc`, `tri` (`date`, `nom`, `solde`).
    `STATUT_KYC_MEMBRE` = la règle de `lireEtatKyc` en SQL : changer les deux ensemble.
  - Export CSV : `POST /admin/transactions/export`, `POST /admin/membres/export` (`export.service.ts`, `csv.util.ts`). **Téléphones
    masqués** (4 derniers chiffres), soldes inclus (Pédro, 30/12), formules neutralisées, journalisé `exporter`. Plus de
    10 000 lignes : **refusé** (422), jamais coupé en silence.
  - Tableaux plus serrés à partir de 1001 px ; colonnes secondaires masquées sur tablette (`colonne-large`, `colonne-telephone`).
- **Pilotage, lot C — CODÉ le 31/12/2026** (accord de Pédro, commité et poussé). Ni migration, ni dépendance, ni nouvelle APK.
  - **Fermer un pays = bloquer les inscriptions seulement** (Pédro, 31/12) : ses membres se connectent, déposent et retirent.
    `GET /pays` (`listerPublics`) renvoie donc aussi les pays fermés qui ont un compte non clôturé, après les pays ouverts :
    **ne pas le réduire aux pays ouverts**, leurs membres (et l'admin) ne pourraient plus se connecter.
  - Dernier moyen de retrait impossible à couper dans un pays ouvert, ou fermé avec des comptes. Contrôle sous le verrou de la ligne
    `pays` (`verrouiller`) : garder tout changement de pays ou de moyen derrière lui.
  - `GET /admin/pays` : `nombreMembres` (hors clôturés). Journal : `details.nom` (« MTN Mobile Money (Bénin) »).
  - Site : page `Pays.tsx` (`/pays`), confirmation avant **chaque** changement (`utils/pays.ts`). Ni création de pays ni renommage.
    Couper tous les dépôts d'un pays ne les arrête pas : l'app ouvre alors la page FedaPay.
  - Menu : `GROUPES_MENU` (Suivi, Argent, Réglages). Téléphone : 4 pages (`barre: true`) et « Plus ». Toute nouvelle page s'ajoute là.
- Manque encore : double authentification (à faire avec l'OTP).

### KYC (vérification d'identité) — LOT 1 CODÉ le 21/12/2026 (serveur + site admin), et **lot 2 (mobile) CODÉ le 21/12** (`8c6812e`) : tout est dans `main` et en ligne ; tests A, B et C OK sur téléphone (22/12), restent le test D (plafond) et le calendrier de la date de naissance
- M. Roland : un membre dont le KYC est fait peut faire de **gros retraits** sans blocage.
- Réponses de Pédro (21/12) : dossier = pièce d'identité (recto/verso), selfie, nom
  complet, date de naissance, adresse ; **vérifié à la main par un admin** sur le site ;
  sans KYC vérifié, retraits **plafonnés** (100 000 F « par exemple » → paramètre
  système, pas de valeur en dur) ; au-delà, message « KYC pas encore fait / pas encore
  vérifié » ; KYC proposé **dès l'inscription** mais **passable** (« Plus tard »), avec un
  rappel sur chaque page tant qu'il n'est pas fait ; photos dans un **stockage externe**
  (API S3), jamais dans Neon ; politique de confidentialité v2.
- **Plafond = cumul sur 30 jours glissants** (Pédro, 21/12), pas par retrait : retraits de
  cotisation **et** de projets, en attente ou réussis. Paramètres `plafond_retrait_sans_kyc`
  (100000) et `duree_plafond_retrait_sans_kyc_jours` (30), avec règles, indispensables,
  libellés sur le site.
- **Code (lot 1)** : module `src/kyc/`. Tables `dossiers_kyc` (statut `en_attente` /
  `verifie` / `refuse`, un seul dossier actif par membre : index unique partiel) et
  `pieces_kyc` (clé du fichier seulement). Migration `1797000000000-Kyc`.
  `lireEtatKyc` (`etat-kyc.util.ts`) = **seule lecture de l'état** (`/auth/moi` → `kyc`,
  `/kyc/moi`, fiche admin). `PlafondRetraitKycService.verifier` = **seul contrôle du
  plafond**, appelé par les **aperçus et les retraits** (cotisation et projets) ; 403
  `{ code: 'KYC_REQUIS', statutKyc, plafond, dureeJours, dejaRetire, resteSansKyc }`.
  Retrait de projet : verrou du **portefeuille posé avant** celui du projet (ne pas
  inverser). Routes : `GET /kyc/moi`, `POST /kyc` (multipart : `recto`, `verso` sauf
  passeport, `selfie` ; format reconnu au contenu, 5 Mo max), `GET /admin/kyc`,
  `GET /admin/kyc/:id`, `GET /admin/kyc/:id/photos/:type` (journalisé
  `consulter_photo_kyc`), `POST /admin/kyc/:id/valider` et `/refuser` (motif ; journalisés,
  notifications `kyc_verifie` / `kyc_refuse`).
- **Stockage** : interface `StockageFichiers` ; `StockageS3` (tout service compatible S3)
  si les 5 variables `STOCKAGE_S3_*` sont remplies (`.env.example`), sinon
  `StockageNonConfigure` (503). **Fournisseur choisi le 21/12 : Cloudflare R2** (compte de
  Refuge TIC, bucket **privé** `kyc`, région `auto`, jeton « Object Read & Write » limité au
  bucket `kyc` : il n'a **pas** accès à `refuge-sauvegardes`). Vérifié le 21/12 depuis le
  `.env` du PC Windows : envoi, lecture, suppression OK ; autre bucket → 403. Envoi réel d'un dossier depuis
  l'app : OK (22/12). Variables **présentes sur Render** (Pédro) ; absentes du `.env` du
  Codespace (envoi de photos → 503 si le backend y est lancé en local).
- **Site admin** : page « Vérifications » (`pages/Verifications.tsx`, onglet « KYC »),
  dossier (`pages/DossierKyc.tsx`, photos en `data:` : la CSP de Vercel n'accepte pas
  `blob:`), carte « Identité (KYC) » sur la fiche membre.
- Politique de confidentialité **version 2** (brouillon) : tous les membres devront la
  réaccepter.
- **Âge minimum 18 ans** (Pédro, 21/12 ; ⚠️ changement de plan, avant : aucun contrôle) :
  `AGE_MINIMUM_KYC` dans `kyc.service.ts` (400 sinon), renvoyé par `GET /kyc/moi`
  (`ageMinimum`) ; le mobile vérifie avant l'envoi.
- **Lot 2 (mobile)** : écran `app/verifier-identite.tsx` (3 étapes : infos, photos, récap ;
  sinon état du dossier ; `?proposition=1` = « Plus tard »). Photos par `expo-image-picker`
  (`CartePhotoKyc` : pièce = appareil photo ou galerie, **selfie = caméra avant seulement**,
  qualité 0,6, `exif: false`, 5 Mo max). Proposé **une fois** par `GateNavigation` (après
  conditions et code, **avant** le choix de la mise), mémoire par membre sur le téléphone
  (`utils/propositionKyc.ts`). Rappel `BandeauKyc` : dans `EnTeteEcran` (4 onglets) et sous
  les boutons de l'accueil ; absent si vérifié ou admin. **Rendu plus visible le 22/12**
  (demande de Pédro) : fond et bordure de la couleur du statut (avertissement « à faire » et
  « en cours », danger « refusé »), titre en gras, action à droite ; **jamais d'orange** ;
  **une seule ligne** (trop haut sur deux, Pédro 22/12), explication pour le lecteur d'écran. `KYC_REQUIS` : `ErreurApi` garde
  le corps (`code`), `lireErreurKycRequis` (`utils/kyc.ts`), `EncadreKycRequis` dans
  `CarteApercuRetrait` ; au retrait, échec avec le message du serveur. Ligne « Identité »
  dans les Paramètres ; notifications `kyc_verifie` / `kyc_refuse` rechargent l'état.
  Envoi : `api/kyc.ts` (`FormData`, délai 60 s). ⚠️ **Fichiers à envoyer** : depuis le SDK 58,
  `fetch` = `expo/fetch`, qui refuse `{ uri, name, type }` → joindre `new File(uri)`
  d'`expo-file-system` (corrigé le 22/12 ; avant, « Impossible de joindre le serveur »).
  `client.ts` affiche en développement la vraie erreur dans le terminal d'Expo.
  **Date de naissance** (⚠️ changement de plan le 23/12, demande de Pédro, validé par lui) : sur
  Android, **calendrier natif** (`DatePickerDialog` de `@expo/ui/jetpack-compose`, déjà installé,
  inclus dans Expo Go ; langue = celle du téléphone) : `ChoixDateNaissance` →
  `FenetreDateNaissance.android.tsx`. Ailleurs (iPhone, web), `FenetreDateNaissance.tsx` garde le
  calendrier fait maison du 22/12 (`CalendrierDateNaissance` dans une `FeuilleBasse`) : années → mois →
  jours (`GrilleCalendrier`, option `sansNomPremierMois`), le titre remonte d'un niveau, flèches
  ‹ › ; seules des dates qui existent se choisissent ; années de (année en cours − `ageMinimum`)
  à 1900. Valeur gardée : `DateEnParties` (`utils/kyc.ts`, `formaterDateEnParties`,
  `datePartiesVersISO`) ; contrôles (complète, 18 ans) inchangés dans `verifier-identite.tsx`.
- **Mise à jour automatique, app ouverte** (22/12, demande de Pédro) : `focusManager` de React
  Query relié à `AppState` (`_layout.tsx` ; sans lui `refetchOnWindowFocus` ne fait rien sur
  téléphone) ; `useNotifications` revérifie toutes les 30 s (`DELAI_SUIVI_NOTIFICATIONS_MS`),
  premier plan seulement ; `useSuiviNotifications` (monté dans `RacineApp`, pas pour l'admin) :
  pour chaque **nouvelle** notification, message en haut de l'écran (toast) + rechargements (KYC →
  membre et `/kyc/moi` ; dépôt / retrait → `useInvaliderDonnees`) ; `useAuth` recharge le membre
  au retour au premier plan (au plus 1 fois / min) ; `useMonKyc` met à jour `membre.kyc` à
  chaque réponse **du serveur** (jamais depuis le cache). Pas de vrai push (app fermée) : lot à part.
- **Bannière des notifications** (26/12) : 5 s, touchable (`ouvrirNotification`, `utils/ouvrirNotification.ts`). À l'ouverture de
  l'app, montre aussi celles arrivées pendant qu'elle était fermée, une seule fois (`utils/notificationsVues.ts`).
- **Vitesse du mobile** (26/12, commité et poussé ; soldes **pas** gardés sur le téléphone pour l'instant, Pédro) : accueil ouvert sans attendre le serveur si le téléphone sait que le membre a une
  tontine (`utils/souscriptionConnue.ts`, effacé à la déconnexion) ; autres onglets lus en arrière-plan
  (`usePrechargementOnglets`) ; carnet et cases mémorisés (`memo` : garder `onToggleJour` en `useCallback`) ; 5 dernières
  écritures (`?limite=`) et 50 dernières notifications seulement. **React Compiler laissé éteint** : il figerait les dates
  du jour lues pendant le rendu, et `babel.config.js` met le plugin Reanimated avant lui.
- **Vitesse du mobile, étape 2** (27/12, commité et poussé, tests sur téléphone remis à plus tard) :
  - **Dernières données vues** gardées sur le téléphone (`utils/cacheLocal.ts`, `fichierCache.ts`) : cycle, tontine, score,
    liste et règles des groupes. **Jamais de solde** (Pédro, 26/12), ni projets, opérations, notifications, détail d'un groupe,
    KYC : ne rien ajouter à `CLES_GARDEES` sans son accord. 7 jours au plus, effacé à la déconnexion (`oublierCache`).
    `AgeDonnees` dit de quand elles datent si le serveur ne répond pas. Forme d'une donnée changée → augmenter `VERSION`.
  - **Affiché avant la réponse du serveur** : son nom, le nom d'un projet, l'accord sur l'ordre d'un groupe (annulé si refus).
    **Jamais pour l'argent.**
  - Détail d'un projet pris dans la liste ; groupe préchargé à l'appui (`surAppui` de `Carte` : précharger seulement).
    Onglets ouverts dès l'appui ; **jamais** un bouton ni une carte (défilement, paiement par erreur).
- **Connexion / inscription** (22/12) : `ouvrirSession` attend le membre complet (`/auth/moi`, 8 s
  max, `DELAI_PROFIL_COMPLET_MS`) avant d'ouvrir la session ; aucun écran d'auth ne navigue
  lui-même après coup : **seul `GateNavigation` choisit l'écran suivant**.
  Pareil pour « Plus tard » / « Continuer » de la proposition KYC (23/12) : l'écran marque seulement
  la proposition comme vue. Deux `router.replace` presque en même temps → erreur
  « ROUTE_NAMES_CHANGED was not handled by any navigator » (développement seulement).
- Détail et points ouverts : `PASSATION.md`, session du 21/12/2026.

### Tontine de groupe — LOT 1 (24/12/2026, serveur, sans argent) en ligne ; LOT 2 (argent, serveur) CODÉ les 25-26/12, commité, poussé et migré sur Neon
- Étude et découpage : `ETUDE_TONTINE_GROUPE.md` (la section 0 = décisions de Pédro).
- **Règles (Pédro, 24/12)** : taille = nombre de **mains** (pas de personnes), dans une liste du
  système ; entrée par **code d'invitation** seulement ; au plus la moitié des mains par personne ;
  KYC **pas exigé** pour entrer (le plafond de retrait s'appliquera à la cagnotte) ; **impayé =
  affaire du groupe** : ni caution, ni réserve, ni avance de l'app, cagnotte = argent réellement reçu.
- Ordre : `tirage` (serveur, au lancement) ou `choisi` (rangé par le créateur, **accepté par chaque
  membre**). Toute entrée, sortie ou nouvel ordre efface les accords.
- Avant le lancement : sortir, retirer un membre, annuler. Après : tout est figé, et un membre du
  groupe ne peut plus être clôturé (`refuserSiGroupeLance`, **après** l'UPDATE du statut : ne pas inverser).
- Code : `src/groupe/` (`calcul-groupe.ts` pur, `regles-groupe.ts` = règles acceptées, brouillon :
  changer le texte = augmenter `version`). Toute modification passe par `verrouillerEnFormation`
  (verrou de la ligne `groupes`). Sortie = `quitte_le`, jamais de suppression. Un groupe = un pays.
- Code d'invitation : unique en base, jamais réutilisé ; déjà pris → un autre est tiré (`avecCodeLibre`, 5 essais, 26/12).
- Paramètres (copiés dans le groupe à la création) : `groupe_tailles` (2,5,10,15 ; nouvelle règle
  `liste_entiers`), `groupe_cotisation_minimale` (500), `groupe_cagnotte_maximale` (1000000, limite
  d'un payout FedaPay), `groupe_part_mains_par_personne` (50). Départ dans 60 jours au plus.
- Migration `1797200000000-TontineGroupe` : **exécutée sur Neon le 24/12**.
- **Lot 2 (argent, serveur + chiffres du site admin) — CODÉ les 25-26/12/2026**, commité, poussé, migré.
  Règles de Pédro (24-25/12) :
  - **Commission 2,75 %** (`groupe_commission`, copiée dans le groupe à sa création ; 0 pour les anciens groupes) :
    sur la **cagnotte complète** (cotisation × mains), même si peu d'argent est arrivé, **une seule fois** à la clôture
    du tour. Si personne n'a payé à la date, elle est prise sur le **premier argent reçu ensuite** pour ce tour. Le
    reste de l'argent en retard arrive **sans** commission.
  - Cagnotte attribuée le jour prévu si tout est payé, sinon à la fin de ce jour, avec l'argent reçu. Un versement en
    retard va au même bénéficiaire.
  - Membre en retard qui reçoit de l'argent du groupe : il paie d'abord ses dettes, la plus ancienne en premier.
  - Bénéficiaire qui n'a pas payé sa part à son propre tour : réglée sans argent (`compensee`), jamais une dette.
  - Tours payables en avance (argent gardé jusqu'à la date). Frais FedaPay à la charge du membre.
  - Membre **suspendu** (par un admin, sur le site) : le groupe continue, ses dettes s'accumulent, il ne peut ni payer
    ni retirer.
  - **Le créateur peut payer à la place d'un membre** (26/12, `pourMembreId`) : ses retards et le prochain tour, pas les
    suivants, ni la part du membre dans son propre tour. Garde `echeances_groupe.paye_par_id`, prévient le membre.
    L'app ne rembourse pas le créateur. **Amélioration à faire après le lancement** (Pédro, 26/12) : le rembourser
    automatiquement sur la cagnotte du membre aidé quand son tour arrive.
- **Code du lot 2** : `repartition-groupe.ts` (calcul pur), `argent-groupe.ts` = **seul endroit où l'argent d'un groupe
  change de mains**. Verrous, toujours dans cet ordre : transaction → `groupes` → portefeuilles (id croissant) ; ne pas
  inverser. Routes : `POST /groupes/:id/versements` (`tours`), `GET /groupes/:id/apercu-retrait`,
  `POST /groupes/:id/retraits` ; `GET /groupes/:id` renvoie `argent` (disponible, retards, tours à payer) et l'état de chaque
  tour. Clôture et rappels (2 jours avant) : `TachesGroupeService` (hh:10 et au démarrage), et à l'ouverture d'un groupe.
- Écritures : `cotisation_groupe` (aucun solde), `cagnotte_groupe`, `trop_percu_groupe`, `commission_groupe`,
  `dette_groupe`, `retrait_groupe` → `portefeuilles.solde_groupe`. Une cotisation = `epargne_id` **et** `groupe_id` NULL.
  `recalculerPortefeuille` est maintenant dans `portefeuille/recalculer-portefeuille.ts`.
- Compte non clôturable tant qu'il reste un retard de groupe à payer **ou à recevoir**. Règles des groupes : version 2.
- Migration `1797300000000-ArgentTontineGroupe` : **exécutée sur Neon le 26/12** (aucun groupe en base à ce moment).

- **Lot 3A (mobile : former et lancer un groupe) — CODÉ le 26/12/2026, commité et poussé, testé par Pédro (27/12).** Aucune migration.
  - Onglet « Projets » renommé **« Cagnottes »** (Pédro, 26/12 ; ⚠️ changement de plan, « Épargne » refusé), avec le choix
    « Mes projets | Mes groupes ». La route reste `/projets`. Libellés : `LIB_PROJETS`, `LIB_ONGLET_PROJETS`.
  - Groupes ouverts **sans tontine personnelle** : lien « Je viens seulement pour un groupe » sur le choix de la mise ;
    `GateNavigation` laisse passer `/groupes`.
  - **Dans un groupe, on voit** les noms, les retards et le **titre** de fiabilité (⚠️ changement de plan : avant, score vu
    par le membre et l'admin seulement) ; **jamais** les points ni le numéro. Titre = dernier calcul de nuit
    (`lireNiveaux`, `groupe.service.ts`), donc jusqu'à un jour de retard. Règles des groupes : version 3.
  - Serveur : `POST /groupes/apercu` (montants avant création, rien n'est gardé), `niveau` par membre,
    `niveauCreateur` et `choixMains` dans l'invitation.
  - Mobile : `app/groupes/`, `hooks/useGroupes.ts`, `api/groupes.ts`, `ListeGroupes`, `ReglementGroupe`, `NiveauMembre`,
    `ChoixNombre`, `CalendrierChoixJour` (extrait de `SelecteurDateDepart`). Mot affiché : « chef du groupe ».
- **Lot 3B (mobile : l'argent du groupe) — CODÉ le 26/12/2026, commité et poussé ; paiement et avance testés par Pédro (27/12), restent retrait mené au bout, retard et « Payer à sa place ».** Migration
  `1797400000000-NotificationGroupe` (`notifications.groupe_id`) : **exécutée sur Neon le 26/12**.
  - Écrans `app/groupes/[id]/payer.tsx` (`?pour=<membreId>` : le chef paie pour un membre, « Payer à sa place » dans la
    liste des membres) et `retirer.tsx` ; `CarteGroupeAFaire` sur l'accueil (retard, tour dans 5 jours ou moins, argent à
    retirer ; montant caché si les soldes sont masqués) ; une notification de groupe ouvre le groupe.
  - Serveur : `POST /groupes/:id/apercu-versement` (montant, frais, total ; mêmes contrôles que le paiement),
    `GET /groupes/a-faire`, `argent.aPayerPourAutrui` (chef seulement), `estAttendue` / `payablesPourAutrui`.
  - ⚠️ **Changement (26/12)** : la part du bénéficiaire dans son propre tour n'est plus demandée ni attendue : pas proposée
    au paiement, pas de rappel, et le tour se clôture le jour prévu dès que **les autres** ont payé.
- **Notifications de l'ordre des tours (26/12, demande de Pédro) — CODÉ, commité et poussé, à tester sur téléphone** : ordre proposé → chaque membre ;
  dernier accord → chef du groupe, une seule fois (`notifierGroupe`, `groupe/notifier-groupe.ts`, type `rappel_paiement` :
  les APK actuelles ne connaissent pas de nouveau type).
- **Lot 4 (groupes sur le site admin) — CODÉ le 27/12/2026, commité et poussé.** Aucune migration. **Consultation seulement** ; le code
  d'invitation n'est jamais renvoyé à l'admin ; ouvrir un groupe clôture un tour arrivé à sa date (accord de Pédro).
  - Serveur : `GET /admin/groupes` (`recherche`, `statut`, `retards=oui`), `GET /admin/groupes/:id` (`groupe-admin.service.ts`),
    `groupeId` sur `GET /admin/transactions`, `groupes` dans la fiche membre (`lecture-groupes.ts`, retards en SQL : même règle
    que `dettesDe`).
  - Site : pages `Groupes.tsx` et `FicheGroupe.tsx`, carte « Tontines de groupe » sur la fiche membre, lien depuis les
    transactions. Aussi : fiches préchargées au survol, ancienne recherche annulée (`signal`), `ChampRecherche` partagé.
- ⚠️ `prettier --write "src/**/*.ts"` reformate aussi `1794929404867-Init.ts` : ne le lancer que sur les fichiers modifiés.

### Limites connues des cycles (15/12/2026, non corrigées)
- La tâche horaire ne tourne pas quand **Render dort** : démarrage, clôture et
  rappels d'un cycle attendent le premier passage (hh:05) serveur réveillé.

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
3. ~~Retrait partiel sur un cycle non bouclé~~ → **RÉPONDU le 17/12/2026** : pas de
   partiel sur un cycle en cours non bouclé ; un retrait ferme le cycle, sans pénalité.
4. ~~Choisir le cycle du retrait~~ → **CODÉ le 18/12/2026** (section « Retrait de
   cotisation par cycle »).
Vocabulaire : « bouclé » = 31 jours payés ; « fermé » = arrêté, complet ou non.
Plus tard : épargne obligatoire (détails) et prêts.

## 5. Où en est le projet

### Backend
- Auth, cycles, cotisation, dépôts, retraits avec jeton, épargne/projets, webhook
  idempotent, rapport.
- Retrait de cotisation **par cycle** (18/12/2026) : `GET /retraits/cycles`,
  aperçu `GET /retraits/apercu?cycleId=…`, pénalité paramétrable (0).
- Aperçu de retrait de projet `GET /epargnes/:id/apercu-retrait`.
- **Module admin minimal** (`src/admin/`) : tableau de bord, membres, fiche,
  déblocage, réinitialisations, statut (suspendre/réactiver/clôturer),
  transactions, suppressions journalisées. Utilisable depuis Swagger.
- Plusieurs pays, lot 1 (voir section 4).
- Mise ≥ 500 et textes légaux (voir section 4).
- Paramètres système sécurisés (contrôle des valeurs + journal), 12/12/2026.
- Score de fiabilité (voir section 4).
- **Vitesse** (23/12/2026) : Render est en **Oregon**, Neon à **Francfort** → ~0,15 s par requête SQL.
  Donc : lectures indépendantes en `Promise.all` (jamais les écritures), pas de requête dans une boucle.
  Connexion inactive gardée 4 min (`DELAI_CONNEXION_INACTIVE_MS`, rester < 5 min : veille de Neon).
  Paramètres système en mémoire 60 s, vidés à chaque changement par l'admin
  (`ParametreSystemeService`) : ne jamais les modifier en base sans passer par ce service.
- Dernier compte : **615 tests**, 37 suites (`npm test`, 31/12/2026)
  + **84 tests d'intégrité**, 9 suites (`npm run test:integrite`, 31/12 dans le Codespace).
- Dernières migrations : `1796400000000-AnnulationDepot` et
  `1796500000000-CleIdempotenceDepot`, **exécutées sur Neon** (vérifié le 14/12) ;
  puis `1796600000000-CyclesJourAuJour` et `1796700000000-ScoreFiabilite`
  (renumérotées le 14/12 pour passer après celles de Pédro), **exécutées sur
  Neon le 15/12**.
  Puis `1796800000000-CodeRetraitCinqChiffres` (efface les anciens codes de
  retrait), **exécutée sur Neon le 15/12** après le déploiement de Render.
  Puis `1796900000000-RetraitParCycle` : **Neon remise à zéro et migrée le 18/12**
  (`npm run db:reset -- --force --yes`, accord de Pédro ; tous les comptes effacés,
  admin recréé par le seed).
  **Nouvelle remise à zéro le 21/12 (soir)**, demandée par Pédro, depuis le PC Windows : le
  `.env` du PC a `NODE_ENV=production` (= « en ligne » pour Pédro, toujours en test), et
  `db:reset` comme `seed:membre-solde` le refusent → lancés avec `NODE_ENV=development`
  **pour la commande seulement** (`.env` inchangé). 23 migrations, admin et membre test recréés ;
  `penalite_retrait_cotisation` revenue à **5** → remise à 0 par Pédro (22/12).
  Puis `1797100000000-PenaliteRetraitCotisationZero` **exécutée sur Neon le 22/12**.
  Puis `1797200000000-TontineGroupe` **exécutée sur Neon le 24/12**.
  Puis `1797300000000-ArgentTontineGroupe` et `1797400000000-NotificationGroupe` **exécutées sur Neon le 26/12**.
  Puis `1797500000000-IndexParMembre` (index sur `membre_id`) : **exécutée sur Neon le 26/12**.
  Puis `1797600000000-IndexTransactionsAdmin` (index seulement) : **exécutée sur Neon le 30/12**.
  ⚠️ **Render se déploie tout seul à chaque push sur `main`** : lancer les
  migrations sur Neon **avant** de pousser
  (elles ne se lancent pas seules sur Render : les lancer depuis le
  Codespace avec `npm run migration:run`, `.env` pointant sur Neon).

### Mobile
- Écrans : **présentation** au premier lancement (`src/app/presentation.tsx`,
  4 pages, vue une fois pour tous, même connecté ; état dans
  `src/utils/presentation.ts`), auth, onboarding (mise), accueil, cotiser (+ rattrapage), retirer
  (+ aperçu serveur), projets (liste, détail, nouveau, déposer, modifier,
  retirer), rapport, profil, notifications.
- **Nouveau design (15/12/2026, commité, accueil vu par Pédro, reste à tester)** : voir
  `PASSATION.md` ; accueil : zone bleu nuit du haut de l'écran jusque sous les boutons (`SoldeAccueil`), onglets fixés en
  bas (`BarreOnglets`).
- Première refonte UI/UX (anciennes couleurs) : composants communs (`EnTeteEcran`,
  `SectionTitre`, `Pastille`, `ChampMontant`, `PucesMontant`, `CarteApercuRetrait`,
  `EtatsPaiement`, `EtatsRetrait`, `ElementsRetrait`, `SquelettesContenu`),
  toasts et états d'erreur revus, squelettes en forme du contenu.
- Flux de retrait partagé : `src/hooks/useFluxRetrait.ts`.
- Cycles (14/12/2026) : jour de départ choisi (`SelecteurDateDepart`, à la
  souscription et dans `app/nouveau-cycle.tsx`), carnet sur deux mois
  (`CarnetDuMois` lit `datePrevue`), Cotiser sans rattrapage avec paiement en
  avance, carte « nouveau cycle ? » sur l'accueil, rappels **programmés sur le
  téléphone** (`expo-notifications`, `utils/rappelsFinCycle.ts`,
  `hooks/useRappelsFinCycle.ts`, délais lus dans `GET /cycles/en-cours`
  → `joursRappel`).
- Session restaurée : `useAuth` redemande `GET /auth/moi` (délai croissant,
  retour au premier plan) tant que le membre n'est pas chargé (Render endormi).
- **Réveil du serveur** (22/12/2026, accord de Pédro) : `api/etatServeur.ts` (« en réveil » oui /
  non, lu par `useServeurEnReveil`). Dans `requete` (`client.ts`) : sans réponse après 5 s
  (`DELAI_AVANT_REVEIL_MS`) → oui ; toute réponse du serveur → non. Une **lecture (GET)** sans
  réponse (`ErreurSansReponse` : délai dépassé ou injoignable) est relancée toutes les 3 s pendant
  **90 s** au plus (`DELAI_REVEIL_MAX_MS`) ; un **envoi** (POST/PATCH/DELETE) n'est **jamais
  relancé tout seul** (message `LIB_ERREUR_SERVEUR_REVEIL`). `BandeauReveilServeur` en haut de
  tous les écrans (bleu nuit, jamais orange, ne bloque pas les touchers) ; l'écran d'attente du
  démarrage dit `LIB_SERVEUR_REVEIL`. React Query garde `retry: 1` (pire cas ≈ 3 min avant
  l'erreur).

## 6. À FAIRE (dans cet ordre conseillé)

**Priorité au 31/12/2026 : passage à FeexPay** (plan et étapes en haut de `PASSATION.md`).

0. **Nouvelles demandes du 12/12/2026** (section 4), dans l'ordre validé :
   (1) mise ≥ 500 + CGU/PC → **fait et commité** (`2d03837`), migration
   exécutée sur Neon ;
   (1 bis) sécurisation des paramètres système → **commité** (`2d03837`) ;
   (1 ter) retour automatique dans l'app après paiement → **commité**
   (`2d03837`, `f5fca8d`) ; (1 quater) intégrité des dépôts + bouton
   « Annuler le dépôt » → **CODÉ le 14/12 (commité, migré, déployé ; à tester
   sur téléphone)** ; (2) étude OTP → **FAITE** (`ETUDE_OTP.md`) ;
   (2 bis) code de retrait à l'inscription + page Paramètres → **commité**
   (`f97c498`) ; (2 ter) OTP : **en pause** (27/12), étude de l'équipe de M. Roland en cours ;
   (3) refonte des cycles → **en ligne** (PR #1, 15/12), pas encore testée sur
   téléphone : **tests dans Expo Go d'abord** ; retrait par cycle **en ligne le 18/12**
   (à tester dans Expo Go ; `penalite_retrait_cotisation` mise à 0 le 21/12), puis nouvelle APK ; correction du retrait total → **commitée**
   (`649808d`) ; clavier du code après une erreur → **commité** (`52cd5a8`) ; animations sans rebond, numéro vérifié dès « Continuer », code de retrait à 5 chiffres → **codés** (état : `PASSATION.md`) ; push serveur (Firebase + push Expo) : plus tard, lot à part ;
   (4) score de fiabilité → **en ligne** (PR #1), puis groupes ;
   (5) épargne obligatoire, prêts.
1. **Plusieurs pays** (voir section 4) : lots 1 et 2 en ligne et commités.
   À vérifier en sandbox : codes `mode` FedaPay (`mtn_open` ou `mtn` ?) et
   format du numéro pour CI et TG.
2. ~~Plan « fin de cycle »~~ : intégré à la refonte des cycles (section 4).
3. Tests manuels : retraits de cotisation et de projet de bout en bout sur
   Render. (FedaPay 400 réglé, verrou du webhook corrigé dans `ec87a53`.)
4. ~~Mieux gérer le réveil de Render côté mobile~~ → **CODÉ le 22/12** (section 5, Mobile,
   « Réveil du serveur ») ; pas vu sur téléphone. Possible en plus : UptimeRobot sur
   `GET /api/v1/health` toutes les 10 min pour que Render ne s'endorme plus (non décidé).
5. **Site administrateur** : lot 1 en ligne sur Vercel ; `CORS_ORIGIN` réglé (Pédro, 16/12) ;
   pages Revenus et Paramètres commitées. Lot 2 (alerte gros retraits) **remplacé par le
   KYC** (21/12) : page Vérifications en ligne.
5 bis. **KYC** : lot 1 (21/12) ; stockage **R2 choisi et vérifié** ; migration
   `1797000000000-Kyc` **exécutée sur Neon** et branche **fusionnée dans `main`** (21/12) ;
   lot 2 mobile et contrôle des 18 ans **en ligne** ; variables `STOCKAGE_S3_*` sur Render :
   **fait**. Reste : test D, calendrier à voir sur téléphone, puis nouvelle APK.
5 ter. **Vitesse, étape 2** (proposée, pas décidée) : nouveau service Render à **Francfort** (la région
   ne se change pas) → nouvelle adresse à mettre dans `eas.json`, `vercel.json`, le webhook FedaPay, puis APK.
6. Plus tard : notifications push, épargne
   obligatoire, prêts, `npx expo install --check` (quelques paquets Expo en retard).

### Dépendances : failles restantes (acceptées pour l'instant)
- Backend : 2 « high » dans `axios@0.28` utilisé par le **SDK FedaPay**
  (`fedapay@1.2.5`) — pas de correctif sans risquer de casser FedaPay.
- Mobile : 6 « moderate » (14/12/2026) : `minimatch` via Expo (le correctif
  rétrograderait Expo 58 → 52, outils de développement) et `css-what` via
  `react-native-svg` (utilisé par `Hachures.tsx` : ne pas le désinstaller).

## 7. FedaPay

- Le HTTP 400 à la création de dépôt est **réglé par Pédro** (décembre 2026) :
  les dépôts fonctionnent. Code : `src/fedapay/fedapay-client.impl.ts`.
- **Filet sans webhook (14/12/2026, commité `44d4720`)** : `GET /transactions/:id`
  (`findOneAJour`) vérifie chez FedaPay un dépôt `en_attente` et le confirme s'il
  est payé. Tâche `verifierDepotsEnAttente` (toutes les 5 min et au démarrage ;
  commité `5f65770`) : même vérification pour tous les dépôts en attente de moins de
  7 jours. FedaPay **désactive le webhook** après 10 échecs : si les dépôts ne
  se confirment plus, regarder d'abord s'il est actif (cas du 14/12).
- ⚠️ Retour dans l'app : ne marche pas dans Expo Go (14/12), cause non confirmée.
  Laissé de côté par Pédro : il préfère un **formulaire de paiement dans l'app**
  (plan accepté, voir ci-dessous).
- **Paiement direct (14/12/2026, commité `16b9858`, testé par Pédro en
  sandbox)** : les 3 routes de dépôt acceptent `moyenPaiementId` et
  `telephonePaiement` → demande envoyée sur le téléphone (`urlPaiement` null).
  Sans moyen : page FedaPay comme avant. Sandbox : mode `momo_test`, numéro
  64000001 ou 66000001 = réussite. Code : `src/fedapay/paiement-direct.ts`.
  Mobile : `FormulairePaiement` + `usePaiementDepot` dans les 3 écrans de dépôt.
  Reste : nouvelle APK. Détail : `PASSATION.md`.
- **Retraits (payouts) — CODÉ le 23/12/2026 (commité et poussé) ; ⚠️ ne marchent pas encore, à cause de FedaPay (Pédro, 27/12), message exact à relever** :
  - En **sandbox**, chaque retrait part vers `FEDAPAY_SANDBOX_NUMERO_RETRAIT` (défaut 64000001)
    avec le mode `FEDAPAY_SANDBOX_MODE_RETRAIT` (défaut `momo_test` ; `auto` = aucun mode).
    Variables facultatives, ignorées en live : là, toujours le numéro du membre et le moyen choisi.
    `momo_test` pour un retrait n'est **pas confirmé** par la doc.
  - `synchroniserRetrait` relit un retrait en attente chez FedaPay (`sent` → confirmé, `failed` →
    `echoue`, raison dans les logs) : à chaque `GET /transactions/:id` et par la tâche
    `verifierRetraitsEnAttente` (5 min et au démarrage). Le webhook n'est plus indispensable
    (événements des payouts non documentés).
  - Envoi à l'issue inconnue (délai, 5xx, réponse illisible) → reste **en attente**, jamais `echoue`
    (sinon argent versé et rendu au membre). Refus 400 / 422 → `RetraitRefuseError` → 422.
  - Un retrait en attente depuis plus d'1 h n'est pas fermé tout seul : avertissement dans les logs.
  - Essai sans l'app ni la base : `npm run essai:retrait` (options `-- --mode auto --numero 66000001`).
  - Limites FedaPay : 3 retraits par numéro et par 24 h ; payouts à **activer** par
    e-mail à support@fedapay.com (besoin en sandbox : non précisé par la doc).
- Retour de paiement : route `paiement-retour` (commit `ec87a53`).
- **Retour automatique dans l'app (12/12/2026, commité)** : le mobile
  envoie `urlRetour` (`Linking.createURL("paiement-retour")` : `tontinemobile://…`
  dans l'APK, `exp://…/--/…` dans Expo Go) avec chaque dépôt (`POST /depots`,
  `POST /epargnes`, `POST /epargnes/:id/depots`, champ commun `AvecUrlRetourDto`).
  Le serveur la met dans le `callback_url` (`?app=…`, `construireUrlCallback`,
  `common/utils/retour-paiement.util.ts` ; schémas acceptés : `tontinemobile`,
  `exp`, `exps` — sinon ignorée). La page de retour redirige vers l'app + bouton
  de secours. Mobile : `utils/paiement.ts` (`ouvrirPagePaiement` =
  `openAuthSessionAsync`) ; `app/+native-intent.tsx` empêche la navigation vers
  ce lien ; écran de secours `app/paiement-retour.tsx` (revient en arrière) si
  le lien arrive quand même au routeur (« Unmatched Route » vu par Pédro). Si le `scheme` de `app.json` change, changer `SCHEMAS_RETOUR_APP`.
- Ne jamais afficher une clé ou un vrai numéro de téléphone dans les logs ou le chat.

## 8. Règles de sécurité et d'hygiène

- ⚠️ **Le `.env` du Codespace pointe sur Neon.** Toute commande de test (seed, migrations, serveur) vers une base jetable doit
  d'abord vérifier `DB_HOST=127.0.0.1` et **s'arrêter** sinon (`set -e`). Oublié le 31/12 : seed et serveur lancés sur Neon ~1 min,
  sans effet sur les données (vérifié).
- Ne jamais lire à voix haute, afficher ou commiter le contenu du `.env`.
  Pour utiliser un identifiant du `.env` dans une commande, le lire sans l'afficher.
- Ne jamais écrire de clé FedaPay, de secret JWT ou de mot de passe dans un
  fichier versionné, un test ou un message de commit.
- Le compte admin vient du `.env` (`ADMIN_PHONE`, `ADMIN_PASSWORD`) via `npm run seed`.
- Le PC Windows est celui de Pédro (21/12/2026) : les accès GitHub y restent enregistrés.
- Respecter la limite d'utilisation de ce PC : demandes ciblées, pas d'exploration
  inutile de tout le dépôt.

## 9. Première action recommandée pour Claude Code

1. Lis ce fichier en entier, puis `PASSATION.md`.
2. Vérifie l'état : `npm test` et `npx eslint src test` (backend),
   `npx tsc --noEmit` et `npm run lint` (mobile). Rapporte les sorties réelles.
3. Demande à Pédro la priorité (section 6).
4. Pour toute nouvelle fonctionnalité : plan d'abord, accord ensuite, code après.
