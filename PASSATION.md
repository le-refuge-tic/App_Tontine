# Passation

À lire après `CLAUDE.md`. La session la plus récente est en haut.

---

## Session du 14/12/2026 (suite) — score de fiabilité (CODÉ, PR)

### Contexte
- Refonte des cycles commitée sur `main` (`ff7cfdb`) à la demande de Pédro.
- Base **locale** `tontine_dev` (PC de Refuge TIC) : migrations
  `PlusieursPays` → `ScoreFiabilite` exécutées, `npm run seed` relancé
  (26 paramètres). Backend lancé en local ; essai de l'API des cycles :
  dates (14/12 → 13/01, 31 jours, coefficients 31), refus des dates hors
  limites, `jours-rattrapables` supprimé. Le paiement réel ne marche pas en
  local (`APP_PUBLIC_URL` vide → FedaPay 400), déjà le cas avant.
- Corrections après cet essai (dans la PR) : `GET /cycles/prochain` renvoie
  un corps vide sans cycle prévu → `api/cycles.ts` le ramène à `null`
  (sinon React Query échoue : carte « nouveau cycle ? » et rappels jamais
  affichés) ; Cotiser affiche « Prochain cycle prévu » au lieu du bouton
  quand un cycle est déjà prévu.
- Expo Go : pas besoin de compte pour `--lan` (scanner le QR code).

### Décisions de Pédro (score)
1. Critères et poids proposés : OK. 2. Vu par les membres et l'admin.
3. Affichage seulement. 4. Historique pour l'admin seulement (le membre ne
voit que son score actuel). 5. Paramètres modifiables.

### Code
- Backend : `src/score/` (`calcul-score.ts` + spec, `score.service.ts` + spec,
  `score.controller.ts`, `score.module.ts`, entité `ScoreFiabilite`),
  migration `1796500000000-ScoreFiabilite` (table + 10 paramètres `score_*`),
  règles, indispensables, seed ; `retirerMois` et `moisEntiersEntre`
  (`dates.util.ts`).
- Routes : `GET /membres/moi/score` (membre), `GET /admin/membres/:id/score`
  (admin : `actuel` + `historique` des 180 derniers jours) ; tâche de nuit
  `30 1 * * *` (UTC) pour l'historique.
