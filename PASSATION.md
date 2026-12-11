# Passation

À lire après `CLAUDE.md`. La session la plus récente est en haut.

---

## Session du 11/12/2026 (soir, 2)

### Vérifications de départ (sorties réelles)
- Backend : `npm test` → 16 suites, **295 tests passés** ; `npx eslint src test` → exit 0.
- Mobile : `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0.

### Taille de l'APK (108 Mo) : analysé, rien modifié
- Cause principale : APK `preview` **universel** (4 architectures : arm64-v8a,
  armeabi-v7a, x86, x86_64). Sur le Play Store (AAB, profil `production`),
  chaque téléphone ne reçoit que la sienne.
- Cause secondaire : modules installés mais jamais importés dans `src/` :
  `@expo/ui`, `expo-image`, `expo-glass-effect`, `expo-symbols`,
  `expo-device`, `react-native-svg`.
- Proposé (Pédro le fera plus tard) : 1) dans `eas.json`, `preview.env` :
  `ORG_GRADLE_PROJECT_reactNativeArchitectures=arm64-v8a,armeabi-v7a` ;
  2) `npm uninstall` des 6 modules, puis tsc/lint/expo start ;
  3) option : R8 / shrinkResources via `expo-build-properties` (retester l'APK).

### Dépôt au-delà de l'objectif d'un projet
- Constat de Pédro : on peut déposer plus que l'objectif. Normal dans le code
  actuel : `ajouterDepot` ne compare pas à l'objectif ; la règle n'a jamais été
  décidée. **Ajouté aux questions pour M. Roland** (`CLAUDE.md`, section 4,
  question 2, options A/B/C). Rien codé.

---

## Session du 11/12/2026 (suite) — lot 2 mobile « plusieurs pays »

### Vérifications de départ (sorties réelles)
- Lot 1 commité par Pédro (`1cf6002`), migration lancée sur Neon, Render redéployé.
- Backend : `npm test` → 16 suites, **295 tests passés** ; `npx eslint src test` → exit 0.
- Mobile : `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0.

### Décisions de Pédro
- **A1** : le dernier moyen de retrait est gardé **sur le téléphone**
  (`expo-secure-store`, clé `tontine_moyen_retrait_<id membre>`), pas sur le serveur.
- **B** : fuseau calculé avec `Intl` ; si le téléphone ne sait pas le faire,
  on prend l'heure du téléphone (juste pour un membre dans son pays).
