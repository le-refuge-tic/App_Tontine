# Passation — session du 08-09/12/2026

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