- Mobile : `api/score.ts`, type `ScoreFiabilite`, `useMonScore`,
  `components/CarteScoreFiabilite.tsx` (jauge, niveau, détail par critère
  avec conseil), dans le Profil (pas pour l'admin) ; démo : `scoreDemo` (72).

### Vérifications (sorties réelles, 14/12/2026)
- Backend : `npx tsc -p tsconfig.build.json --noEmit` → exit 0 ;
  `npx eslint src test` → exit 0 ; `npx jest` → 22 suites, **405 tests
  passés**.
- Mobile : `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0.
- API locale : `GET /membres/moi/score` (nouveau membre) → 200
  `en_construction` ; route admin avec un jeton membre → 403 ; admin → 200
  avec `historique: []`.
- **Pas testé** sur téléphone, ni avec un membre ayant un cycle terminé.

### Par où reprendre
1. Pédro : relire et fusionner la PR `feat/score-fiabilite`.
2. Neon : `npm run migration:run` (CyclesJourAuJour + ScoreFiabilite) puis
   `npm run seed` ; déployer backend + nouvelle APK ensemble.
3. Tester sur téléphone : cycles (voir session précédente) et carte du score
   dans le Profil.
4. Ensuite : étude OTP, puis tontine de groupe (règles de M. Roland).

---

## Session du 14/12/2026 — décisions sur les cycles (rien codé)

### Réponses de Pédro
- Migration `AcceptationsDocuments` : **déjà exécutée** sur Neon.
- Test du retour automatique après paiement : à ignorer pour l'instant.
- Bouton « Annuler le dépôt » : **abandonné** (on ne le fait pas).
- **b)** Un cycle qui commence le 15 se termine le 14 du mois suivant
  inclus, toujours **31 jours** de cotisation (coefficients) quel que soit le mois.
- **f)** Un membre qui paie en avance peut **boucler** son cycle et retirer
  **sans pénalité**. Retirer sans avoir bouclé son cycle = pénalités en vigueur.
  ⚠️ Changement de plan : aujourd'hui la pénalité ne dépend que de la date
  (`determinerRetenue`, `retrait.service.ts`).

### Détails encore à préciser avant le plan de refonte des cycles
1. « Boucler » = les 31 jours du cycle payés (`mise × 31`) ?
2. Après un retrait sur un cycle bouclé **avant** sa date de fin : le cycle
   se termine tout de suite (nouveau cycle possible), ou il court jusqu'à sa
   date de fin sans rien à payer ?
3. Jour de départ 29, 30 ou 31 : limiter le choix de 1 à 28 ?
4. Le membre peut-il changer de jour de départ à chaque nouveau cycle ?
5. Question « nouveau cycle ? » (5 et 2 jours avant la fin) : si le membre
   répond non ou ne répond pas, que se passe-t-il ?
6. Cycle terminé non bouclé : retrait sans pénalité après la date de fin
   (comme aujourd'hui) ?

### Réponses de Pédro aux 6 points (14/12/2026)
1. Bouclé = les 31 jours du cycle payés.
2. Cycle bouclé + retrait avant la fin : le cycle s'arrête, le membre peut en
   commencer un nouveau.
3. Jour de départ : choisi sur le calendrier normal (date du calendrier en cours).
4. Le membre peut changer de jour de départ à chaque nouveau cycle.
5. Pas de réponse ou « non » : aucun cycle créé ; il pourra en relancer un lui-même.
6. Cycle terminé non bouclé : même pénalité qu'un retrait avant la date de fin.

### Réponses de Pédro sur le plan (14/12/2026)
1. Départ le 29/30/31 → fin le dernier jour du mois suivant (coefficients) : OK.
2. Dates permises (aujourd'hui → +30 jours ; cycle suivant au plus tôt le
   lendemain de la fin du cycle en cours) : OK.
3. Retrait partiel sur un cycle bouclé → le cycle s'arrête : oui.
4. Argent d'un cycle terminé non bouclé pénalisé pour toujours : oui.
5. Rappels J-5 / J-2 en paramètres : oui. Pédro demande des **notifications
   push** : Firebase, ou notifications programmées dans l'app (hors ligne) ?
   → recommandation de Claude ci-dessous, **choix à faire par Pédro**.

### Lot 1 backend : CODÉ (14/12/2026, non commité)
- `dates.util.ts` : `ajouterJours`, `ecartJours`, `calculerDateFinCycle` ;
  `nbJoursCycle` accepte un cycle sur deux mois.
- `cycle.util.ts` : `construireCycle` (rang du jour, dates sur deux mois,
  statut), `estCycleBoucle`.
- `souscription.service.ts` : `dateDebut` facultatif à la souscription
  (absent = aujourd'hui), `creerCycle` (remplace `genererCycle`),
  `lancerNouveauCycle`, `verifierDateDepart` (`DELAI_MAX_DEPART_JOURS` = 30).
- `cycle.service.ts` / contrôleur : `POST /cycles/nouveau`
  (`{ dateDebut, miseBase? }`), `GET /cycles/prochain` (cycle `a_venir` ou
  null), `GET /cycles/en-cours` renvoie `estBoucle` ;
  `verifierJoursPayables` (remplace `rattraperJours`) ; tâche horaire =
  clôture + activation + rappels (`rappelsDus`). `GET /cycles/jours-rattrapables`
  **supprimé**.
- `retrait.service.ts` : pénalité selon cycle bouclé
  (`calculerArgentPenalisable`), `transactions.montant_penalise` rempli ;
  aperçu : nouveau champ `cycleEnCoursBoucle` (les autres champs restent,
  `estAnticipe` = « une pénalité s'applique »).
- `transaction.service.ts` : `arreterCycleBoucle` à la confirmation d'un
  retrait partiel.
- Migration `1796400000000-CyclesJourAuJour` : statut `a_venir`, type de
  notification `fin_cycle`, `cycles.rappels_envoyes`,
  `transactions.montant_penalise`, paramètres `rappel_fin_cycle_1/2`
  (aussi dans le seed, les règles et les paramètres indispensables).
- Limite connue : si un cycle se boucle après un retrait pénalisé, ce retrait
  reste déduit de l'argent pénalisable (le membre est un peu moins pénalisé).
- Le rapport classe toujours un cycle dans le mois de son `date_debut`.

### Vérifications (sorties réelles, 14/12/2026)
- Avant : `npx jest` → 20 suites, 362 tests passés.
- Après : `npx tsc -p tsconfig.build.json --noEmit` → exit 0 ;
  `npx eslint src test` → exit 0 ; `npx jest` → 20 suites, **390 tests passés**.
- Pas testé sur une vraie base (migration non lancée).

### Notifications : décision de Pédro (14/12/2026)
- Rappels J-5 / J-2 : **notifications programmées sur le téléphone**
  (`expo-notifications`, hors ligne, sans Firebase). Fait dans le lot 2.
- Push venant du serveur (dépôt confirmé, retrait effectué) : plus tard,
  lot à part (push Expo, qui passe par Firebase sur Android ; ne marche pas
  dans Expo Go sur Android, seulement dans une APK).

### Lot 2 mobile : CODÉ (14/12/2026, non commité)
- `expo-notifications` ~58.1.11 installé (`npx expo install`), plugin ajouté
  dans `app.json`.
- API : `cycles.obtenirProchainCycle`, `cycles.lancerNouveauCycle`,
  `obtenirJoursRattrapables` supprimé, `creerSouscription` envoie `dateDebut` ;
  types `ProchainCycle`, `CycleAvecJours.estBoucle` / `joursRappel`,
  `ApercuRetraitCotisation.cycleEnCoursBoucle`, statut `a_venir`,
  notification `fin_cycle` ; `JourRattrapable` supprimé.
- Hooks : `useProchainCycle`, `useLancerNouveauCycle`, `useSouscriptionActive`,
  `useRappelsFinCycle` ; `useJoursRattrapables` supprimé.
- `utils/dates.ts` : `ajouterJoursISO`, `ecartJoursISO`,
  `calculerDateFinCycle` (même règle que le serveur, pour l'affichage),
  `jourDuMoisISO`, `moisCourtISO`.
- Composants : `SelecteurDateDepart` (nouveau) ; `CarnetDuMois` réécrit
  (jours du cycle seulement, jour du mois lu dans `datePrevue`, mois rappelé
  au début et au 1er) ; `cotiser/SectionJoursRattrapables.tsx` supprimé.
- Écrans : `choisir-mise` (jour de départ, écran défilant),
  `nouveau-cycle.tsx` (nouveau : jour de départ + garder/changer la mise),
  Cotiser (sélection des jours à payer, « tout le reste du cycle », message
  « cycle bouclé », lien vers nouveau cycle s'il n'y en a pas), accueil
  (carte « nouveau cycle ? » quand il n'y a pas de cycle, quand il est bouclé
  ou à `max(joursRappel)` jours de la fin ; « prochain cycle prévu »), Retirer
  (texte « cycles non bouclés / bouclés »), notifications (icône `fin_cycle`).
- Démo : jours 3 à 11 « à payer » (en retard) au lieu de « perdu »,
  `lancerCycleDemo`, aperçu de retrait selon `estBoucle`. Pas de rappels
  programmés en démo (dates figées).
- Constantes : `DELAI_MAX_DEPART_JOURS` = 30 (même limite que le serveur),
  `HEURE_RAPPEL_FIN_CYCLE` = 9.
- Backend (petit ajout) : `GET /cycles/en-cours` renvoie `joursRappel`
  (lus dans les paramètres) pour que le mobile n'écrive aucun délai en dur.

### Vérifications lot 2 (sorties réelles, 14/12/2026)
- `.expo/types/router.d.ts` était périmé sur ce PC (erreurs de routes
  typées déjà présentes) : régénéré avec un `npx expo start` court.
- Mobile : `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0.
- Backend : `npx jest` → 20 suites, 390 tests passés ; `npx eslint src test`
  → exit 0 ; `npx tsc -p tsconfig.build.json --noEmit` → exit 0.
- **Rien testé sur téléphone** (ni Expo Go, ni APK) ; le mobile n'a pas de
  tests automatiques.

### ⚠️ Ne pas déployer le backend seul
Le mobile actuel appelle `GET /cycles/jours-rattrapables` (supprimé) et
affiche le carnet par jour du mois : déployer le lot 1 sur Render **avant**
le lot 2 mobile casserait l'écran Cotiser de l'APK. Déployer les deux ensemble.

### Par où reprendre
1. Pédro : relire le diff (backend + mobile).
2. Base : remettre Neon à zéro si besoin, `npm run migration:run`,
   `npm run seed` (paramètres `rappel_fin_cycle_1/2` compris).
3. Tests en mode démo (Expo Go) : choix de la mise et du jour de départ,
   carnet, Cotiser (jours en retard / à venir, « tout le reste du cycle »),
   écran Nouveau cycle.
4. Tests en mode réel : souscription avec jour de départ futur (cycle
   « à venir » → l'accueil affiche « prochain cycle prévu »), paiement en
   avance, retrait (pénalité / pas de pénalité si cycle bouclé, cycle arrêté
   après un retrait sur cycle bouclé), rappels (autorisation demandée, puis
   notification à 9 h à J-5 / J-2 ; toucher → écran Nouveau cycle).
5. Déployer backend + nouvelle APK **ensemble**, puis commit par Pédro.

---

## Session du 12/12/2026 (suite 4) — annuler un dépôt en attente (PLAN, rien codé)

### Où on s'est arrêté
1. **Retour automatique après paiement** (suite 3, codé) : il reste le test
   dans Expo Go **après avoir désinstallé l'APK « My Cash »** (sinon Android
   ouvre l'APK, ancienne build, d'où « Unmatched Route » — confirmé par Pédro).
   Lancer `npx expo start --tunnel -c`, faire un dépôt sandbox, envoyer à
   Claude les lignes `[RETOUR PAIEMENT] adresse attendue : …` et
   `[LIEN ENTRANT] …`. Question ouverte : pourquoi l'adresse était en
   `tontinemobile://` et pas `exp://` (Expo Go doit donner `exp://`). Puis
   nouvelle build EAS `preview`.
2. **Bouton « Annuler le dépôt »** : plan ci-dessous, à finir de valider.

### Le problème
Page de paiement fermée sans payer → l'app interroge le serveur toutes les
3 s pendant 2 min (`POLLING_TRANSACTION_DUREE_MAX_MS`), sans moyen d'arrêter.
La transaction reste `en_attente` côté serveur, ce qui :
- bloque les jours de cotisation ciblés (409 « jour déjà dans une autre
  transaction en attente » si on relance d'autres jours qui en contiennent) ;
- fait réutiliser la transaction par l'anti double-clic (< 10 min, même
  montant) avec `urlPaiement: null` → l'app ne rouvre pas la page de paiement.
D'où une annulation **côté serveur**, pas seulement dans l'app.

### Plan
**Backend**
1. `POST /transactions/:id/annuler` : membre propriétaire (404 sinon), dépôt
   `en_attente` seulement (409 sinon).
2. Avant d'annuler, relire FedaPay (`lireTransaction`) : `approved` →
   `confirmer` (l'app affiche le succès) ; `declined`/`canceled` → `echoue` ;
   `pending` → `annule` ; FedaPay injoignable → `annule`. Dans une transaction
   base avec verrou `pessimistic_write`, comme le webhook.
3. Filet existant : un webhook `approved` arrivé après coup confirme quand
   même la transaction (`webhook-fedapay.service.ts`, `traiterEvenement` ne
   s'arrête que sur `reussi`). L'argent n'est jamais perdu.
4. Tests (service, droits).

**Mobile**
1. Bouton secondaire « Annuler le dépôt » sur `EcranAttentePaiement`
   (`components/EtatsPaiement.tsx`), avec confirmation : « Annuler ce dépôt ?
   Si vous avez déjà validé le paiement sur votre téléphone, il sera quand même
   pris en compte. »
2. Clic : arrêter l'attente, appeler la route, revenir à la saisie + toast
   « Dépôt annulé » (ou succès si FedaPay dit `approved`).
3. Le suivi du paiement est copié-collé dans `cotiser.tsx`,
   `projets/nouveau.tsx`, `projets/[id]/deposer.tsx` → proposition : hook
   commun `useSuiviPaiement` (modèle : `useFluxRetrait`). **Accord de Pédro à
   confirmer.**
4. Libellés dans `libelles.ts`, `transactions.annulerTransaction` (+ démo).

### Décisions de Pédro
- **1 → B** : nouveau statut **`annule`** dans `StatutTransaction`
  (`common/enums/statut-transaction.enum.ts`). À faire : migration (vérifier
  si la colonne est un enum PostgreSQL ou un varchar), affichage « Annulé »
  dans l'historique mobile (types `Transaction.statut`), vérifier le rapport,
  l'anti double-clic (ne cherche que `en_attente` : OK) et le webhook (doit
  confirmer une transaction `annule` si FedaPay dit `approved`).
- **3 → OK** : projet dont le 1er dépôt est annulé = reste à 0 (pas de
  suppression directe).

### Point 2 — OUVERT (Pédro : « comment on peut régler ça ? »)
Risque : avec MTN/Moov, le membre valide le paiement sur son téléphone
**après** avoir annulé dans l'app. Le webhook confirme alors le dépôt ; si
entre-temps il a relancé un dépôt sur les mêmes jours de cotisation, ces
jours seraient payés deux fois. Pistes :
- a) **Annuler aussi chez FedaPay.** Le SDK (`node_modules/fedapay/src/Transaction.ts`)
  n'a pas de méthode « cancel », seulement `update` et `delete`. À tester en
  sandbox : `Transaction.update(id, { status: 'canceled' })` ou `delete` sur
  une transaction `pending`. Si FedaPay refuse ensuite le paiement, le
  problème disparaît. Point incertain (doc FedaPay à lire).
- b) **Rendre la confirmation tardive sans danger** : si une transaction
  `annule` est confirmée par le webhook et que ses jours sont déjà payés,
  l'argent n'est pas perdu : il va au solde (écriture de cotisation sans
  marquer les jours deux fois) et le membre reçoit une notification.
  Se rapproche de la demande 7 (paiement en avance).
