# Passation

À lire après `CLAUDE.md`. La session la plus récente est en haut.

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