- **Changement de plan signalé** : la **connexion** a aussi un sélecteur de pays
  (le serveur reconstruit le numéro avec l'indicatif). Dernier pays retenu sur
  le téléphone (`tontine_dernier_pays`).

### Lot 2 mobile : CODÉ (non commité)
Nouveaux fichiers (`tontine_mobile/src/`) :
- `api/pays.ts` (`GET /pays`), `utils/paysCourant.ts` (devise + fuseau du membre,
  gardés sur le téléphone : `tontine_pays_courant`), `utils/preferencesLocales.ts`,
  `utils/formaterMontant.ts` (remplace `formaterFCFA.ts`, supprimé),
  `hooks/useChoixPays.ts`, `hooks/useMoyensPaiement.ts`,
  `components/ChoixDansListe.tsx`, `SelecteurPays.tsx`, `ChampsPaysTelephone.tsx`,
  `SelecteurMoyenPaiement.tsx`.

Modifiés (principaux) : `api/types.ts` (`Pays`, `MoyenPaiement`, `Membre.pays`),
`api/auth.ts` (`codePays`), `api/retraits.ts` et `api/epargnes.ts`
(`moyenPaiementId`), `api/fixtures.ts` (3 pays de démo), `hooks/useAuth.tsx`
(`seConnecter`/`sInscrire` reçoivent `pays`, puis rechargent `/auth/moi`),
`utils/dates.ts`, `utils/telephone.ts`, `constants/app.ts`, `constants/libelles.ts`,
écrans connexion, inscription, retirer (cotisation et projet), nouveau projet,
déposer, modifier, profil, `EtatsRetrait`, `ElementsRetrait`, `MontantMasquable`,
`ChampMontant`, et ~15 fichiers pour le renommage `formaterFCFA` → `formaterMontant`.

Vérifications (sorties réelles, 11/12/2026) :
- `npx tsc --noEmit` → exit 0.
- `npm run lint` → exit 0 (0 erreur, 0 avertissement).
- Calcul du décalage horaire testé sous Node pour les 5 fuseaux (BJ/NE +60,
  CI/TG/SN 0) et Europe/Paris (heure d'été) : correct. **Pas encore vérifié
  sur Hermes (APK).**
- Le mobile n'a pas de tests automatiques.

### Bug corrigé : profil vide après un démarrage avec Render endormi
- Cause : au démarrage (déjà connecté), `GET /auth/moi` n'était tenté **qu'une
  fois** ; s'il échouait (Render endormi), `membre` restait `null` pour toute la
  session. L'accueil marchait (ses requêtes React Query se relancent), mais le
  profil affichait « — » et le pays (devise, moyens de retrait) manquait.
- Correction (`hooks/useAuth.tsx`) : tant que connecté sans membre, nouvel
  essai avec délai croissant (`DELAI_RELANCE_MOI_INITIAL_MS` 3 s, doublé,
  max `DELAI_RELANCE_MOI_MAX_MS` 30 s, dans `constants/app.ts`) et tout de suite
  au retour au premier plan. Profil : squelettes tant que le membre n'est pas chargé.
- `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0.
- À tester : couper le backend (ou attendre que Render s'endorme), ouvrir
  l'app déjà connecté, aller dans Profil : squelettes, puis nom et numéro
  dès que le serveur répond, sans relancer l'app.

### Vibrations trop fortes / doubles : corrigé
- Causes : (1) sur Android, les « notifications » d'expo-haptics sont des
  motifs à 2 coups (succès, avertissement) ou 3 coups (erreur) ; (2) `Bouton`,
  `Carte`, `CarteHero` et les jours du carnet vibraient **au toucher**
  (`onPressIn`, donc aussi en faisant défiler), puis l'action vibrait encore ;
  (3) code de retrait faux : `ClavierCode` et l'écran vibraient tous les deux.
- Correction : `utils/haptics.ts` utilise sur Android les retours du système
  (`performAndroidHapticsAsync` : Virtual_Key, Clock_Tick, Confirm, Reject ;
  secours = coup léger si Android < 11), iOS inchangé ; **anti-rafale** de
  150 ms ; `avecHapticLeger(action)` : le bouton vibre au relâcher, seulement si
  l'action n'a pas déjà vibré. Utilisé par `Bouton`, `Carte`, `CarteHero`.
  Vibration d'erreur retirée de `ClavierCode` ; vibrations en double retirées
  de `bienvenue.tsx`.
- Les retours Android du système respectent le réglage « vibration au toucher »
  du téléphone : s'il est coupé, l'app ne vibre plus non plus.
- `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0. **À ressentir sur le téléphone.**

### Texte de l'écran de bienvenue
- `LIB_ATOUT_SIMPLE` : « Cotisation en quelques secondes avec Mobile Money »
  → « Cotise à ton rythme, où que tu sois » (choix de Pédro : plus de
  « Mobile Money », tutoiement comme les deux autres atouts). Icône
  `flash-outline` → `time-outline` dans `bienvenue.tsx` (l'éclair disait « rapide »).

### Bug corrigé : saisie de la mise (choisir-mise)
- Cause : `selectTextOnFocus` sur un `TextInput` contrôlé ; sur Android, tout le
  texte était resélectionné après chaque chiffre (taper « 200 » donnait « 00 »).
- Correction (`components/SelecteurMise.tsx`) : option retirée ; au toucher, le
  champ se vide et montre l'ancienne mise en gris (placeholder) ; ressorti sans
  rien taper → l'ancienne mise revient. Le suffixe « F » écrit en dur (oubli du
  lot 2) est remplacé par `symboleDeviseCourant()`.
- `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0. À tester sur Android.

### Carte « Paiement par : … » retirée (choix a de Pédro)
- Nouveau projet et Déposer : la carte `CarteMoyenPaiement` (liste des moyens
  de collecte + mention FedaPay) est retirée : la page FedaPay fait choisir
  l'opérateur. `nomsMoyens` et `LIB_MOYEN_PAIEMENT` supprimés.
- À la place, `MentionFrais` (`ElementsRetrait.tsx`) : petite ligne grise sous
  le bouton de paiement, sur Nouveau projet, Déposer **et Cotiser** (avant :
  rien sur Cotiser). Texte `LIB_FRAIS_TRANSACTION` : « Des frais
  supplémentaires seront appliqués à la transaction. » (sans nom de
  fournisseur, demande de Pédro), aussi utilisé sous le choix du moyen de retrait.
  `MENTION_FRAIS_FEDAPAY` (constants/app.ts) supprimée.
- Bouton de dépôt d'un projet : « Déposer 5 000 FCFA avec FedaPay » →
  « Déposer 5 000 FCFA » (`LIB_DEPOSER_ARGENT_MONTANT`, sinon `LIB_DEPOSER`).
  **Plus aucune mention de FedaPay dans les textes vus par le membre** (demande
  de Pédro). Restent : noms de champs d'API, commentaires, et l'écran
  développeur `outils-test.tsx` (« Simuler un webhook FedaPay », dev uniquement).
- `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0.

### Icône verte de succès plus douce
- `EtatsPaiement.tsx` : `ZoomIn.springify().damping(14)` (part de 0, dépasse
  et rebondit = « pulsation ») remplacé par `APPARITION_SUCCES` (Keyframe :
  fondu + 85 % → 100 %, 350 ms, sans rebond). Même apparition ajoutée au succès
  de retrait (`EtatsRetrait.tsx`, avant sans animation), pour la cohérence.
- `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0. À regarder sur le téléphone.

### Bug corrigé : montant du projet pas à jour après un dépôt
- Cause : `useAjouterDepotEpargne` / `useCreerEpargne` invalidaient les
  requêtes **à la création** du dépôt (paiement encore en attente → ancien
  montant renvoyé), puis plus rien après la confirmation (suivi du statut).
  Cotiser le faisait déjà bien.
- Correction (`projets/[id]/deposer.tsx`, `projets/nouveau.tsx`) :
  `useInvaliderDonnees()` appelé dans `pollStatut` à la fin du paiement
  (réussi, échoué ou délai dépassé).
- `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0. À tester en mode réel.

### Limites connues
- Un membre d'un pays **fermé** (inactif) ne le voit pas dans `GET /pays` et ne
  peut donc pas le choisir à la connexion. Aujourd'hui aucun membre n'est dans
  un pays fermé (SN et NE n'ont jamais été ouverts). À revoir si un pays est fermé.
- Si `/auth/moi` n'a pas encore répondu (hors connexion), les retraits affichent
  « Mobile Money » et n'envoient pas de `moyenPaiementId` (FedaPay détecte l'opérateur).

### Par où reprendre
1. **Pédro** : relire le diff (`git diff`, et `git status` pour les nouveaux fichiers).
2. Expo Go en **mode démo** : connexion/inscription (sélecteur, Togo = 8 chiffres),
   retrait avec choix du moyen (Bénin : 3 moyens ; Côte d'Ivoire : 1 seul, sans choix).
3. Puis en **mode réel** sur Render : inscription d'un membre au Togo, connexion,
   profil (pays + numéro), retrait (vérifier dans les logs Render le `mode` envoyé).
4. APK : vérifier que les dates du jour (carnet, « aujourd'hui ») sont justes.
5. Commit par Pédro. Ensuite : codes `mode` FedaPay CI/TG en sandbox, puis plan « fin de cycle ».

---

## Session du 10-11/12/2026

### Vérifications de départ (sorties réelles)
- Backend : `npm test` → 15 suites, **275 tests passés** ; `npx eslint src test` → exit 0.
- Mobile : `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0.

### Décisions prises (plan « plusieurs pays » validé)
- Détail complet dans `CLAUDE.md`, section 4 « Plusieurs pays ».
- Réponses de Pédro : un seul jeu de paramètres (fonction `lireParametre` prête
  pour un jeu par pays), moyen de paiement choisi à chaque retrait, pas de
  changement de pays par le membre.
- Pédro voulait 6 pays actifs. **Changement de plan** : la doc FedaPay (lue le
  11/12/2026) ne cite que 5 pays, en XOF seulement, et les payouts seulement au
  Bénin, en Côte d'Ivoire et au Togo. → 5 pays enregistrés, **3 actifs** (BJ, CI,
  TG), Sénégal et Niger inactifs. Pédro a laissé Claude choisir.
- Codes `mode` FedaPay à **vérifier en sandbox** : la doc dit `mtn_open` à un
  endroit et `mtn` à un autre ; numéro avec ou sans indicatif, pas clair non plus.
- Limites FedaPay des payouts : 3 par numéro et par 24 h, 1 000 000 XOF maximum.

### Nouveau fichier
- `ETUDE_PAIEMENTS_AFRIQUE.md` : comparatif des fournisseurs (FedaPay, pawaPay,
  Flutterwave, CinetPay, PayDunya…), pour la discussion avec M. Roland.
  On reste sur FedaPay en attendant.

### Lot 1 backend « plusieurs pays » : CODÉ (non commité)
Fichiers nouveaux :
- `src/pays/` : entités `Pays` et `MoyenPaiement`, `PaysService` (module
  global), `PaysController` (`GET /pays`, public) et `PaysAdminController`
  (`GET /admin/pays`, `PATCH /admin/pays/:code`,
  `PATCH /admin/pays/moyens-paiement/:id`), DTO, faux service pour les tests,
  `pays.service.spec.ts`.
- Migration `1796200000000-PlusieursPays` : tables `pays` et
  `moyens_paiement`, 5 pays (BJ, CI, TG actifs ; SN, NE inactifs) et leurs
  moyens FedaPay, `membres.code_pays` (existants → BJ),
  `transactions.moyen_paiement_id`.

Fichiers modifiés (principaux) :
- `dates.util.ts` : `dateBeninISO`, `aujourdhuiBenin`, `moisPortoNovo`
  remplacées par `dateLocaleISO(fuseau)`, `aujourdhuiLocal(fuseau)`,
  `moisLocal(fuseau)`.
- Services dépôt, épargne, retrait, retrait d'épargne, transaction,
  souscription, cycle, rapport : fuseau et devise lus via `PaysService`.
- `cycle.service.ts` : cron `5 * * * *` (toutes les heures), boucle par pays.
- `auth` : `normaliserPhone(phone, pays)`, `estPhoneValide`, `codePays`
  facultatif, `GET /auth/moi` avec pays et moyens.
- FedaPay : `client.pays` (code, indicatif, devise) et `mode` au payout ;
  `numeroLocal()`.
- `ParametreSystemeService.getNumber(cle, _codePays?)` : pays ignoré (un seul
  jeu de paramètres), prêt pour un jeu par pays.
- Seeds (admin, démo, membre-solde) : pays par défaut BJ.

Vérifications (sorties réelles, 11/12/2026) :
- `npx tsc -p tsconfig.build.json --noEmit` → exit 0.
- `npx eslint src test` → exit 0.
- `npm test` → 16 suites, **295 tests passés** (275 avant).

### Par où reprendre
1. **Pédro** : relire le diff, puis, dans cet ordre et rapprochés :
   `npm run migration:run` (sur Neon), commit + push, redéploiement Render.
   ⚠️ Entre la migration et le redéploiement, l'ancien code ne peut plus
   inscrire de membre (`code_pays` obligatoire) : enchaîner les deux.
2. Tester dans Swagger : `GET /pays`, `GET /auth/moi`, inscription avec
   `codePays: "TG"` et un numéro à 8 chiffres.
3. Puis **lot 2 mobile** (plan à présenter avant de coder).

---

## Session du 08-09/12/2026

À lire après `CLAUDE.md`. Résume la dernière session Claude Code et par où reprendre.

## 1. Contexte de travail (nouveau)

- Le PC de Pédro a eu un problème : il travaille maintenant dans **GitHub
  Codespaces, depuis une tablette** (Linux, plus Windows).
- **Base de données : Neon** (PostgreSQL hébergé). **Backend : Render**
  (`https://app-tontine-hrci.onrender.com/api/v1`). Il n'y a plus de base
  locale `tontine_dev` dans le Codespace.
- **FedaPay fonctionne** : le problème HTTP 400 est réglé par Pédro, les
  dépôts marchent.
- APK Android construite avec EAS, profil **`preview`** (`eas.json`) :
  mode réel, API pointant vers Render.
- Mobile depuis le Codespace : `npx expo start --tunnel` (le mode `--lan` ne
  marche pas, la tablette n'est pas sur le même réseau).

## 2. Ce qui a été fait (commité par Pédro : `2a6c439`)

### Bug : squelette de chargement sans fin dans l'APK
- Cause : au premier lancement, l'utilisateur n'est pas connecté. La requête
  de souscription (`enabled: estAuthentifie`) ne part jamais et reste
  « pending », donc `etatSouscription` reste `"inconnu"`. L'ancienne ligne
  `if (etatSouscription === "inconnu") return;` de `GateNavigation` bloquait la
  redirection vers `/bienvenue`. L'accueil restait affiché, avec ses requêtes
  désactivées : squelette infini. Render n'était pas en cause (aucune requête
  envoyée).
- Correction (trouvée par Pédro, confirmée) dans `src/app/_layout.tsx` :
  `if (estAuthentifie && etatSouscription === "inconnu") return;`

### Écrans de présentation (premier lancement)
- On les appelle **« présentation »** pour ne pas confondre avec le dossier
  `(onboarding)` existant (choix de la mise).
- `src/app/presentation.tsx` : 4 pages défilantes (Bienvenue sur My Cash /
  Cotise chaque jour / Réalise tes projets / Simple et sécurisé), points animés
  (Reanimated), « Passer » en haut, « Suivant » puis « Commencer ».
- `src/utils/presentation.ts` : état `"chargement" | "a_voir" | "vue"` gardé
  dans `expo-secure-store` (clé `tontine_presentation_vue`), partagé via
  `useSyncExternalStore`. Fonctions `useEtatPresentation`,
  `marquerPresentationVue`, `reinitialiserPresentation`.
- `_layout.tsx` : si la présentation n'a jamais été vue, elle s'affiche **pour
  tout le monde, connecté ou non** (choix de Pédro : les utilisateurs existants
  la voient aussi après la mise à jour). Ensuite : bienvenue (non connecté),
  accueil ou choix de la mise (connecté).
- `outils-test.tsx` : bouton « Revoir la présentation » (dev uniquement ;
  Pédro retirera plus tard ces outils de test).
- Textes dans `libelles.ts` (`LIB_PRESENTATION_*`, `LIB_PASSER`,
  `LIB_SUIVANT`, `LIB_COMMENCER`…). Aucun taux affiché.

### Vérifications (sorties réelles)
- Mobile `npx tsc --noEmit` : exit 0.
- Mobile `npm run lint` : exit 0, aucune erreur ni avertissement.
- Après l'ajout d'une route, `tsc` peut échouer tant que
  `.expo/types/router.d.ts` n'est pas régénéré : lancer `npx expo start` une
  fois (fichier non versionné, sans effet sur le build EAS).
- Backend : tests et lint **non relancés** pendant cette session.

## 3. À faire tout de suite

1. **Tester la présentation** dans Expo Go (`npx expo start --tunnel`) :
   premier lancement, défilement, Passer / Commencer, réouverture (ne doit plus
   apparaître), bouton « Revoir la présentation ».
2. **Refaire l'APK** : `cd tontine_mobile && eas build -p android --profile preview`,
   désinstaller l'ancienne, vérifier : présentation → bienvenue → connexion →
   accueil avec les données.

## 4. Points d'attention

- **Render gratuit s'endort** après ~15 min : réveil ~50 s. Le mobile abandonne
  une requête après 20 s (`DELAI_TIMEOUT_REQUETE_MS`) avec 1 seul nouvel essai,
  donc la première ouverture après une pause peut afficher « Le serveur met trop
  de temps à répondre ». Amélioration possible plus tard (proposée, non
  décidée) : délai plus long ou message « serveur en cours de réveil ».
- `app.json` : la clé `package` est aussi présente par erreur dans
  `android.adaptiveIcon` (le vrai `android.package` est
  `com.pak05.tontine_mobile`). Sans effet visible, à nettoyer un jour.
- `CONTEXTE_PROJET.md` est ancien (158 tests, écrans d'épargne « à faire ») :
  se fier à `CLAUDE.md` et à ce fichier.

## 5. Ensuite

Voir `CLAUDE.md` section 6 : plan « plusieurs pays », plan « fin de cycle »,
tests manuels de retrait de bout en bout.