- c) **Délai de prudence** : après une annulation, refuser pendant quelques
  minutes un nouveau dépôt sur les mêmes jours (message clair).
- Avis de Claude : **a si FedaPay le permet, sinon b** (b reste utile comme
  filet même avec a). c gêne le membre honnête.

### Par où reprendre
1. Pédro choisit pour le point 2 (a / b / c) et confirme le hook `useSuiviPaiement`.
2. Claude vérifie la doc FedaPay (annulation d'une transaction `pending`).
3. Code, tests, lint (sorties réelles), mise à jour de ces deux fichiers.

---

## Session du 12/12/2026 (suite 3) — retour automatique dans l'app après paiement (CODÉ, non commité)

Demande de Pédro : après un paiement FedaPay, il fallait fermer la page à la
main. Plan présenté puis accepté.

### Principe
L'app calcule elle-même son adresse de retour (`Linking.createURL("paiement-retour")`) :
`tontinemobile://paiement-retour` (APK) ou `exp://xxxx.exp.direct/--/paiement-retour`
(Expo Go). Elle l'envoie avec le dépôt ; le serveur la passe à FedaPay dans le
`callback_url` (`/api/v1/paiement/retour?app=<encodée>`) ; la page de retour
redirige vers l'app ; `WebBrowser.openAuthSessionAsync` ferme alors le
navigateur tout seul. Rien n'est stocké en base. Le résultat du paiement vient
toujours du webhook (l'écran passe en attente de confirmation comme avant).

### Backend
- `common/utils/retour-paiement.util.ts` : `estUrlRetourAppValide` (schémas
  `tontinemobile:`, `exp:`, `exps:` ; ≤ 500 caractères ; ni espace ni caractère
  de contrôle), `construireUrlCallback`, `echapperHtml`.
- `common/dto/url-retour.dto.ts` : `AvecUrlRetourDto` (`urlRetour` facultatif),
  étendu par `CreerDepotDto`, `CreateEpargneDto`, `AjouterDepotEpargneDto`.
  Adresse refusée = ignorée sans erreur (page simple).
- `depot.service.ts`, `epargne.service.ts` (`creerDepotFedaPay` reçoit `urlRetour`).
- `paiement-retour.controller.ts` : `pageRetourPaiement(app)` ; avec `app`
  valide : lien échappé + `window.location.replace` + bouton « Revenir dans
  l'application ». Sans `app` : page d'avant.
- Tests : `retour-paiement.util.spec.ts` (nouveau) + `callbackUrl` dans les
  specs dépôt et épargne.

### Mobile
- `utils/paiement.ts` : `urlRetourPaiement`, `ouvrirPagePaiement`
  (`openAuthSessionAsync`), `estLienRetourPaiement`.
- `api/depots.ts`, `api/epargnes.ts` : envoient `urlRetour` (pas en démo).
- `cotiser.tsx`, `projets/nouveau.tsx`, `projets/[id]/deposer.tsx` :
  `openBrowserAsync` → `ouvrirPagePaiement`.
- `app/+native-intent.tsx` : le lien `…/paiement-retour` ne navigue pas
  (`null`) ; si l'app avait été fermée → accueil (`/`).

### Premier test de Pédro (Expo Go) : « Unmatched Route »
- Le paiement a réussi et l'app a bien été rouverte, mais sur « Unmatched
  Route » : le lien n'a pas été arrêté par `+native-intent.tsx` (cause pas
  encore connue ; possible : Metro lancé avant la création du fichier).
- Correction : vraie route de secours `app/paiement-retour.tsx` (déclarée
  dans `_layout.tsx`) qui fait `router.back()` (ou `/` s'il n'y a rien
  derrière). Trace `[LIEN ENTRANT]` (dev seulement) dans `+native-intent.tsx`
  pour voir le lien reçu.
- À refaire : relancer Expo avec `npx expo start --tunnel -c`, retester,
  regarder la trace dans le terminal.
- 2e test (Expo Go, l'APK est aussi installée) : même écran, avec
  « tontinemobile:///paiement-retour ». L'écran « Unmatched » d'Expo Router
  affiche `Linking.createURL(chemin)` : dans Expo Go ce serait `exp://…`. Donc
  cet écran venait très probablement de l'**APK** (ancienne build, sans écran
  de secours), ouverte par le lien `tontinemobile://`. Reste à savoir pourquoi
  le lien était en `tontinemobile://` : trace `[RETOUR PAIEMENT] adresse
  attendue` ajoutée dans `ouvrirPagePaiement` (dev seulement).
- **Confirmé par Pédro** : l'écran « Unmatched Route » s'affichait bien dans
  l'APK « My Cash », pas dans Expo Go.

### Vérifications (sorties réelles)
- Backend : `npm test` → 20 suites, **362 tests passés** ; `npx eslint src test`
  → exit 0 ; `npx tsc -p tsconfig.build.json --noEmit` → exit 0.
- Mobile : `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0.
- **Pas testé** sur téléphone (ni Expo Go, ni APK).

### À tester
1. Redéployer le backend sur Render (pas de migration).
2. Expo Go : cotiser → payer en sandbox → le navigateur doit se fermer seul et
   l'écran « confirmation » s'afficher. Pareil : nouveau projet, dépôt sur projet.
3. Si Chrome bloque la redirection automatique : le bouton « Revenir dans
   l'application » doit marcher.
4. Fermer la page à la main doit toujours marcher (comme avant).
5. APK : nouvelle build EAS `preview`, même test.
6. Swagger : `GET /api/v1/paiement/retour?app=https://google.com` → page simple.

---

## Session du 12/12/2026 (suite 2) — paramètres système sécurisés (CODÉ, non commité)

Demande de Pédro : changer la mise minimale par l'API est possible, mais la
route `PATCH /parametres-systeme/:cle` n'avait aucun contrôle. Fait sans plan,
à sa demande.

### Problèmes corrigés
1. Aucune vérification de la valeur (« abc », « -5 » acceptés → erreurs 500
   ensuite). → `regles-parametres.ts` : `REGLES_PARAMETRES` (entier min/max ou
   pourcentage 0-100, 2 décimales, point obligatoire) et
   `normaliserValeurParametre` (400 avec message clair, valeur normalisée :
   « 0750 » → « 750 »). Paramètre sans règle : texte non vide ≤ 255.
2. Aucune trace. → `create` et `update` journalisent dans `actions_admin`
   (`TypeActionAdmin.CREER_PARAMETRE` / `MODIFIER_PARAMETRE`, entité
   `parametre_systeme`, détails `avant`/`apres`), dans la même transaction.
   Pas de journal si rien ne change.
3. La clé pouvait être renommée (`PartialType` du DTO de création). →
   `UpdateParametreSystemeDto` n'a plus que `valeur` et `description` (un
   `cle` envoyé est refusé : `forbidNonWhitelisted`). Corps vide → 400.
4. `POST` écrasait une clé existante (`save` = mise à jour). → 409.

Pas de migration (`action` est un varchar). Le module importe `ActionAdmin`.
Les suppressions restaient déjà journalisées (`DELETE /admin/parametres-systeme/:cle`).

### Vérifications (sorties réelles)
- `npm test` → 19 suites, **334 tests passés** (25 nouveaux :
  `regles-parametres.spec.ts`, `parametre-systeme.service.spec.ts`).
- `npx eslint src test` → exit 0 ; `npx tsc -p tsconfig.build.json --noEmit` → exit 0.

### À tester (Swagger, admin)
- `PATCH /parametres-systeme/mise_minimale` `{ "valeur": "abc" }` → 400 ;
  `{ "valeur": "1000" }` → 200 ; `{ "cle": "x" }` → 400.
- `PATCH /parametres-systeme/retenue_epargne_echeance` `{ "valeur": "2,75" }` → 400 (virgule).
- `POST /parametres-systeme` avec `mise_minimale` → 409.
- Journal : `GET /admin/...` des actions, ou table `actions_admin`.

---

## Session du 12/12/2026 (suite) — étape 1 : mise ≥ 500 + CGU/PC (CODÉ, non commité)

### Décisions de Pédro
- Mise : tout entier ≥ 500. Textes rangés dans le code du backend (reco 1).
  Écran « accepter les nouvelles conditions » fait tout de suite (reco 2).
  Tableau de la politique → liste. Anciennes versions de l'app : tant pis (dev).
- Neon : Pédro **remet la base à zéro**, puis `npm run migration:run` et
  `npm run seed` (le seed met `mise_minimale` à 500).

### Backend
- `souscription.service.ts` : `lireMiseMinimale()` (plus de `.catch(() => 200)`,
  `TODO(decision)` retiré), `regles()` ; route `GET /souscriptions/regles`
  (déclarée avant `GET /souscriptions/:id`). Seed : `mise_minimale` = 500.
- Nouveau module `src/documents-legaux/` : `types-document.ts`
  (`TypeDocumentLegal`, `DocumentLegal`), `textes/cgu.ts` et
  `textes/confidentialite.ts` (générés depuis `TEXTES_LEGAUX_PROJET.md`,
  version `'1'`), entité `AcceptationDocument`, `DocumentsLegauxService`
  (`lister`, `verifierVersions`, `enregistrerAcceptations`, `accepter`,
  `documentsAAccepter`), `GET /documents-legaux` (public),
  `VersionsAccepteesDto`.
- Migration `1796300000000-AcceptationsDocuments` : table
  `acceptations_documents` (unique membre + type + version, FK membres).
- Auth : `InscriptionDto extends VersionsAccepteesDto` ; `inscrire` vérifie
  les versions avant tout, enregistre l'acceptation dans la transaction ;
  `profil` renvoie `documentsAAccepter` (type `ProfilMembre`) ;
  `POST /auth/accepter-documents` (204).
- Tests : `documents-legaux.service.spec.ts` (9), inscription (versions
  périmées, acceptation dans la transaction), profil, souscription (499
  refusé, pas de valeur de secours, `regles`).

### Mobile
- API : `api/documentsLegaux.ts`, `auth.accepterDocuments`,
  `souscriptions.obtenirRegles` ; types `DocumentLegal`, `VersionsAcceptees`,
  `ReglesMise`, `Membre.documentsAAccepter` ; démo : `documentsLegauxDemo`
  (textes courts), `reglesMiseDemo`.
- Hooks (`useRequetes.ts`) : `useDocumentsLegaux`, `versionsDesDocuments`,
  `useAccepterDocuments`, `useReglesMise`. `useAuth` : `ParamsInscription.versions`.
- Composants : `CaseACocher`, `AcceptationConditions` (+ `ouvrirDocumentLegal`),
  `TexteDocumentLegal`.
- Écrans : `documents-legaux/[type].tsx` (lecture, connecté ou non),
  `accepter-conditions.tsx` ; inscription (case obligatoire, 400 « conditions
  ont changé » → textes rechargés et case décochée) ; choix de la mise
  (minimum du serveur, squelette/erreur pendant le chargement, mention
  « Minimum 500 FCFA »).
- `_layout.tsx` : routes déclarées ; `GateNavigation` laisse lire un texte à
  tout moment et impose `accepter-conditions` (sauf admin).

### Vérifications (sorties réelles, 12/12/2026)
- Backend : `npm test` → 17 suites, **309 tests passés** ;
  `npx eslint src test` → exit 0 ; `npx tsc -p tsconfig.build.json --noEmit` → exit 0.
- Mobile : `npx tsc --noEmit` → exit 0 (après régénération des routes typées
  par un `npx expo start` court) ; `npm run lint` → exit 0.
- **Pas testé** : la migration sur une vraie base, et les écrans sur téléphone.

### Limites connues
- Les membres créés par les seeds (démo, membre-solde) n'ont pas d'acceptation :
  à leur connexion, l'écran « Nos conditions ont changé » s'affiche (normal ;
  pratique pour le tester). L'admin n'est jamais bloqué.
- Juste après une connexion, la réponse de `/auth/connexion` ne contient pas
  `documentsAAccepter` : l'accueil peut s'afficher un instant avant la
  redirection (dès que `/auth/moi` répond).
- En mode démo, l'écran d'acceptation ne s'affiche jamais (`membreDemo` n'a
  rien à accepter).

### Par où reprendre
1. Pédro : relire `git diff` + nouveaux fichiers ; remettre Neon à zéro ;
   `npm run migration:run` ; `npm run seed` ; redéployer Render.
2. Tester : Swagger (`GET /documents-legaux`, inscription sans versions → 400,
   `GET /souscriptions/regles`), puis Expo Go (inscription avec la case,
   liens de lecture, mise 499 refusée, connexion du membre-solde → écran
   d'acceptation).
3. Commit. Ensuite : étude OTP (étape 2).

---

## Session du 12/12/2026 — nouvelles demandes de l'équipe de M. Roland

- Lot 2 mobile « plusieurs pays » : **testé et commité par Pédro** (`c388134`).
- Rien codé pendant cette session. Liste des demandes : `CLAUDE.md`, section 4.

### Analyse de Claude, par demande
- **Mise ≥ 500 F** : simple. `mise_minimale` vaut 200 dans `ParametreSysteme`
  → changer la valeur (pas de chiffre en dur). Question : que faire des membres
  qui ont déjà une mise < 500 (gardée ou à relever au prochain cycle) ? Et le
  `TODO(decision)` de `souscription.service.ts` : tout entier ≥ 500 ou
  multiples de 500 ?
- **CGU / politique de confidentialité** : case à cocher obligatoire à
  l'inscription, version + date d'acceptation enregistrées (migration).
  Questions : textes (rédigés par qui ?), les membres existants doivent-ils
  accepter à la prochaine connexion, nouvelle acceptation à chaque nouvelle
  version ?
- **OTP** : WhatsApp (API Cloud de Meta : compte Business vérifié, modèles de
  message approuvés, payant par message) ou Wirepick (SMS). Tout le monde n'a
  pas WhatsApp → idée : WhatsApp d'abord, SMS en secours. À étudier (prix,
  pays BJ/CI/TG) comme `ETUDE_PAIEMENTS_AFRIQUE.md`. Règle aussi la question 1
  (mot de passe / code de retrait oublié) et vérifie le numéro à l'inscription.
- **Cycle du jour au jour + fin des rattrapages + paiement en avance** :
  gros changement du cœur (cycles, tâche de clôture, fonds de caisse,
  pénalité option A, carnet mobile, rapport). Un seul plan avec « fin de
  cycle ». Questions :
  a) le cycle part de quel jour : inscription, premier dépôt, ou jour choisi ?
  b) du 15/01 au 14/02 inclus, ou jusqu'au 15/02 (le 15 compte deux fois) ?
  c) les 31 jours : on garde les coefficients quand la période fait 28-30 jours
     (ou 31 jours de calendrier, peu importe le mois) ?
  d) un jour non payé dans le cycle en cours reste-t-il payable jusqu'à la fin
     du cycle (seul le cycle terminé est bouclé) ?
  e) paiement en avance : seulement le cycle en cours, ou aussi les cycles
     suivants ? Fonds de caisse de chaque cycle prélevé quand ?
  f) retrait d'un argent payé en avance : pénalité de 5 % ?
  g) membres actuels : on termine leur cycle calendaire puis on passe au
     nouveau système ?
- **Score de fiabilité** : il faut d'abord les règles (régularité, retards,
  retraits avant terme…), qui le voit (membre, admin), à quoi il sert
  (accès aux groupes, aux prêts). Utile **avant** la tontine de groupe.
- **Tontine de groupe** (tontine rotative) : nouveau module complet.
  Questions : montant et fréquence, ordre de passage (tirage, choix, enchère),
  que se passe-t-il si un membre ne paie pas (garantie, exclusion, score),
  commission de la plateforme, qui crée le groupe. ⚠️ Limites de payout
  FedaPay : 1 000 000 XOF maximum et 3 par numéro par 24 h — une cagnotte de
  15 mains peut dépasser.
- **Épargne obligatoire** : attendre les détails.
- **Interface** : demander une liste précise (ou une maquette).

### Réponses de Pédro (12/12/2026)
- a) jour de départ **choisi par le membre**.
- b) Pédro penchait pour « jusqu'au 15/02 inclus ». Claude a expliqué que le
  15/02 serait alors dans deux cycles (fin de l'un, début du suivant) ou que le
  jour de départ glisserait (16, puis 17…). Proposition : 15/01 → 14/02 inclus.
  **En attente de confirmation de Pédro.** Autre point à trancher : jours 29,
  30, 31 (n'existent pas tous les mois) → proposition : choix limité de 1 à 28.
- c) oui, coefficients pour toujours compter 31 jours.
- d) jours manqués payables jusqu'à la fin du cycle en cours ; après, bouclé.
- e) fonds de caisse au premier dépôt ; avance seulement sur le cycle en
  cours ; la question « nouveau cycle ? » 5 et/ou 2 jours avant la fin
  devient centrale.
- f) ⚠️ Pédro dit qu'on ne retire qu'à la fin du cycle : **contredit** la
  décision du 02-03/12/2026 (pénalité de 5 % avant la fin, déjà codée). Pédro
  redemande à M. Roland. Rien changé.
- g) base de dev remise à zéro possible : pas de migration des données des
  membres actuels à prévoir.
- Groupes : questions transmises à M. Roland par Pédro.
- Mise : reste ouverte la question « tout entier ≥ 500 ou multiples de 500 ? ».

### Suite (12/12/2026) — ce qu'on fait sans M. Roland
- Mise : tout entier ≥ 500 (le `TODO(decision)` est tranché).
- Fichiers créés (documents, aucun code) : `TEXTES_LEGAUX_PROJET.md`
  (brouillon CGU + politique de confidentialité) et `PROMPT_LOVABLE.md`
  (maquette, nouvelle palette proposée).
- Constat : le mobile écrit la mise minimale **en dur** (`MISE_MINIMALE = 200`
  dans `constants/app.ts`) et le serveur a un secours `.catch(() => 200)` dans
  `souscription.service.ts`. Le plan les corrige.
- **Plan de l'étape 1 présenté, en attente de l'accord de Pédro** (voir la
  réponse de Claude : endpoint des règles de mise, migration des acceptations,
  `GET /documents-legaux`, écrans d'acceptation).

### Ordre (validé par Pédro le 12/12/2026)
1. Mise ≥ 500 (rapide) et CGU/PC (dès que les textes sont là).
2. Étude OTP (pour la réunion avec M. Roland), puis intégration.
3. Refonte des cycles (jour au jour, plus de rattrapage, paiement en avance,
   fin de cycle) : plan après les réponses a) à g).
4. Score de fiabilité, puis tontine de groupe.
5. Épargne obligatoire, prêts. Interface au fil de l'eau.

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
