# Passation

À lire après `CLAUDE.md`. La session la plus récente est en haut.

---

## Session du 31/12/2026 (fin) — passage à FeexPay : étude et plan faits, RIEN DE CODÉ

**À LIRE EN PREMIER pour reprendre.** Détail technique (adresses, tarifs, numéros de test) : `ETUDE_FEEXPAY.md`.

### Où on en est
- L'équipe a décidé d'utiliser **FeexPay**, car les retraits FedaPay bloquent (message exact de FedaPay jamais relevé).
- Pédro ne veut **pas écrire au support** : on code et on teste en mode test. L'équipe a déjà créé un compte (sûrement réel) ; le mode
  test demande un compte **à part**.
- Le plan ci-dessous est présenté. **Pédro n'a pas encore dit oui** : il a fait une pause. Lui redemander avant de coder F1.

### Le plan
FeexPay pour les dépôts **et** les retraits : avec deux fournisseurs, l'argent serait dans deux caisses séparées et les retraits seraient
refusés. FedaPay reste dans le code, ses moyens désactivés.
- **F1** : `src/feexpay/` (client, faux client pour les tests) et une commande d'essai : un dépôt, puis un retrait. Ni base ni app.
  **On ne passe à F2 que si ce retrait réussit.**
- **F2** : cotisations, projets et groupes. Aiguillage selon `moyens_paiement.fournisseur` (existe déjà), nouvelle colonne
  `transactions.fournisseur` (anciennes lignes = `fedapay`, relues chez FedaPay), moyens FeexPay ajoutés : une migration. En test, retraits
  envoyés vers un numéro de test. Clé `Idempotency-Key` sur chaque envoi. Normalement pas de nouvelle APK.
- **F3** : webhook signé, réseaux à page (Wave, Orange, Moov en Côte d'Ivoire), taux de frais par moyen (aujourd'hui un seul taux pour
  tous ; décider qui paie), passage en réel (adresse IP du serveur, activation des retraits : par l'équipe).

### Ce que Pédro doit faire
1. S'inscrire sur `https://sandbox-app.feexpay.me`, choisir un mot de passe.
2. Copier la clé privée (`test_key_…`) et l'identifiant de la boutique dans `Tontine_App_Backend/.env` du poste où l'essai sera lancé :
   `FEEXPAY_ENV=sandbox`, `FEEXPAY_API_KEY=`, `FEEXPAY_SHOP_ID=`. **Jamais dans le chat ni dans Git.** Plus tard (F2) : aussi sur Render.
3. Dire « c'est fait ». F1 peut être codé sans attendre la clé ; l'essai, non.

### À ne pas oublier pendant les tests
- Numéros de test seulement : `0197000000` réussit, `0197000001` échoue, `0197000005` attend ~20 s puis réussit.
- Faire un dépôt avant chaque retrait, **sur le même réseau**, assez grand pour couvrir aussi les frais. Les soldes déjà dans l'app viennent
  de FedaPay : FeexPay ne les connaît pas.

### Le reste du projet, par priorité (point fait avec Pédro le 31/12)
1. Avant l'ouverture au public : retraits (FeexPay), relecture des CGU et de la confidentialité par un juriste, paiements en réel.
2. Tests sur téléphone : retraits (cotisation, projet, cagnotte), groupes (retard, « Payer à sa place »), KYC test D et calendrier, vitesse
   (réouverture, mode avion, changement de compte) ; puis nouvelle APK.
3. Réponses de M. Roland : OTP (attendu le 29 ou le 30/12), compte oublié, dépôt au-delà de l'objectif, épargne obligatoire.
4. À coder ensuite : notifications push (Firebase à créer par Pédro), OTP puis double authentification du site, épargne obligatoire, prêts
   (FeexPay les interdit sans agrément), remboursement automatique du chef de groupe.
5. À décider : Render qui s'endort (UptimeRobot ou offre payante), déplacement à Francfort.
- Site admin sur téléphone : adapté (Membres, Transactions, Pays vérifiés à 390 px) ; pas vu sur un vrai appareil.
- Transactions n° 7, 12 et 15 : leur état est à regarder sur le site.

## Session du 31/12/2026 (suite) — site admin, lot C : pays, paiements et menu (CODÉ, commité et poussé)

- Accord de Pédro sur le plan et les 2 choix (fermeture = inscriptions seulement ; « Plus » sur téléphone). Règles : `CLAUDE.md`,
  « Pilotage, lot C ». Lot B en ligne (`52e44ba`).
- **Défaut corrigé** : fermer un pays aurait empêché ses membres, et l'admin, de se connecter (pays absent de la liste).
  **Tant que ce lot n'est pas en ligne, ne fermer aucun pays qui a des membres.**
- Vérifié : serveur `npm test` **615 passés**, `test:integrite` **84 passés** (nouveau : `pays.integrite-spec.ts`), `eslint`, `tsc` ;
  site **34 passés**, `lint`, `build`. Joué dans Chromium (base jetable) : coupures, refus du dernier retrait, fermeture du Bénin puis
  reconnexion de l'admin béninois, journal, menu et « Plus », de 320 à 1366 px.
- Pas vérifié : l'app mobile avec un pays fermé (lu dans le code seulement), Safari et Firefox.
- ⚠️ **Erreur pendant les essais** : dossier temporaire vidé, donc `migration:run`, `seed` et un serveur local lancés ~1 min sur **Neon**.
  Contrôlé table par table, en lecture seule : aucune migration, donnée ni paramètre modifiés. Le serveur a voulu relire 3 transactions
  chez FedaPay : refus 401 (clé du `.env` du Codespace refusée), rien changé. Règle ajoutée : `CLAUDE.md`, section 8.
- À regarder sur le site : ces 3 transactions (n° 7, 12 et 15), relues au démarrage (leur statut exact n'a pas été contrôlé).
- **Reprise** : Pédro vérifie le site en ligne. Les 3 lots du site admin sont terminés ; prochaine étape à choisir (`CLAUDE.md`, section 6).

## Session du 31/12/2026 — site admin, lot B : recherche, totaux, tri, export (CODÉ, commité et poussé)

- Accord de Pédro sur le plan du 30/12 : téléphones masqués et soldes inclus dans l'export. Règles et code : `CLAUDE.md`, « Pilotage, lot B ».
- Précisions par rapport au plan : « en attente » séparé en dépôts et retraits ; plus de 10 000 lignes = export refusé avec un message
  (pas coupé) ; n° FedaPay cherché en entier ; pas de total ni d'identité affichés pour un compte admin.
- Vérifié : serveur `npm test` **613 passés**, `test:integrite` **80 passés** (nouveau : `listes-admin.integrite-spec.ts`), `eslint`, `tsc` ;
  site **30 passés**, `lint`, `build`. Joué dans Chromium (base jetable, 45 membres, 300 transactions), avec la CSP de Vercel :
  recherche, totaux, lien « Retraits bloqués », tri, filtre KYC, 2 exports, journal ; largeurs de 390 à 1366 px sans débordement.
- Pas vérifié : ouverture du CSV dans un vrai Excel, vraies données, Safari et Firefox. Revenus et journal gardent leurs filtres de dates d'avant.
- Mise en ligne : aucune migration. Si Vercel finit avant Render, les pages Membres et Transactions peuvent montrer une erreur
  quelques minutes avec les nouveaux filtres.
- **Reprise** : Pédro vérifie le site en ligne et ouvre un export dans Excel. Ensuite lot C (plan d'abord).

## Session du 30/12/2026 — site admin, lot B : PLAN présenté (codé le 31/12, voir plus haut)

- Lot A mis en ligne le 30/12 (migration Neon, push, Render et Vercel déployés). L'affichage avec les vraies données reste à voir par Pédro.
- Accord donné par Pédro. Aucune migration ni dépendance prévue.
- **B1, transactions** : recherche (nom, téléphone, référence, n° FedaPay) ; totaux de toute la sélection, par devise (dépôts réussis,
  retraits réussis, en attente) ; filtre « en attente depuis plus d'1 h » (`RETRAIT_LENT_MS`), utilisé par le lien « Retraits bloqués » de
  l'accueil ; filtre de dates au fuseau du pays du membre (aujourd'hui : celui de la base, vu en lisant le code, pas testé).
- **B2, membres** : colonnes solde total (cotisation + projets + groupes) et KYC ; filtre KYC (dossier le plus récent, même règle que
  `lireEtatKyc`) ; tri par date, nom ou solde.
- **B3, export CSV** (transactions et membres) : filtres en cours, lisible par Excel en français, valeurs commençant par `=`, `+`, `-`, `@`
  neutralisées, 10 000 lignes au plus, noté dans `actions_admin` (qui, quand, filtres, nombre de lignes).
- **B4** : tableaux moins hauts sur ordinateur, téléphone inchangé.
- Routes prévues : `GET /admin/transactions/totaux`, `POST /admin/transactions/export`, `POST /admin/membres/export` (`export.service.ts`).
- **2 choix à valider** : téléphones masqués dans l'export, 4 derniers chiffres visibles (conseillé) ; soldes inclus dans l'export des
  membres (conseillé).
- Ordre : B1 et B2, puis B3 et B4 ; montrer le résultat à Pédro avant tout commit. Ensuite lot C.

## Session du 29/12/2026 — site admin, lot A : pilotage et vitesse (CODÉ, commité et poussé, migré sur Neon le 30/12)

- Demande de Pédro : site « plus administration » et plus optimisé. Analyse, plan en 3 lots (A, B, C), accord. Détail : `CLAUDE.md`,
  « Site administrateur », « Pilotage ».
- Vitesse : tableau de bord, revenus et fiche lisent la base en parallèle ; premier fichier du site 120 → 107 Ko compressés (gain modeste).
  Temps gagné en ligne **pas mesuré**.
- Vérifié : serveur `npm test` **603 passés**, `test:integrite` **73 passés** (nouveau : `pilotage.integrite-spec.ts`), `eslint`, `tsc` ;
  site **29 passés**, `lint`, `tsc`, `vite build`. Joué dans un navigateur (base jetable) : ordinateur, tablette, téléphone.
- Pas joué à l'écran : groupe en retard (compteur à 0), déblocage puis compteur qui baisse.
- « Retraits bloqués » ouvre **tous** les retraits en attente, y compris ceux de moins d'1 h.
- **Reprise** : voir la session du 30/12 (plan du lot B).

## Session du 27/12/2026 (suite 2) — navigation rapide du site admin (CODÉ, commité et poussé)

- Pédro a proposé 8 idées (Linear, Notion, Gmail…) ; 4 codées : Ctrl K, retour à la liste telle qu'elle était, raccourcis dans
  les infobulles, paramètres modifiés dans la ligne. Règles et idées écartées : `CLAUDE.md`, « Site administrateur ».
- Site seulement : ni serveur, ni migration, ni dépendance. Vérifié : **27 tests passés**, `tsc`, `lint`, `vite build` ; joué dans
  un navigateur (base jetable, 50 membres), grand écran, tablette et téléphone. Pas essayé : Mac (⌘ K), Safari, Firefox.
- Corrigé au passage : le champ de recherche d'une liste suit maintenant le retour du navigateur.

## Session du 27/12/2026 (suite) — animations courtes et réussite visible (CODÉ, commité et poussé)

- Fait : coche qui grandit (carnet, cases), réussite en deux temps (rond, coche ; le montant ne glisse pas, demande de Pédro), barre de progression qui avance,
  sortie du récapitulatif de Cotiser, entrées de page en 400 ms au plus (bienvenue compris), recherche du site admin lancée
  150 ms après la frappe (avant : 350). Règles : `CLAUDE.md`, section 3. Aucune migration ni dépendance.
- **Écarté par Pédro** : envoi des photos KYC avant le bouton final (reste comme avant). Reflet et étoiles : gardés tels quels.
- Vérifié : mobile `tsc`, `lint`, bundle Android ; site admin **23 passés**, `lint`, `tsc`. Joué dans un navigateur (version
  web, base jetable, réussite du paiement simulée). Pas joué : écran de réussite d'un retrait, recherche du site.
- Contenu qui descendait juste après l'affichage (écran « Dépôt réussi », vu par Pédro) : marge du haut appliquée trop tard
  par `SafeAreaView` ; `Ecran` utilise maintenant le hook. Validé par Pédro le 27/12.
- **À voir sur téléphone** : cocher et décocher des jours, « Sélectionner tout le reste du cycle » (30 coches d'un coup,
  fluide ?), un paiement réussi, un dépôt sur un projet puis retour (la barre avance).

## Session du 27/12/2026 — vitesse du mobile (étape 2) et groupes sur le site admin, lot 4 (CODÉ, commité et poussé)

- Pédro a proposé 10 idées de vitesse. Gardées : cache d'abord, préchargement, affichage immédiat, listes, annulation des
  recherches, onglets dès l'appui. Déjà faits : squelettes, polices. Inutiles ici : images (aucune ne vient d'internet).
  Règles : `CLAUDE.md` (« Vitesse du mobile, étape 2 » et « Lot 4 »). Aucune migration, aucune dépendance ajoutée.
- **Soldes toujours pas gardés sur le téléphone** (Pédro). Le carnet gardé contient la mise et les jours payés.
- Vérifié : serveur `npm test` **603 passés**, `test:integrite` **70 passés**, `eslint`, `tsc` ; mobile `tsc`, `lint`, bundle
  Android ; site admin **23 passés**, `lint`, `tsc`, `vite build`. Joué dans un navigateur, base jetable et faux FedaPay.
- Mesuré (navigateur, version web) : carnet affiché en ~0,8 s avec un serveur à 6 s de réponse ; sans cache ~3,9 s avec
  un serveur à 3 s. **Pas mesuré sur téléphone** ; l'écriture réelle du fichier n'a pas été essayée (absente du web).
- Pas joué : changement de son nom, bouton de déconnexion (l'effacement est vérifié avec une session expirée).
- La liste des groupes du site peut avoir jusqu'à 1 h de retard sur les clôtures (tâche horaire) ; la fiche est à jour.
- **Tests sur téléphone remis à plus tard** (Pédro, 27/12), à faire avant la prochaine APK :
  1. ouvrir l'app, attendre l'accueil, la fermer complètement, la rouvrir : le carnet apparaît tout de suite ;
  2. la rouvrir en mode avion : « Dernière mise à jour : … » au-dessus du carnet, aucun solde affiché ;
  3. se déconnecter, se connecter avec un autre compte : rien de l'ancien membre ne reste ;
  4. changer son nom, renommer un projet ; accepter l'ordre d'un groupe ;
  5. passer d'un onglet à l'autre ; faire défiler les notifications ;
  6. groupes (lots 3A et 3B) : **parcours principal testé par Pédro, OK** (27/12, 2 comptes) : invitation, entrée, ordre proposé
     et accepté, lancement, paiement, paiement en avance gardé jusqu'à la date du tour, cagnotte annoncée comme retirable au bon
     moment pour chacun. **Pas encore essayé** : aller au bout d'un retrait de cagnotte, un retard, « Payer à sa place » ;
  7. toujours à faire aussi : bannière de l'ordre, KYC test D.
- **Retraits bloqués côté FedaPay** (Pédro, 27/12) : aucun retrait mené au bout pour l'instant (cotisation, projet, groupe).
  Message exact de FedaPay pas encore relevé. Pistes : payouts à activer par e-mail à support@fedapay.com ;
  `npm run essai:retrait` pour voir la réponse sans passer par l'app.
- **OTP en pause** (Pédro, 27/12) : l'équipe de M. Roland étudie comment le gérer ; à reprendre peut-être le 29 ou le 30/12.
- **Reprise** : prochaine étape à choisir avec Pédro (`CLAUDE.md`, section 6), hors OTP.

## Session du 26/12/2026 (suite 2) — notifications de l'ordre et vitesse du mobile (commité, poussé, migré sur Neon)

- Demande de Pédro : prévenir les membres quand l'ordre est proposé, et le chef quand tous ont accepté ; rendre l'app plus
  rapide. Détail : `CLAUDE.md` (« Tontine de groupe », « Bannière des notifications », « Vitesse du mobile »).
- Vérifié : `npm test` **603 passés**, `test:integrite` **68 passés**, `eslint`, `tsc`, `lint`, bundle Android. Scénario A/B joué
  dans un navigateur : bannière à l'ouverture, pas répétée, chef prévenu app ouverte, toucher → bon écran.
- Mesures (navigateur, version de développement) : ouverture avec un serveur à 2 s de réponse ~4,3 s → ~2,2 s ; calcul par
  jour touché dans Cotiser 162 → 108 ms (processeur ralenti 4 fois). **Pas mesuré sur téléphone.**
- Soldes gardés sur le téléphone : **non pour l'instant** (Pédro, 26/12). Render à Francfort : pas décidé (`CLAUDE.md`, 5 ter).
- Migration `1797500000000-IndexParMembre` exécutée sur Neon le 26/12.
- **Reprise** : tests sur téléphone (bannière de l'ordre, vitesse, onglet Retirer à surveiller), puis lot 4 (groupes sur le site admin, plan à présenter).

## Session du 26/12/2026 (suite) — tontine de groupe, lot 3B : l'argent dans l'app, et 4 retouches (CODÉ, commité, poussé, migré sur Neon)

- Accord de Pédro sur le plan. Détail : `CLAUDE.md`, « Tontine de groupe », lot 3B.
- Retouches demandées : « (pour l'app) » enlevé à côté de « Fonds de caisse » ; carte du score avec une couleur de fond par
  niveau (bleu nuit, vert, framboise, bleu, doré) ; « Garder ma mise » centré ; départ du cycle suivant possible jusqu'à
  10 jours après la fin du cycle en cours (serveur et mobile).
- Aussi dans le même lot : code d'invitation déjà pris → un autre est tiré.
- Choix fait sans demander, à dire si Pédro n'est pas d'accord : la part du bénéficiaire dans son propre tour n'est plus
  demandée (elle lui reviendrait, et il paierait des frais pour rien).
- Vérifié : `npm test` 36 suites / **603 passés** ; `test:integrite` 6 suites / **67 passés** ; `eslint`, `tsc` serveur ;
  `tsc`, `lint` mobile ; bundle Android. Joué dans un navigateur, base jetable et **faux FedaPay** : payer un retard et un
  tour en avance, payer pour un membre, tout retirer, accueil, notification, nouveau cycle, 5 niveaux.
- Pas joué à l'écran : retrait partiel, blocage par le KYC, annulation d'un versement, échec d'un paiement.
  **Pas vu sur téléphone, aucun vrai paiement FedaPay** ; retraits toujours bloqués par l'erreur 403.
- Migration `1797400000000-NotificationGroupe` lancée sur Neon le 26/12, puis commit et push à la demande de Pédro.
- **Reprise** : essai de Pédro dans Expo Go (2 comptes, groupe de 2 mains). Ensuite lot 4 (site admin des groupes).

## Session du 26/12/2026 — tontine de groupe, lot 3A : les écrans pour former et lancer (CODÉ, commité, poussé)

- Accord de Pédro : plan en 3A (former, lancer) et 3B (argent) ; onglet « Cagnottes » ; titres de fiabilité visibles dans
  un groupe. Détail : `CLAUDE.md`, section « Tontine de groupe ».
- Vérifié : 602 tests unitaires, 65 tests d'intégrité, `tsc` et `eslint` serveur, `tsc` et `lint` mobile, bundle Android.
  Parcours complet joué dans un navigateur, deux membres, base jetable : créer, partager, rejoindre, ordre, accepter,
  lancer. **Pas vu sur téléphone.** Pas joué : quitter, retirer un membre, annuler, date de départ passée.
- L'app a besoin du nouveau serveur (`/groupes/apercu`), poussé en même temps le 26/12.
- ⚠️ Un groupe lancé avant le lot 3B ne peut pas être payé depuis l'app : pour les essais, choisir une date lointaine.
- **Reprise** : essai de Pédro dans Expo Go avec 2 comptes et un groupe de 2 mains, puis lot 3B.

## Session des 25-26/12/2026 — tontine de groupe, lot 2 : l'argent (CODÉ, commité, poussé, migré sur Neon)

- Plan et 4 points acceptés par Pédro. ⚠️ **Changement de plan** (Pédro, 25/12) : la commission porte sur la cagnotte
  **complète**, une seule fois à la clôture ; les rattrapages arrivent entiers. Règles et code : `CLAUDE.md`,
  « Tontine de groupe ».
- Exemple (5 mains à 10 000, 1 seul versement reçu) : 10 000 − 1 375 = 8 625 ; puis chaque rattrapage = 10 000 entiers.
- Personne n'a payé à la clôture : commission prise sur le premier argent reçu ensuite pour ce tour (vu par Pédro, accord le 25/12).
- **26/12 : le créateur paie à la place d'un membre** (accord de Pédro). Remboursement automatique du créateur : remis après
  le lancement. Colonne `paye_par_id` ajoutée à la migration du lot 2 (jamais lancée sur Neon).
- Choix faits sans demander, à dire si Pédro n'est pas d'accord :
  - somme versée en trop (dette déjà déduite entre-temps) : paie d'abord les autres dettes du payeur, le reste lui est rendu ;
  - groupe `termine` après le dernier tour, retards encore payables ;
  - notifications avec les types existants (`rappel_paiement`, `depot_confirme`, `retrait_effectue`) : les APK
    actuelles ne connaissent pas de nouveau type.
- Site admin : groupes dans le total dû (tableau de bord), fiche membre, transactions, revenus et paramètre. **Pas vu à l'écran.**
- Vérifications : `npm test` → 36 suites, **602 passés** ; `test:integrite` → 6 suites, **63 passés** ; `eslint src test`,
  `tsc` → exit 0 ; site admin `npm test` → **20 passés**, `lint`, `tsc` → exit 0. Migration lancée, annulée, relancée sur
  une base jetable ; routes essayées sur un serveur local (versement → 503 : pas de clé FedaPay dans le Codespace).
- **Aucun paiement réel chez FedaPay** : versements à essayer en sandbox, retraits bloqués par l'erreur 403.
- Migration lancée sur Neon le 26/12 (aucun groupe en base), puis commit et push à la demande de Pédro.
- **Reprise** : lot 3 (écrans mobiles des groupes), plan à présenter d'abord.

---

## Session du 24/12/2026 (suite 2) — tontine de groupe, lot 1 (CODÉ, commité, poussé, migré sur Neon)

- Plan et 4 points acceptés par Pédro. Règles et code : `CLAUDE.md`, « Tontine de groupe ».
- Ajouté au plan : cagnotte maximale en paramètre ; règles des groupes acceptées avec leur version ;
  nouvelle date au lancement seulement si la date prévue est passée ; départ à 60 jours au plus.
- Site admin : groupe de paramètres « Tontine de groupe », saisie d'une liste de nombres.
- Vérifications : `npm test` → 35 suites, **590 passés** ; `test:integrite` → 5 suites, **50 passés** ;
  `eslint`, `tsc` → exit 0 ; site admin `npm test` → **20 passés**, `lint`, `tsc` → exit 0. Migration
  lancée, annulée, relancée sur une base jetable ; routes HTTP essayées sur un serveur temporaire.
- Migration lancée sur Neon, puis commit et push à la demande de Pédro.
- Réponses de Pédro pour le lot 2 (commission 2,75 %, dettes déduites, versement à la date prévue) : `CLAUDE.md`.
- Render déployé et vérifié (`/groupes` → 401) ; Vercel pas vérifié.
- **(Périmé : lot 2 codé le 25/12, voir plus haut.)** Pédro a mis en pause après la présentation du plan (24/12). Il faut
  d'abord son accord sur le plan et sur 3 points (propositions de l'architecte) :
  1. payer des tours en avance : autorisé, argent gardé jusqu'à la date du tour ;
  2. argent reçu en retard par un membre qui a des dettes : il paie d'abord ses dettes ;
  3. frais FedaPay (versements et retraits) : à la charge du membre, comme ailleurs.
- Routes prévues : `POST /groupes/:id/versements`, `GET /groupes/:id/apercu-retrait`, `POST /groupes/:id/retraits`.
  Aussi : solde de groupe et commission côté admin, notifications (rappel 2 jours avant, retard, cagnotte reçue).
  Retrait testable avec le faux FedaPay seulement, tant que l'erreur 403 des payouts n'est pas réglée.
- **Plan du lot 2** (cagnotte − 2,75 % − dettes = solde de groupe du bénéficiaire). Choix techniques :
  - colonnes : `echeances_groupe.montant_paye` (dette déduite en partie possible), `tours_groupe` (statut, clôture),
    `groupes.taux_commission` (copié à la création), `transactions` et `ecritures_comptables`.`groupe_id`,
    `portefeuilles.solde_groupe` ; statut de groupe `termine` ; règles des groupes en version 2 ;
  - tour clôturé le jour prévu dès que tout est payé, sinon à la fin de ce jour ; par la tâche horaire, un paiement
    confirmé ou l'ouverture du groupe (Render endormi) ; une seule fois, sous le verrou du groupe ;
  - toute somme de cagnotte qui arrive à un membre en retard paie d'abord ses dettes, la plus ancienne en premier ;
  - paiement arrivé pour une échéance déjà réglée (dette déduite entre-temps) : rendu dans le solde du payeur, sans commission ;
  - retrait par groupe, code de retrait et plafond KYC comme ailleurs. `epargne_id IS NULL` ne suffit plus pour
    reconnaître une cotisation : ajouter `groupe_id IS NULL` (`portefeuille.service.ts`, `retrait.service.ts`, `score.service.ts`).

---

## Session du 24/12/2026 (suite) — tontine de groupe : étude (commitée avec le lot 1)

- Pédro a fait ses tests : « c'est bon pour le moment » (sans détail par test).
- Priorité choisie par Pédro : tontine de groupe. Étude, règles proposées, tables, lots et questions pour
  M. Roland : `ETUDE_TONTINE_GROUPE.md`. Point décisif : qui paie quand un membre reçoit puis ne paie plus.
- Règles données ensuite par Pédro : section 0 de l'étude. Plan du lot 1 (serveur, sans argent) présenté, accord attendu.
- Pas vérifié : texte de la BCEAO (inaccessible), conditions de Money Fellows (résumé de recherche seulement).
- Départ : `npm test` → 34 suites, 570 passés ; `eslint`, `tsc` et mobile `tsc`, `lint` → exit 0.

---

## Session du 24/12/2026 — « Mon score », refonte ludique (CODÉ, commité et poussé)

- Demande de Pédro, d'après les captures d'une application concurrente : score plus ludique et plus visible,
  **sans changer notre calcul** (`calcul-score.ts` intact). Règles : `CLAUDE.md`, « Score de fiabilité ».
- Serveur : `progression-score.ts` (+ tests), `ScoreService.scoreMembre`, nouveau
  `test/score.integrite-spec.ts`. Aucune migration. Route admin inchangée.
- Mobile : `app/mon-score.tsx`, `CarteScoreAccueil`, `BadgeNiveau`, `ParcoursNiveaux`,
  `hooks/useNouveauNiveau.ts`, `utils/niveauxScore.ts` ; `CarteScoreFiabilite` supprimé.
- Vérifications : `npm test` → 34 suites, **570 passés** ; `test:integrite` → **38 passés** ; `eslint`, `tsc`
  → exit 0 ; mobile `tsc` et `lint` → exit 0. Rendu vu dans un aperçu web temporaire (données d'exemple),
  **pas sur téléphone**.
- Ensuite (commité et poussé) : « Objectif atteint ✓ » des projets → icône trophée (`Pastille`, liste et détail).
- Carte du score de l'accueil (demandes de Pédro, commité et poussé) : moins haute (badge 36, phrase sur une ligne), fond
  bleu nuit et étoiles filantes derrière le texte (`CielEtoile`, réglages dans `constants/animations.ts`). `tsc`, `lint` → exit 0.
- ⚠️ Le serveur doit être déployé **avant** : avec l'ancien serveur, la carte de l'accueil ne s'affiche pas et
  « Mon score » montre une erreur. Les anciennes APK continuent de marcher avec le nouveau serveur.

---

## Session du 23/12/2026 (suite 6) — serveur plus rapide, étape 1 (CODÉ, commité et poussé)

- Pédro trouve le serveur lent même réveillé. Mesures (avant) : `/health` ~0,17 s ; `/pays` (1 requête SQL)
  ~0,33 s, et **~1,25 s après 15 s de pause** (connexion fermée au bout de 10 s, à rouvrir).
- Fait : connexion gardée 4 min (`typeorm.config.ts`), paramètres en mémoire
  (`parametre-systeme.service.ts`), lectures en parallèle dans `CycleService.enCours` / `prochain`,
  `PortefeuilleService.trouverMoi`, `AuthService.profil`, `ScoreService.lireDonnees`. Aucune migration ;
  dépôts et retraits : code inchangé, mais leurs taux viennent maintenant de la mémoire (60 s au plus).
- Vérifications : `npm test` → 33 suites, 553 passés ; `test:integrite` → 34 passés ; `eslint`, `tsc` → exit 0.
- **Remesuré le 24/12** (déployé) : `/pays` après 20 s de pause = **~0,36 s** (avant : ~1,25 s) ; `/health` ~0,2 s ;
  réveil de Render : 34 s. Reste ~0,15 s par requête SQL (distance Oregon - Francfort).
- Reste : étape 2 = Render à Francfort (`CLAUDE.md`, section 6).

---

## Session du 23/12/2026 (suite 5) — mode démo supprimé du mobile (CODÉ, commité et poussé)

- Demande de Pédro. Supprimés : `src/api/fixtures.ts`, `EST_MODE_DEMO` et tous ses blocs, la date figée,
  le profil EAS `demo`, la variable `EXPO_PUBLIC_MODE_DEMO` (`.env.example`, `eas.json`, types), et dans le
  README le mode démo et les « routes manquantes » (périmées). L'écran `outils-test` est gardé (développement seulement).
- La ligne `EXPO_PUBLIC_MODE_DEMO` d'un `.env` existant ne sert plus à rien : on peut l'effacer.
- Mobile : `tsc`, `lint`, `expo export --platform android` → exit 0. **Pas vu sur téléphone.**
- APK `preview` lancée par Pédro **avant** ce nettoyage (même comportement : le mode démo y est désactivé).
- Retraits FedaPay : e-mail d'activation déjà envoyé par un collègue, pas de réponse positive.
- Notifications push (pas codées), il faut : `google-services.json` (`com.pak05.tontine_mobile`), clé de
  compte de service FCM V1 à déposer sur expo.dev, `EXPO_ACCESS_TOKEN` sur Render. Plan à présenter.
- OTP : comparatif WhatsApp / SMS / Wirepick pour l'équipe :
  https://claude.ai/artifact/BBs8xTRsTL9kJjrmD1opAN (Wirepick négociable selon Pédro ; devis à demander).
- Présentation de WhatsApp pour l'OTP (prix par pays, mise en place) : https://claude.ai/artifact/UAs4aMGbodAD3zj2BvbkML

---

## Session du 23/12/2026 (suite 4) — saisie du code plus fluide (CODÉ, commité et poussé)

- Pédro : au dernier chiffre, l'écran changeait avant de voir le point se remplir. `ClavierCode`
  (définir, confirmer, retirer) : point rempli en fondu, pause `PAUSE_CODE_COMPLET_MS` (350 ms) avant
  l'envoi, « effacer » possible pendant la pause, consigne « Choisissez » → « Confirmez » en fondu.
  Réglages dans `constants/animations.ts`. Mobile : `tsc` et `lint` → exit 0. **Pas vu sur téléphone.**
- Correction du clavier (suite 3) poussée : `git log`, « le champ choisi reste visible ».

---

## Session du 23/12/2026 (suite 3) — clavier qui cachait le champ (CODÉ, commité et poussé)

- Vu par Pédro sur Retirer : le clavier couvrait le montant. `Ecran` ne gérait pas le clavier, et
  Android (bord à bord) ne réduit plus la fenêtre. Corrigé dans `Ecran` (règle : `CLAUDE.md`, section 3).
- Mobile : `tsc` et `lint` → exit 0 ; `expo export --platform android` → exit 0. **Pas vu sur téléphone.**
- À vérifier aussi : Paramètres (mot de passe, code de retrait), dont les champs sont dans une `FeuilleBasse`.
- Mis de côté par Pédro : retraits FedaPay (403, activation à demander) et plan des notifications push.

---

## Session du 23/12/2026 (suite 2) — retraits FedaPay (CODÉ, commité et poussé, à essayer)

- Demande de Pédro : « code moi tout ça, je vais tester ». Règles à retenir : `CLAUDE.md`, section 7,
  « Retraits (payouts) ».
- Défauts trouvés dans le code :
  1. en sandbox, le retrait partait vers le **vrai numéro du membre** avec `mtn_open`, alors que seuls
     64000001 et 66000001 réussissent (cause probable des refus du 21/12, **pas prouvée**) ;
  2. le statut d'un retrait n'était **jamais relu** : sans webhook, il restait en attente ;
  3. un délai dépassé à l'envoi mettait le retrait à `echoue`, alors que l'argent pouvait être parti ;
  4. l'erreur de FedaPay n'était pas écrite dans les logs (seulement « Request error »).
- Fichiers : `fedapay-client.impl.ts`, `paiement-direct.ts`, `transaction.service.ts`,
  `retrait.service.ts`, `retrait-epargne.service.ts`, `configuration.ts`, `validation.schema.ts`,
  `.env.example`, nouveau `scripts/essai-retrait-fedapay.mjs`. Aucune migration, mobile inchangé.
- Vérifications : `npm test` → 33 suites, **547 passés** ; `eslint src test` → exit 0 ;
  `tsc -p tsconfig.build.json` → exit 0 ; `test:integrite` → 3 suites, **34 passés**.
- **Aucun appel réel à FedaPay** : `FEDAPAY_SECRET_KEY` est vide dans le `.env` du Codespace.
- **Premier essai de Pédro (Expo Go)** : « Jeton de retrait invalide : identifiant manquant ».
  `emettrJetonRetrait` (`auth.service.ts`) ne mettait pas de `jti`, exigé par les deux services de
  retrait : aucun retrait ne pouvait passer. Corrigé (`jwtid: crypto.randomUUID()`) ; nouveau test sur
  le vrai jeton (les anciens fabriquaient le leur). `npm test` → **548 passés**.
- **2e essai (23/12, 13 h 01)** : `Payout.create` → **HTTP 403 « Opération non autorisée »**
  (mode `momo_test`). Les dépôts marchent avec la même clé : cause la plus probable = payouts **pas
  activés** sur le compte FedaPay (demande à support@fedapay.com, d'après leur doc). À confirmer par FedaPay.
  Le jeton sans `jti` bloquait tout avant FedaPay : la cause « vrai numéro » supposée plus haut pour
  les refus du 21/12 est donc douteuse.
- Pédro essaie directement dans Expo Go (pas de `essai:retrait` dans le Codespace), une fois Render redéployé.

---

## Session du 23/12/2026 (suite) — calendrier natif et erreur après « Plus tard » (CODÉ, commité et poussé)

- **Calendrier de la date de naissance** : Pédro n'aime pas celui fait maison → calendrier natif
  d'Android, à l'essai. Nouveaux fichiers `FenetreDateNaissance.android.tsx` (natif) et
  `FenetreDateNaissance.tsx` (iPhone / web : ancien calendrier) ; `LIB_VALIDER` ajouté. Aucune
  dépendance ajoutée. S'ouvre sur le 31/12 de (année en cours − 18) si rien n'est choisi. Pour
  revenir en arrière : supprimer le fichier `.android.tsx`.
- **Erreur dans le terminal après « Plus tard »** (KYC) : `verifier-identite.tsx` allait à l'accueil
  pendant que `GateNavigation` allait au choix de la mise ; les onglets, ouverts puis remplacés
  aussitôt, envoyaient `ROUTE_NAMES_CHANGED` dans le vide. Reproduit dans une mini-app web (mêmes
  onglets, même message), disparu avec la correction. Message de développement seulement (absent de
  l'APK). Corrigé : seul `GateNavigation` navigue (`_layout.tsx`, `propositionFinie`).
- Mobile : `tsc` → exit 0 ; `lint` → exit 0 ; `expo export --platform android` → exit 0.
- **Validé par Pédro** (« tout est bon »), puis commit et push à sa demande.

---

## Session du 23/12/2026 — Codespace remis à jour sur `main` (aucun code modifié)

- `main` du Codespace avancé jusqu'à `abfdaf9` (21 commits du PC) ; `npm ci` backend et mobile.
- Vérifications : serveur `npm test` → 33 suites, **526 passés** ; `eslint` et `tsc` → exit 0 ;
  mobile `tsc` (après régénération de `.expo/types`) et `lint` → exit 0 ; site admin → **19 passés**,
  `lint` et `tsc` → exit 0. `test:integrite` pas relancé.
- Branches locales `kyc-lot1` et `feat/score-fiabilite` supprimées (déjà dans `main` et effacées de GitHub).
- `CLAUDE.md` corrigé : KYC lot 2 en ligne, variables `STOCKAGE_S3_*` présentes sur Render.
- `tontine_mobile/.env` du Codespace : déjà sur Render, mode démo désactivé.

---

## Session du 22/12/2026 (suite 3) — cycle de chaque retrait dans le site admin (CODÉ, commité et poussé)

- Constat : `transactions.cycle_id` existait (18/12), mais `listerTransactions` et la fiche membre
  ne le renvoyaient pas.
- Plan accepté par Pédro, **sans filtre par cycle** : voir `CLAUDE.md`, « Site administrateur ».
  Serveur : `joindreCycleRetrait` dans `admin.service.ts` (2 requêtes), 2 tests dans
  `admin.service.spec.ts`. Site : `api/types.ts` (`CycleRetrait`, `StatutCycle`),
  `ListeTransactions.tsx`, `constants/libelles.ts` (`STATUTS_CYCLE`), nouveaux `utils/cycles.ts` et
  `utils/cycles.test.ts` (4 tests). Aucune migration.
- Vérifications : site admin `npm run lint` → exit 0 ; `npm test` → 5 fichiers, **19 passés** ;
  `npm run build` (tsc + vite) → exit 0. Serveur : `npm test` → 33 suites, **526 passés** ;
  `eslint src test` → exit 0 ; `tsc -p tsconfig.build.json` → exit 0.
- **Commit et push** à la demande de Pédro (code, puis notes ; sans mention de Claude).
- Pas vu à l'écran. Visible en ligne après push (Render + Vercel).

---

## Session du 22/12/2026 (suite 2) — message pendant le réveil de Render (CODÉ, commité et poussé)

- Constat : délai de 20 s + 1 relance de React Query ≈ 40 s, **avant** la fin du réveil (~50 s) →
  « Connexion impossible. Vérifiez votre réseau. » alors que le réseau marche.
- Plan accepté par Pédro (React Query `retry: 1` laissé tel quel) : voir `CLAUDE.md`, section 5,
  Mobile, « Réveil du serveur ». Nouveaux fichiers : `api/etatServeur.ts`,
  `hooks/useServeurEnReveil.ts`, `components/BandeauReveilServeur.tsx` ; modifiés : `api/client.ts`
  (`ErreurSansReponse`, relances des GET, messages dans `libelles.ts`), `app/_layout.tsx`,
  `constants/app.ts`, `constants/libelles.ts`. Serveur inchangé.
- Point incertain : Render garde-t-il la requête pendant le réveil ou la refuse-t-il ? Les
  relances couvrent les deux cas.
- Vérifications : mobile `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0. Pas de tests
  automatiques dans le mobile. **Pas vu sur téléphone.**
- À tester (Pédro) : laisser Render s'endormir (≈ 15 min sans requête : app fermée ; le site
  admin ne l'interroge que s'il est ouvert et utilisé, il n'a aucune vérification automatique),
  puis ouvrir l'app : bandeau / écran d'attente « Le serveur se réveille… », puis l'accueil sans erreur.
- **Commit et push** à la demande de Pédro (code mobile, puis notes ; sans mention de Claude).

---

## Session du 22/12/2026 (suite) — tri des dernières opérations, calendrier de la date de naissance (CODÉ, commité et poussé)

- Vérifications de départ : serveur `npm test` → 32 suites, **522 passés** ; `eslint` → exit 0 ;
  `tsc -p tsconfig.build.json` → exit 0 ; mobile `tsc` et `lint` → exit 0. (Un `tsc` sur tout le
  `tsconfig.json` du serveur montre 11 erreurs de types dans 4 `*.spec.ts`, hors build : non corrigées.)
- Pédro ne veut **pas faire l'OTP maintenant** (il faudrait de vrais numéros). Test D remis à plus tard.
- **Dernières opérations de l'accueil dans le désordre** (vu par Pédro) : `GET /ecritures-comptables`
  ne triait pas (ordre de la base = plus anciennes d'abord), et l'accueil garde les 5 premières :
  il montrait les **5 plus anciennes** opérations. Le Rapport (autre route, `ORDER BY date DESC`)
  était juste. Corrigé côté serveur : `findAll` trie `date DESC, id DESC` ; nouveau
  `ecriture-comptable.service.spec.ts` (2 tests). Mobile inchangé. **Visible seulement après push**
  (Render), aucune migration.
- **Date de naissance au calendrier** (Pédro : « une liste en bas, c'est pas bon pour choisir des
  jours ») : option A acceptée (calendrier fait maison plutôt que le sélecteur natif). Voir
  `CLAUDE.md`, section KYC. Nouveaux fichiers : `components/CalendrierDateNaissance.tsx` ;
  `ChoixDateNaissance` réécrit ; `GrilleCalendrier` + `sansNomPremierMois` ; libellés
  `LIB_KYC_CHOISIR_DATE`, `LIB_KYC_CHANGER_MOIS`, `LIB_KYC_CHANGER_ANNEE`, `LIB_ANNEE_PRECEDENTE`,
  `LIB_ANNEE_SUIVANTE` (supprimés : `LIB_KYC_JOUR`, `_MOIS`, `_ANNEE`, `_CHOISIR_JOUR`, `_CHOISIR_MOIS`).
  Les options `compact`, `sansLabel`, `enErreur` de `ChoixDansListe` ne servent plus (gardées).
- Serveur : `npm test` → 33 suites, **524 passés** ; `eslint src test` → exit 0 ; `tsc -p tsconfig.build.json` → exit 0.
- Mobile : `tsc` → exit 0 ; `lint` → exit 0. **Pas vu sur téléphone.**
- Pédro travaille sur son **PC Windows**, pas sur le Codespace : Expo se lance par
  `npx expo start`, **sans `--tunnel`** (`CLAUDE.md`, « Lancer en local », mis à jour).
- **Commit et push** à la demande de Pédro (un commit pour le code, un pour les notes ; sans
  mention de Claude). Render se redéploie seul (aucune migration).
- **Tri de l'accueil vérifié sur téléphone par Pédro : OK** (opération la plus récente en haut).
  Tests du KYC (calendrier, test D) **remis à plus tard** par Pédro (il faut un nouveau compte).
- À tester plus tard (Pédro) dans Expo Go : calendrier (années 2008 → 1900, année → mois → jour, réouverture
  sur le bon mois, « Septembre » tient dans sa case) ; après le déploiement de Render, accueil et
  Rapport montrent la même opération en premier.

---

## Session du 22/12/2026 — tests du KYC dans Expo Go ; envoi des photos corrigé (non commité)

- Vérifications de départ : serveur `npm test` → 32 suites, **522 passés** ; `eslint` → exit 0 ;
  mobile `tsc` et `lint` → exit 0.
- **Test A** (proposition à l'inscription, « Plus tard », bandeau) : **OK** (Pédro).
- **Test B** (envoi du dossier) : « Impossible de joindre le serveur » alors que Render répondait.
  Cause trouvée dans le code d'Expo : depuis le SDK 58, `fetch` = `expo/fetch`
  (`expo/src/winter/runtime.native.ts`), qui ne sait pas lire une photo jointe au format React
  Native `{ uri, name, type }` (`convertFormData.ts` : « Unsupported FormDataPart
  implementation ») ; `client.ts` changeait cette erreur en message réseau.
- Correction (accord de Pédro) :
  1. `api/kyc.ts` : `formulaire.append(champ, new File(photo.uri))` (`expo-file-system`).
  2. `expo-file-system` ajouté par `npx expo install` (~58.0.18). npm (Windows) retirait encore
     les champs `libc` du `package-lock.json` : reconstruit depuis Git + `expo-file-system` seul
     (4 lignes ajoutées, 3 retirées).
  3. `api/client.ts` : en `__DEV__`, `console.warn` de la vraie erreur avant le message générique.
- Vérifications : mobile `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0.
  **Pas encore retesté sur téléphone.**
- **Date de naissance en trois listes** (Pédro trouvait le champ texte « bizarre » ; option A
  choisie, plutôt que le sélecteur natif `datetimepicker` : couleurs du système, calendrier
  Android peu pratique pour une année de naissance, dépendance native) :
  - nouveau `components/ChoixDateNaissance.tsx` (Jour, Mois en toutes lettres, Année ; largeurs
    1 / 1,8 / 1,3) ; liste des années de (année en cours − 18) à 1900 ; une date impossible se
    choisit mais est refusée à la validation (« Cette date n'existe pas. ») ; incomplète →
    « Choisis le jour, le mois et l'année. » ; contrôle des 18 ans inchangé (app + serveur) ;
  - `ChoixDansListe` : `icone` facultative, `compact`, `enErreur`, `sansLabel` ; le texte
    d'attente est maintenant gris (aussi pour le choix du pays) ;
  - `utils/kyc.ts` : `formaterSaisieDate` et `dateSaisieVersISO` remplacées par
    `DateEnParties`, `dateComplete`, `datePartiesVersISO` ; `MOIS_LONGS` exporté de `utils/dates.ts`.
  - Mobile `tsc` → exit 0 ; `lint` → exit 0. Pas vu sur téléphone (largeur sur petit écran à
    vérifier : « Septembre » doit tenir).
- **Test B : OK** (dossier envoyé vers R2). **Test C** : validation sur le site OK, mais l'app
  ne suivait pas : bandeau resté « en cours », pas de point sur la cloche, notification visible
  seulement en ouvrant l'écran Notifications. Causes : notifications chargées une fois ;
  `refetchOnWindowFocus` sans effet sur téléphone (pas de `focusManager`) ; bandeau
  (`membre.kyc`, `/auth/moi`) et écran (`/kyc/moi`) lisaient deux sources ; rechargement KYC
  seulement dans l'écran Notifications.
- **Mise à jour automatique** (plan accepté : 30 s, message pour toute nouvelle notification) :
  `focusManager` + `AppState` (`_layout.tsx`) ; `useNotifications` toutes les 30 s au premier plan ;
  nouveau `hooks/useSuiviNotifications.ts` (toast : vert dépôt / retrait / KYC vérifié, rouge KYC
  refusé, bleu rappels ; plusieurs d'un coup → « N nouvelles notifications… » ; KYC → membre +
  `/kyc/moi` ; dépôt / retrait → `useInvaliderDonnees`) ; effet KYC retiré de `notifications.tsx` ;
  `useAuth` recharge le membre au retour au premier plan (≥ 60 s d'écart,
  `DELAI_MIN_RECHARGE_MEMBRE_MS`) ; `useMonKyc` synchronise `membre.kyc` dans le `queryFn`
  (réponse fraîche seulement : un cache ancien ne doit pas écraser un « vérifié » récent).
  Effet de bord : Render et Neon restent éveillés tant qu'une app est ouverte.
  Mobile `tsc` → exit 0 ; `lint` → exit 0. Pas vu sur téléphone.
- **Test C refait : OK** (Pédro). Test D remis à plus tard.
- **Flash du choix de la mise avant la proposition KYC** (vu par Pédro après l'inscription ; pas
  lié à Expo Go). Deux causes : `inscription.tsx` faisait `router.push("/choisir-mise")` lui-même ;
  et `ouvrirSession` ouvrait la session avec le membre **incomplet** de `POST /auth/inscription`
  (sans `kyc`, `documentsAAccepter`, `codeRetraitDefini`), `/auth/moi` arrivant après.
  Corrigé (mobile seulement) : navigation retirée de l'inscription (GateNavigation décide) ;
  `ouvrirSession` attend `/auth/moi` avant d'ouvrir la session (bouton qui tourne), au plus
  `DELAI_PROFIL_COMPLET_MS` (8 s) ; sinon membre incomplet comme avant, complété à la réponse.
  Même gain à la connexion (écran des conditions sans passer par l'accueil). Idée écartée pour
  l'instant : renvoyer le membre complet dès l'inscription / la connexion (serveur).
- **Commit et push** à la demande de Pédro : `e1a4b5c` (code mobile) et `6219c90` (notes),
  poussés sur `main`. Ensuite, nouvelle règle dans `CLAUDE.md` (section 1) : commit / push
  seulement sur demande explicite, et **aucune mention de Claude** dans Git. Ces deux commits
  (et d'anciens) portent encore une ligne `Co-Authored-By: Claude` : pas réécrits (il faudrait
  réécrire l'historique de `main` et forcer le push).
- Reste : test D (guide donné à Pédro dans la conversation : plafond baissé à 10000 pour voir l'encadré **puis remis à 100000**), puis commit par Pédro.

---

## Session du 21/12/2026 (soir) — KYC lot 2 (mobile) CODÉ, non commité ; âge minimum 18 ans

### Plan accepté par Pédro, avec ses réponses
1. Pièce d'identité : appareil photo **ou** galerie ; selfie : **appareil photo seulement** (caméra avant).
2. Proposition à l'inscription **avant** le choix de la mise.
3. Bandeau de l'accueil **sous les boutons** Cotiser / Retirer (« essayons comme ça »).
4. **18 ans minimum** (« il faut être majeur »). ⚠️ Changement de plan : Claude proposait de ne
   rien contrôler ; contrôle ajouté **côté serveur** (`AGE_MINIMUM_KYC`, 400) et côté mobile.

### Fait
- Serveur : `verifierDateNaissance` refuse un mineur ; `GET /kyc/moi` renvoie `ageMinimum` ;
  2 tests (« 18 ans demain » refusé, « 18 ans aujourd'hui » accepté).
- Mobile : voir `CLAUDE.md`, section KYC, « Lot 2 ». Nouvelle dépendance `expo-image-picker`
  (`npx expo install`), textes de permission dans `app.json`.
- `package-lock.json` du mobile : npm (Windows) retirait des champs `libc` ; reconstruit à
  partir de la version Git + les 2 paquets ajoutés (`expo-image-picker`, `expo-image-loader`),
  soit 22 lignes ajoutées et rien d'autre.
- Types de routes de ce PC régénérés (`npx expo start` lancé 90 s) : les 8 erreurs `tsc`
  d'avant ont disparu.

### Vérifications (sorties réelles, 21/12/2026)
- Serveur : `npm test` → 32 suites, **522 passés** ; `eslint src test` → exit 0 (après
  `--fix` de fins de ligne sur le test) ; `tsc -p tsconfig.build.json --noEmit` → exit 0.
  `test:integrite` pas relancé (Docker absent).
- Mobile : `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0. Pas de tests automatiques
  dans le mobile.
- **Pas testé** : rien n'a été vu sur un téléphone.

### À savoir
- Les membres **déjà inscrits** verront aussi la proposition une fois (au 1er lancement de
  cette version), avec « Plus tard ».
- L'âge est calculé sur la date UTC du serveur (pas le fuseau du pays) : au plus un jour
  d'écart le jour de l'anniversaire.
- Mode démo : statut « à faire », puis « en attente » après l'envoi (rien n'est envoyé).

### À faire (Pédro)
1. Tests dans Expo Go : en démo (proposition, « Plus tard », bandeau, formulaire, envoi),
   puis en réel une fois les `STOCKAGE_S3_*` copiées sur Render et le serveur poussé
   (envoi réel vers R2, validation et refus sur le site admin, notification, bandeau qui change,
   retrait au-delà de 100 000 F → encadré).
2. Relire, puis commiter et pousser (le contrôle des 18 ans part avec le serveur).
3. Ensuite : nouvelle APK (nouvelle dépendance native `expo-image-picker`).

### Suite : commit, Render, remise à zéro de Neon
- Commits `8c6812e` (code) et `10a9b1a` (notes), **poussés par Claude à la demande de Pédro**.
- Pédro a copié les `STOCKAGE_S3_*` sur Render et mis `tontine_mobile/.env` sur Render
  (`…onrender.com/api/v1`, vérifié sans l'afficher : `/api/v1` manquait au début).
- **Neon remise à zéro** (demande de Pédro) : `NODE_ENV=development npm run db:reset -- --force --yes`
  puis `NODE_ENV=development npm run seed:membre-solde` (garde-fous « production » du `.env`
  du PC, voir `CLAUDE.md`). Résultat : 23 migrations, 9 paramètres ajoutés, admin créé ;
  « Membre Test Retrait » : cycle terminé (01/11 → 30/11, 31000 cotisés) et cycle en cours
  (01/12 → 31/12, 21000 cotisés), retirable attendu 50000.
- `penalite_retrait_cotisation` revenue à 5 : **remise à 0 par Pédro** sur le site admin.
- Le membre test n'a pas de code de retrait : écran « définir le code » à la connexion.
- **Bandeau KYC plus visible** (Pédro, 22/12 : « passe trop inaperçu ») : fond et bordure
  colorés selon le statut, rond plein avec icône blanche, titre en gras (« Identité non
  vérifiée », « Vérification en cours », « Dossier d'identité refusé ») et action à droite
  (« Vérifier », « Voir », « Renvoyer »). Pas d'orange (réservé à l'action principale).
  Mobile : `tsc` → exit 0, `lint` → exit 0. Pas vu sur téléphone.

### 22/12 — bandeau sur une ligne, pénalité à 0 après chaque remise à zéro
- Bandeau KYC jugé trop haut par Pédro : ramené à **une ligne** (rond 26 px, titre en gras,
  action à droite), toujours fond et bordure colorés ; la phrase d'explication reste pour le
  lecteur d'écran. Mobile : `tsc` et `lint` → exit 0.
- Pénalité de cotisation : le seed seul ne suffisait pas (la migration `1795800000000` la crée
  à 5, et le seed n'ajoute que les absents). Nouvelle migration
  `1797100000000-PenaliteRetraitCotisationZero` : 0 **seulement si elle vaut encore 5** (un
  choix de l'admin n'est jamais écrasé) + nouvelle description ; seed à 0.
  **Exécutée sur Neon** (« executed successfully », `COMMIT` ; valeur déjà à 0, seule la
  description a changé). Serveur : `eslint`, `tsc` → exit 0.

---

## Session du 21/12/2026 (après-midi) — PC Windows : reprise, stockage R2, mise en ligne du KYC lot 1

Détails du stockage et de ce PC : « Suite du 21/12 », dans la session KYC juste en dessous.

- Vérifications : backend `npm test` → 29 suites, **500 passés** ; `eslint src test` → exit 0 ;
  mobile `lint` → exit 0 ; mobile `tsc` → **8 erreurs de routes**, propres à ce PC :
  `.expo/types/router.d.ts` (hors Git) date du 27/11 et ne connaît pas les écrans récents.
  Corriger : `npx expo start` une fois, puis relancer `tsc`.
- `penalite_retrait_cotisation` : était à **5** (remise par la remise à zéro du 18/12),
  **mise à 0 par Pédro** sur le site admin. Point 1 ci-dessous fait.
- **Payouts refusés par FedaPay** (vu par Pédro, 21/12) : **mis de côté par Pédro**, non
  diagnostiqué. Piste principale : le payout part vers le **numéro d'inscription** du membre
  (`creerEtEnvoyerPayout`), et la sandbox n'accepte que ses numéros de test (64000001…).
  Autres pistes : solde sandbox insuffisant, code `mode` du moyen de retrait. À reprendre avec
  le statut et le motif affichés par FedaPay.
- **Confirmé par Pédro** (déjà tranché, ne plus le présenter comme « à signaler ») : cycle de
  31 jours (du 15 au 14), jours non payés perdus à la fin du cycle, fonds de caisse montré,
  retrait sur le cycle en cours = cycle fermé. Autres questions à M. Roland : « on verra ».
- Feu vert : plan OTP WhatsApp ; cycle de chaque retrait dans le site admin ; meilleur
  message pendant le réveil de Render.
- **KYC** : retrouvé sur la branche `kyc-lot1` (session du matin, ci-dessous). Il
  remplace l'alerte sur les gros retraits.

### Mise en ligne du KYC lot 1 (accord de Pédro)
- Vérifications sur `kyc-lot1` (sorties réelles) : `npm test` → 32 suites, **520 passés** ;
  `eslint src test` → exit 0 ; `tsc -p tsconfig.build.json --noEmit` → exit 0.
  `test:integrite` **pas relancé** : Docker absent de ce PC (34 passés dans le Codespace).
- Neon : `migration:show` → seule `Kyc1797000000000` en attente ; `npm run migration:run` →
  « executed successfully », `COMMIT`.
- `kyc-lot1` fusionnée dans `main` **sur ce PC** (conflits seulement dans `CLAUDE.md` et
  `PASSATION.md`, réglés en gardant les deux sessions).
- **Reste (Pédro)** : les 5 `STOCKAGE_S3_*` sur Render, **puis** `git push origin main`
  (Render et Vercel se redéploient seuls). Ensuite : vérifier `/api/docs` (routes `/kyc`) et
  la page « Vérifications » du site. Tous les membres devront réaccepter la politique de
  confidentialité v2.

---

## Session du 21/12/2026 (matin) — KYC lot 1 (serveur + site admin) CODÉ, commité sur la branche `kyc-lot1` ; coût des codes décidé

### Nouvelles consignes de M. Roland (via Pédro)
- **Gros retraits** : pas de blocage si le membre a fait son **KYC**. ⚠️ Changement de plan :
  remplace l'alerte avant les gros décaissements (lot 2 du site admin).
- **Codes OTP** : SMS = 12 F chez son fournisseur, prix WhatsApp inconnu de lui → prendre le
  moins cher. Il voulait que le coût « ne se fasse pas sentir » au membre. Claude a refusé
  un prélèvement caché (pratique trompeuse, frais à annoncer). **Décision de Pédro** : le coût
  est payé **par l'app, sur le fonds de caisse** (aucun frais en plus pour le membre).

### Réponses de Pédro sur le KYC
1. Dossier : pièce d'identité recto/verso, selfie, nom complet, date de naissance, adresse.
2. Vérification **manuelle par un admin** sur le site.
3. Sans KYC vérifié : retraits jusqu'à un **plafond** (100 000 F par exemple) ; au-delà,
   message « KYC pas encore fait » ou « pas encore vérifié ».
4. KYC demandé **dès l'inscription**.

### Plan proposé — ACCEPTÉ par Pédro (21/12)
- Lot 1 : serveur (tables `dossiers_kyc` et `pieces_kyc`, paramètre
  `plafond_retrait_sans_kyc`, `GET /kyc/moi`, `POST /kyc`, routes admin valider/refuser
  journalisées, contrôle dans les retraits de cotisation et de projet) + page
  « Vérifications » du site admin + politique de confidentialité v2.
- Lot 2 : mobile (écran « Vérifier mon identité », `expo-image-picker`, état dans les
  Paramètres, message sur l'écran Retirer).

### Réponses de Pédro aux points ouverts (21/12)
1. Photos : **stockage externe** (option B), pas dans Neon. Fournisseur à choisir
   (code par l'API S3, compatible R2 / Supabase / autres).
2. Plafond : Pédro penche pour **par retrait** ; Claude a signalé le contournement
   (plusieurs retraits de 100 000 F) → **à confirmer**.
3. KYC **passable** à l'inscription (« Plus tard »), avec un **rappel sur chaque page**
   tant qu'il n'est pas fait.
4. Politique de confidentialité v2 (photos d'identité) : Claude rédige le brouillon.
5. Déclaration à l'APDP : à signaler à M. Roland.
6. Plafond **cumulé sur 30 jours** (confirmé par Pédro après explication du contournement).
7. Stockage : Pédro cherche le meilleur fournisseur ; Claude code tout le reste.

### Fait — lot 1 (serveur + site admin), commité sur la branche `kyc-lot1` (`b704f7a`, poussée par Claude à la demande de Pédro ; Render ne la déploie pas)
- Serveur : module `src/kyc/` (entités, `KycService`, `PlafondRetraitKycService`,
  `lireEtatKyc`, contrôleurs membre et admin, stockage S3 / non configuré / faux) ;
  migration `1797000000000-Kyc` ; paramètres `plafond_retrait_sans_kyc` et
  `duree_plafond_retrait_sans_kyc_jours` ; plafond branché dans les 2 aperçus et les 2
  retraits ; verrou du portefeuille ajouté au retrait de projet (avant celui du projet) ;
  `/auth/moi` et fiche admin renvoient `kyc` ; actions du journal `valider_kyc`,
  `refuser_kyc`, `consulter_photo_kyc` ; politique de confidentialité v2.
- Nouvelles dépendances : `@aws-sdk/client-s3`, `@types/multer` (dev).
- Site admin : pages Vérifications et dossier, carte KYC de la fiche membre, onglet « KYC »
  (7 onglets : barre du téléphone passée à 7 colonnes), paramètres KYC dans Paramètres ;
  le client montre maintenant le message des erreurs 503 (ex. stockage pas configuré).
- Ajout non demandé, signalé : la **durée** du cumul est un paramètre (30 jours), et chaque
  ouverture d'une photo par un admin est journalisée.

### Vérifications (sorties réelles, 21/12/2026)
- Serveur : `npm test` → 32 suites, **520 passés** (20 nouveaux) ; `test:integrite` →
  3 suites, **34 passés** (5 nouveaux, `test/kyc.integrite-spec.ts`) ; `eslint src test` et
  `tsc` → exit 0.
- Serveur démarré sur la base jetable : 7 routes KYC enregistrées ; requêtes réelles :
  `/kyc/moi` → `a_faire`, plafond 100000/30 j ; envoi sans selfie → 400 ; envoi complet sans
  stockage → 503 ; route admin par un membre → 403 ; `/auth/moi` renvoie `kyc`.
- Site admin : `tsc` OK, lint OK, **15 tests** passés, build OK.
- **Pas testé** : envoi vers un vrai stockage S3 (MinIO inaccessible depuis le Codespace) ;
  pages du site admin **pas vues à l'écran**.

### Points ouverts (KYC)
- Âge minimum : la politique de confidentialité dit « réservée aux majeurs », le code ne
  contrôle pas l'âge (pas décidé par M. Roland).
- Révoquer un KYC déjà validé (fraude découverte) : pas prévu.
- CGU : ne parlent pas encore du plafond sans KYC (seule la politique de confidentialité
  est passée en v2).
- Mobile (lot 2) : l'app actuelle affiche l'erreur 403 `KYC_REQUIS` comme un message
  d'erreur simple, et demandera de réaccepter la politique de confidentialité v2.

### Avant de commiter / mettre en ligne (dans cet ordre)
1. Choisir le stockage, créer un bucket **privé**, remplir les 5 `STOCKAGE_S3_*` dans le
   `.env` (Codespace) **et** dans les variables d'environnement de Render.
2. `npm run migration:run` sur Neon (`1797000000000-Kyc`) **avant** de pousser.
3. Fusionner `kyc-lot1` dans `main` (Render se redéploie seul, Vercel aussi).

### Par où reprendre (Pédro, le 22/12 au matin)
- ~~Pédro choisit le service de stockage~~ → fait (voir ci-dessous) ; Claude peut préparer le
  plan du lot 2 (mobile).

### Suite du 21/12 (après-midi, PC Windows de Refuge TIC)
- **Stockage : Cloudflare R2** (choix de Pédro ; Supabase écarté : pause après 1 semaine
  d'inactivité, 1 Go). Bucket privé `kyc`, jeton limité à ce bucket. 5 `STOCKAGE_S3_*`
  remplies dans le `.env` de ce PC. **Essai réel** (script hors du projet, aucune clé
  affichée) : envoi, lecture, contenu identique, suppression → OK ; `refuge-sauvegardes`
  → **403** (jeton bien limité). Pas encore fait : envoi d'une photo par `POST /kyc`.
- `npm install` lancé (`@aws-sdk/client-s3` manquait sur ce PC) ; `package-lock.json`
  remis comme avant (npm le modifiait sous Windows).
- ⚠️ `.env.example` modifié à la main (endpoint R2 réel + `kyc`, aucune clé) : à annuler
  (`git checkout -- .env.example`), ce fichier doit rester un modèle vide.
- Membre de test : `SEED_MEMBRE_PHONE` / `SEED_MEMBRE_PASSWORD` absents du `.env` de ce PC
  (étaient dans celui du Codespace). Conseil : numéro de test FedaPay `64000001`. Le seed
  ne crée pas de code de retrait (écran « définir le code » au premier lancement).
- **Ce PC** : pas d'identifiants GitHub (`git push` à faire par Pédro, connexion dans le
  navigateur, puis effacer `git:https://github.com` du Gestionnaire d'identification) ;
  `.expo/types/router.d.ts` périmé (8 erreurs `tsc` mobile, régler par `npx expo start`).
- ⚠️ Branche `main` : un commit de notes **local, non poussé** (`docs: reprise du 21/12…`),
  qui dit à tort « KYC : rien dans les fichiers » ; `PASSATION.md` modifié des deux côtés →
  conflit à la fusion de `kyc-lot1` → **réglé** à la fusion (voir session de l'après-midi).

---

## Session du 17-18/12/2026 — retrait sans pénalité, cycle fermé, choix du cycle (CODÉ, commité, poussé, migré)

Vérifications de départ : backend `npm test` → 29 suites, **511 passés** ; `eslint` → exit 0 ;
mobile `tsc` et `lint` → exit 0.

### Décisions (M. Roland via Pédro, puis Pédro)
⚠️ **Changement de plan** : remplace la pénalité des cycles non bouclés (14/12).
1. Retrait de tontine **à tout moment, sans pénalité** ; l'app garde seulement le fonds de caisse.
2. Après un retrait, **le cycle se ferme**, sans rattrapage (répond à la question 3).
3. Projets : règles inchangées pour le moment.
4. Pénalité : **paramètre `penalite_retrait_cotisation` à 0**, pas de code supprimé. Taux 0 →
   l'écran Retirer n'affiche rien sur la pénalité ; taux > 0 → il annonce le pourcentage.
5. **Choix du cycle du retrait gardé** (question 4).

### Constaté dans le code (lecture seulement)
- Taux à 0 aujourd'hui : l'écran Retirer afficherait quand même « pénalité de 0 % » en orange
  et la répartition « sans pénalité / soumis à la pénalité » (`estAnticipe` reste vrai).
- Le score compterait encore ces retraits comme « pénalisés » (`est_anticipe = true`,
  `score.service.ts`).
- `arreterCycleBoucle` (`transaction.service.ts`) ne ferme que les cycles **bouclés**.

### Réponses de Pédro (18/12/2026)
1. « Tout retirer » = vider **le cycle choisi**. ⚠️ Changement de plan : remplace la décision
   du 15/12 (le retrait total vidait tous les cycles).
2. Score : régularité comptée **jusqu'à la fermeture** du cycle, **et** un **malus** pour tout
   retrait avant la fin du cycle (même sans pénalité d'argent).
3. Le fonds de caisse revient à l'app, pas besoin que le membre retire tout d'abord.
4. Base Neon : remise à zéro acceptée pour cette étape.

### Corrections de Pédro au plan (18/12/2026)
- **Fonds de caisse = argent de l'app dès son prélèvement**, plus celui du membre (sert à
  renflouer la caisse de l'app). ⚠️ Changement : aujourd'hui il reste dans le solde du
  membre (« verrouillé ») jusqu'au retrait total (`liberation_fonds`).
- **Pas de retrait partiel sur un cycle en cours** : partiel seulement sur un cycle fini
  (sinon retirer 100 sur 1 000 fermerait le cycle). Sur le cycle en cours : « Tout retirer ».
- Plan « A + B ensemble » : OK.

### Dernières réponses et accord (18/12/2026)
- Cycle en cours **déjà bouclé** = cycle fini (partiel permis, sans malus).
- Pénalité (si remise > 0) : **seulement** « Tout retirer » d'un cycle en cours non bouclé.
- Fonds de caisse : à l'app, mais **gardé dans la barre de répartition** (le membre doit savoir).
- Accord pour coder.

### Fait (règles complètes : `CLAUDE.md`, « Retrait de cotisation par cycle »)
- Serveur : migration `1796900000000-RetraitParCycle` ; `retrait/cycles-retrait.util.ts`
  (argent par cycle) ; `RetraitService` réécrit (`preparerRetrait`, `cyclesRetirables`,
  `GET /retraits/cycles`, `cycleId` obligatoire) ; `confirmerRetrait` : écritures reliées
  au cycle, `fermerCycle`, plus de `liberation_fonds` ; solde sans le fonds ; score
  (régularité jusqu'à `ferme_le`, « bouclé » sur les 31 jours) ; tableau de bord admin
  (`fondsVerrouilles` retiré) ; seed `membre-solde` corrigé. Supprimés :
  `fonds-caisse.util.ts`, `repartirRetraitCotisation`, `calculerArgentPenalisable`.
- Mobile : `ChoixCycleRetrait`, écran Retirer réécrit (cycle → montant ou « Tout retirer »
  seul → aperçu), `useCyclesRetrait`, aperçu sans ligne de pénalité à 0 %, libellés « fonds
  de caisse, gardé par l'app » (plus « verrouillé »), mode démo adapté.
- Site admin : « argent dû aux membres » = soldes de cotisation (le fonds n'y est plus).
- Pas fait (non demandé) : afficher le cycle de chaque retrait dans la fiche admin.

### Vérifications (sorties réelles, 18/12/2026)
- Backend : `npm test` → 29 suites, **500 passés** ; `test:integrite` → 2 suites, **29 passés**
  (7 nouveaux : fonds hors du solde, « Tout retirer » qui ferme, partiel sur cycle bouclé ou
  fini, cycle réservé, cycles successifs, score) ; `eslint src test` et `tsc` → exit 0.
- Mobile : `tsc` et `lint` → exit 0. Site admin : lint OK, **15 tests passés**, build OK.
- **Pas vu à l'écran** : dans Chromium (web), l'app de démo reste sur la connexion (le
  stockage sécurisé n'existe pas sur le web) ; à vérifier dans Expo Go.

### Mise en ligne (18/12/2026, à la demande de Pédro)
- Neon : `npm run db:reset -- --force --yes` → 24 migrations dont `RetraitParCycle`, seed
  (9 paramètres ajoutés, 17 venus des migrations), compte admin recréé. Puis
  `npm run migration:run` → « No migrations are pending ». **Tous les comptes effacés.**
- Commit et push sur `main` (sans mention de Claude) : Render se redéploie seul.

### Par où reprendre (dans cet ordre)
1. ~~Site admin, page Paramètres : `penalite_retrait_cotisation` → **0**~~ (fait le 21/12) (la migration de 1795800000000
   l'a remise à 5 lors de la remise à zéro).
2. Attendre le déploiement de Render, se réinscrire dans **Expo Go**, tester : « Tout retirer » sur
   le cycle en cours, puis un retrait partiel sur un cycle fini (membre de test :
   `npm run seed:membre-solde`).
3. Nouvelle APK (l'ancienne ne peut plus retirer : `cycleId` obligatoire).
5. Signaler à M. Roland : le fonds de caisse reste montré au membre ; un retrait sur le cycle
   en cours le ferme (jours restants perdus).

---

## Session du 16/12/2026 (suite 4) — reflet de l'accueil plus fréquent (CODÉ, commité)

Demande de Pédro : répétition plus rapide, vitesse de la lumière inchangée.
- `REFLET_TOUR` (`constants/animations.ts`) : 7 700 → 5 200 ms, donc pause de 4 s → 1,5 s.
- `tsc`, `lint` → exit 0. **Pas vu sur téléphone.**
- M. Roland n'a encore répondu à aucune question (dit par Pédro le 16/12).

---

## Session du 16/12/2026 (suite 3) — site admin : Revenus et Paramètres (CODÉ, commité)

Demande et accord de Pédro. Aucune migration, aucun calcul de dépôt ou retrait modifié.
Description et règles : `CLAUDE.md`, « Site administrateur ».
- **Revenus** : total, par type, mois par mois, détail par membre, choix de la période.
  ⚠️ **Changement de plan** : pas de frais FedaPay ni de « résultat estimé » (frais à la
  charge du membre, dit Pédro). À vérifier sur le compte FedaPay : notre code n'ajoute
  aucun frais (0 %), c'est donc le réglage de FedaPay qui décide qui paie.
- **Paramètres** : groupes en français, fenêtre avant → après, changement journalisé.
  Lecture seule : `jours_par_mois` et les 2 paramètres de prêt (lus par aucun code).
- **Tableau de bord** : les fonds de caisse ne sont plus comptés comme dus aux membres.
- `CORS_ORIGIN` et session après rechargement : faits par Pédro.

Vérifications : backend `npm test` → 29 suites, **511 passés** ; `test:integrite` → **27
passés** ; eslint, tsc → exit 0. Site : lint → 0 erreur, **15 tests passés**, build OK.
Parcours dans Chromium sur base jetable (ordinateur, tablette, téléphone) : OK.
Pas essayé : affichage d'une vraie pénalité dans le site (couvert par les tests SQL).

- **Seed corrigé** : `npm run seed` remettait tous les paramètres à leur valeur d'origine ;
  il n'ajoute plus que les absents. Vérifié sur base jetable (valeur modifiée gardée).

Commits et push faits à la demande de Pédro. À faire : attendre Render, puis regarder le site en ligne.

---

## Session du 16/12/2026 (suite 2) — reflet de verre sur l'accueil (CODÉ, commité `5118a59`)

Demande de Pédro (« essaie et on verra ») : lumière qui glisse comme sur une vitre au soleil.
- Ordre : zone bleu nuit (1,3 s) → Cotiser (0,9 s) → Retirer (0,9 s) → pause (4 s).
  Durées dans `constants/animations.ts` (`REFLET_*`) ; force de la lumière : `intensite`
  dans `Bouton.tsx` et `FondFonce.tsx`.
- Nouveaux : `components/RefletVerre.tsx`, `hooks/useHorlogeReflet.ts` (une horloge
  commune, arrêtée hors de l'accueil ou si le téléphone réduit les animations). Aucun module ajouté.
- `tsc`, `lint` → exit 0. Vu en mode démo dans Chromium : ordre et coins arrondis corrects.
  **Pas vu sur téléphone** (fluidité, intensité).
- Idée possible : suivre l'inclinaison du téléphone (`expo-sensors`, nouvelle APK).

---

## Session du 16/12/2026 (suite) — texte blanc sur les boutons orange (CODÉ, commité `5118a59`)

Demande de Pédro, palette acceptée. ⚠️ **Changement de plan** : remplace la règle
« jamais de blanc sur l'orange ».
- Orange `#FF6B35` → `#D14711` (blanc : contraste 4,5 au lieu de 2,8), texte sur l'orange
  blanc, rouge `#C23030` → `#AD1A3A` (trop proche du nouvel orange), gris discret
  `#69778D` → `#637187`. App (`couleurs.ts`) et site admin (`styles.css`, `icone.svg`).
- `CarnetDuMois` : dans Cotiser, aujourd'hui (fond orange très clair) garde un chiffre
  bleu nuit. Site : icône du menu actif en blanc.
- Vérifications : mobile `tsc` et `lint` → exit 0 ; site `lint`, `test` (10 passés) et
  `build` → OK. **Pas encore vu sur téléphone.**
- **Site admin en ligne sur Vercel** (16/12, fait par Pédro) : la connexion marche. Aucune
  variable à régler : `vercel.json` relaie `/api/v1` vers Render. `API_CIBLE` (`.env`) ne
  sert qu'à `npm run dev`. Reste : `CORS_ORIGIN` sur Render (état non confirmé), et
  vérifier que la session tient après un rechargement de la page.

---

## Session du 16/12/2026 — site administrateur, lot 1 (CODÉ, commité)

Accord de Pédro le 16/12. Description et règles : `CLAUDE.md`, « Site administrateur ».
Mode d'emploi et mise en ligne : `tontine_admin/README.md`.

### Décisions
- Pédro : cookie httpOnly et hébergement **Vercel**.
  ⚠️ **Changement de plan** : remplacent `sessionStorage` et le site statique Render.
- `CORS_ORIGIN` sur Render = adresse Vercel. Le site marche sans (relais), mais cela
  empêche d'autres sites web d'appeler l'API depuis un navigateur.

### Vérifications (sorties réelles)
- Backend : `npm test` → 28 suites, **508 tests passés** ; `eslint src test` et
  `tsc -p tsconfig.build.json --noEmit` → exit 0. `test:integrite` non relancé
  (`transaction.service.ts` inchangé).
- Site : `npm run lint` → 0 erreur ; `npm test` → **10 passés** ; `npm run build` → OK.
- Parcours complet dans Chromium, sur une base PostgreSQL jetable et avec la CSP de
  `vercel.json` : mauvais mot de passe, connexion, rechargement, recherche, déblocage,
  mot de passe temporaire, clôture refusée (solde), suspension, filtres, deux onglets,
  déconnexion. Vu en largeur ordinateur, tablette et téléphone : rien ne déborde.
- **Pas testé** : Safari, données réelles. Vercel : connexion testée ensuite par Pédro (OK).

### À vérifier
1. Offre gratuite de Vercel : usage **non commercial** seulement, et dépôt d'une
   organisation GitHub peut-être refusé. À régler avant la production.
2. Limite de requêtes par adresse IP : `main.ts` ne règle pas `trust proxy`. Derrière
   Render, tous les utilisateurs partagent **peut-être** la même limite (60 par minute, 10 pour
   la connexion). Existait avant le site ; à contrôler, rien changé.
3. Filtres de dates : jours comptés à l'heure de la base, pas à celle du Bénin ; décalage
   possible d'une heure autour de minuit (déjà le cas avant).

### Par où reprendre
1. Fait : Pédro a vu le site (« bien pour un début »), commit et push sur `main`.
2. Fait : Render déployé, site sur Vercel. Reste : régler `CORS_ORIGIN`.
3. Questions à M. Roland pour le lot 2 (session ci-dessous).

---

## Session du 15/12/2026 (suite 3) — interface administrateur web (plan ; lot 1 codé le 16/12)

Demande : `CLAUDE.md`, section 4, point 11. **Accord de Pédro attendu.**
- Existe déjà (`src/admin/`) : tableau de bord, liste et fiche des membres,
  déblocage, réinitialisations, statut, transactions (filtres statut, type, dates),
  score et historique (`GET /admin/membres/:id/score`).
- Manque : filtre des transactions par membre, lecture du journal
  `actions_admin`, notifications à l'admin, contrôle des gros retraits. Groupes : pas
  encore de module.
- ⚠️ `RetraitService.creer` envoie le payout à FedaPay tout de suite : une simple
  notification arriverait trop tard pour agir.
- Proposition : lot 1 = site (React + Vite, dossier `tontine_admin`) sur les routes
  existantes ; lot 2 = gros retraits mis en attente d'une décision de l'admin, seuil
  dans `ParametreSysteme` ; lot 3 = groupes, quand ils existeront.
- Le lot 1 ne dépend d'aucune réponse de M. Roland.

Questions pour M. Roland (lot 2), avec l'avis de Claude :
1. Valider le retrait ou seulement être prévenu ? Avis : valider.
2. Seuil de 500 000 F confirmé ? (modifiable sans toucher au code)
3. Par retrait ou cumulé sur 24 h ? Avis : cumulé (sinon 2 × 300 000 F passent).
4. Canal de l'alerte ? Avis : site + e-mail pour commencer.
5. L'admin ne répond pas ? Avis : reste en attente, relance, jamais d'envoi automatique.
6. Un seul administrateur, ou plusieurs avec des droits différents ?

### Par où reprendre
1. Pédro : accord (ou non) pour le lot 1 du site admin.
2. Finir les tests Expo Go : paiement en avance, score, code à 5 chiffres, retraits,
   « Tout retirer » en dernier.
3. Envoyer les questions à M. Roland (celles-ci + `CLAUDE.md`, section 4). Claude a
   proposé de rédiger le message WhatsApp.
4. Réponse sur les retraits → plan, code, puis nouvelle APK.

---

## Session du 15/12/2026 (suite 2) — calendriers avec marche entre deux mois (CODÉ, commité)

Demande de Pédro, d'après le calendrier de l'iPhone. Mobile seulement.
- ⚠️ **Changement d'affichage** : les cases ne se suivent plus depuis la gauche ;
  chaque date est sous son jour de la semaine (L M M J V S D). Le nouveau mois
  commence une ligne plus bas, avec son nom et un trait.
- Nouveau : `components/GrilleCalendrier.tsx`, `utils/calendrier.ts`. Utilisés par
  `CarnetDuMois` (accueil, Cotiser) et `SelecteurDateDepart` (choix de la mise,
  nouveau cycle). Couleurs, hachures et sélection inchangées.
- `npx tsc --noEmit` et `npm run lint` → exit 0. Rangement simulé sur 6 périodes
  (1er du mois un lundi, un dimanche, départ le 31, trois mois) : correct.
  **Testé par Pédro sur téléphone : OK.**

---

## Session du 15/12/2026 (suite) — nouveau design de l'app (CODÉ, commité)

Demandé par ceux qui veulent l'app. Plan et palette acceptés par Pédro. Mobile
seulement : aucun calcul, aucune route, aucune migration.
⚠️ **Changement de plan** : bleu nuit / blanc cassé / orange remplacent vert et or.

### Fait
- **Thème** : `couleurs.ts` réécrit (`or`, `orClair`, `primaireFonce`, `grisPerdu`
  supprimés ; `decision`, `manque`, `succesClair`… ajoutés), contrastes calculés
  (texte ≥ 4,5). Règles d'usage : `CLAUDE.md`, section 3.
- **Accueil** : zone bleu nuit du haut de l'écran jusque sous les boutons
  (demande de Pédro). En-tête disposé comme sa maquette Lovable (initiales + nom
  complet à gauche → Paramètres ; cloche à droite, point orange si non lues), puis
  solde, cycle, Cotiser / Retirer (`SoldeAccueil`, remplace `CarteHero`). « Cotiser » n'est orange que s'il reste des jours à payer.
- **Défaut corrigé** : sans cycle, l'accueil affichait « Jour 1 sur 31 » ; il
  affiche « Pas de cycle en cours ».
- **Carnet** : payé bleu nuit, aujourd'hui orange, manqué gris barré, choisi orange
  plein avec coche. Avant, un jour manqué ressemblait à un jour à venir.
- **Retours d'un collègue (15/12)** : zone pleine gardée ; onglet actif = fond sur
  l'icône **et** le texte ; jours à venir plus discrets (blanc, bordure fine, légende
  « À venir »), **pas gris** : le gris veut dire « manqué ».
- Mois retiré sous les chiffres des deux calendriers (demande de Pédro) ; dates du
  cycle ajoutées au-dessus du carnet dans Cotiser.
- Jour manqué : gris **hachuré** (`Hachures`, `react-native-svg`), plus de chiffre barré.
- Cotiser, « Sélectionner tout le reste du cycle » : vrai bouton à bordure, pleine
  largeur ; l'icône ne passe plus seule au-dessus du texte (corrigé dans `Bouton`,
  donc pour tous les boutons).
- Membre de test avec des jours manqués : `npm run seed:membre-solde -- --jours-manques`
  (testé sur base jetable ; 499 tests passés). Même numéro que l'autre membre de
  test : à lancer sur une base où il n'existe pas.
- **Neon remise à zéro le 15/12** (accord de Pédro, `npm run db:reset -- --force --yes`) :
  21 migrations, 26 paramètres, compte admin, puis le membre avec des jours manqués.
  Tous les anciens comptes ont disparu.
- **Onglets** : barre fixée en bas (`BarreOnglets`, remplace `BarreOngletsFlottante`).
- Présentation et bienvenue sur fond bleu nuit ; vraies touches au clavier du code ;
  projets, rapport, retraits, paiements, Paramètres, notifications adaptés.
- « Se déconnecter » : rouge clair au lieu de rouge plein.

### Vérifications (sorties réelles)
- `npx tsc --noEmit` et `npm run lint` → exit 0.
- App complète assemblée pour Android par Metro : 2 025 modules, aucune erreur.
- Accueil regardé par Pédro dans Expo Go (deux versions comparées, zone pleine
  gardée). **Les autres écrans restent à vérifier sur téléphone.**

### À décider
- Nom : « My Cash » partout depuis le 15/12 (`NOM_APP`, avant « Le Refuge ») ; à faire
  valider par M. Roland, et disponibilité à vérifier avant le Play Store.
- Logo : pas encore. Provisoire : carré orange avec « M ».
- Pédro ne veut pas du « Solde des projets » dans l'accueil.
- Icône et écran de démarrage : encore les images par défaut d'Expo.

---

## Session du 15/12/2026 — PR #1 en ligne, retrait total corrigé

### Fait
- PR #1 (cycles + score) relue, testée, **fusionnée** dans `main` (`a1f2e62`).
- `CyclesJourAuJour` et `ScoreFiabilite` **exécutées sur Neon** avant la fusion.
- Render s'est déployé tout seul juste après la fusion (constaté : la nouvelle
  route `/membres/moi/score` répond). Donc : migrations **avant** tout push.

### Décision de Pédro
**Une tontine = un cycle.** Le retrait total vide tout l'argent disponible,
mais ne termine que le cycle en cours. ⚠️ Changement de plan : avant, il
clôturait la souscription.

### Correction — CODÉE, commitée par Pédro (`649808d`)
- Bug : cycle 2 réservé + retrait total → souscription clôturée, mais cycle 2
  activé quand même : invisible et impayable pour le membre, puis compté comme
  non payé dans son score.
- `confirmerRetrait` (`transaction.service.ts`) : la souscription reste active,
  le cycle `a_venir` est gardé. Seul un cycle commencé au plus tard le jour de
  la **demande** est arrêté (retrait demandé le soir, confirmé le lendemain :
  le cycle 2 n'est pas touché).
- Mobile : texte d'avertissement de « Tout retirer » (`libelles.ts`).
- Pas de migration.
- `test/depots.integrite-spec.ts` : faux service réparé (`verifierJoursPayables`,
  3 échecs depuis la PR #1), `ajouterCycle` réutilise la souscription active,
  2 nouveaux tests (ils échouent bien avec l'ancien code).

### Vérifications (sorties réelles)
- Backend : `tsc` et `eslint src test` → exit 0 ; `npm test` → 27 suites,
  **492 tests passés** ; `npm run test:integrite` → **23 tests passés**.
- Mobile : `npx tsc --noEmit` et `npm run lint` → exit 0, après `npm ci`
  (nouveau paquet `expo-notifications`), `npx expo customize tsconfig.json`
  (types des écrans) et suppression de `.expo/cache/eslint` (vieux cache).

### Limites connues (non corrigées)
Voir « Limites connues des cycles » dans `CLAUDE.md` (Render endormi ;
pénalité après un cycle bouclé tardivement).

### Clavier du code de retrait « bloqué » après une erreur — CORRIGÉ, commité (`52cd5a8`)
- Vu par Pédro à l'inscription (code trop simple). La saisie marchait, mais les
  4 points restaient rouges et pleins : les nouveaux chiffres ne se voyaient pas.
- `components/ClavierCode.tsx` : après une erreur, points vides à bord rouge ;
  ils se remplissent normalement dès le premier chiffre. Vaut aussi pour les
  codes différents et le code faux au moment d'un retrait.
- Vérifié par simulation avant/après, `tsc` et `lint` → exit 0. À confirmer sur
  téléphone.

### Jour de départ périmé — CORRIGÉ, commité le 15/12
- Page laissée ouverte jusqu'au lendemain : le jour choisi restait la veille, le
  serveur refusait. Hook `useAujourdhui` (date relue au retour dans l'app) ; un
  jour passé est remplacé par le premier jour possible. Choix de la mise et
  nouveau cycle. `tsc`, `lint` → exit 0. Pas testé sur téléphone.

### En-tête fixe — CODÉ, commité le 15/12
- Demande de Pédro : ne plus devoir remonter pour toucher la flèche. Nouvelle
  propriété `entete` de `Ecran` : connexion, inscription (et son code), nouveau
  cycle, textes légaux, projets (nouveau, déposer, modifier, retirer) ;
  Paramètres aussi. Notifications et détail d'un projet : déjà fixes.
- Choix de la mise : flèche retirée, titre fixe gardé.
- `tsc`, `lint` → exit 0. À voir sur téléphone.

### Dates du cycle plus visibles — CODÉ, commité le 15/12
- Demande de Pédro : la phrase « Ton cycle ira du… au… » passait inaperçue.
  Encadré vert foncé sous le calendrier (`ResumeCycle`, `SelecteurDateDepart`) :
  début → fin en grand, « 31 jours de paiement ». Choix de la mise **et**
  nouveau cycle. `tsc`, `lint` → exit 0. À voir sur téléphone.

### Bas des pages collé au bord — CORRIGÉ, commité le 15/12
- Vu par Pédro : bouton « Continuer » de l'inscription collé en bas, mal visible.
  `Ecran` ne tenait compte que du haut de l'écran.
- `Ecran` ajoute la hauteur de la barre du téléphone ; + 24 px sur inscription et
  connexion ; même chose sur Paramètres, notifications, projets (liste, détail)
  et rapport. Mobile seulement. `tsc`, `lint` → exit 0. À voir sur téléphone.

### Mot de passe vérifié avant le choix du code — CODÉ, commité et poussé le 15/12
- Vu par Pédro (ancien compte) : un mauvais mot de passe menait quand même au
  choix du code, l'erreur n'arrivait qu'à la fin.
- Nouvelle route `POST /auth/verifier-password` (même compteur d'essais que la
  connexion), appelée par « Continuer » dans `DefinirCodeRetrait` (écran imposé
  et Paramètres). Pas de migration.
- `npm test` → 27 suites, **499 passés** ; eslint, tsc, lint mobile → exit 0.
  Essai réel sur base jetable : faux 403, bon 204, sans jeton 401.
- Pousser et attendre Render **avant** de tester. Pas testé sur téléphone.

### Animations trop fortes — CORRIGÉ, commité (`02e222a`)
- Vu par Pédro : le petit message (« numéro déjà utilisé »…) rebondissait de haut
  en bas. Cause : ressorts très peu freinés (`damping` 18 avec la masse 4 par
  défaut de Reanimated 4).
- `constants/animations.ts` (nouveau) : réglages communs, sans rebond. Utilisés
  par `Toast` (fondu + glissement de 14 px, secousse d'erreur retirée, les autres
  messages se replacent en douceur), `Bouton`, `Carte`, `CarteHero`.
- Revus, déjà sans rebond, inchangés : `FeuilleBasse`, succès, entrées d'écran.
- `tsc` et `lint` → exit 0. À regarder sur téléphone.

### Numéro vérifié dès « Continuer » et code à 5 chiffres — EN LIGNE (`02e222a`), migration exécutée sur Neon
- Vu par Pédro : « un compte existe déjà » n'arrivait qu'après le choix du code.
  Nouvelle route `POST /auth/verifier-numero` (10 essais par minute), appelée
  par « Continuer ». Serveur injoignable → le membre reste sur le formulaire.
- Code de retrait : 5 chiffres exactement (Pédro a choisi 5, pas 6).
- Migration `1796800000000-CodeRetraitCinqChiffres` : efface les anciens codes
  (hachés, impossibles à convertir) ; l'écran `definir-code-retrait` en
  redemande un. Pas de retour en arrière possible.
- Vérifié : `npm test` → 27 suites, **497 passés** ; `test:integrite` → **23
  passés** ; eslint, tsc, lint mobile → exit 0. Essai réel sur base jetable :
  numéro libre 204, trop court 400, pris 409, code à 4 chiffres 400, à 5 → 201,
  migration → `codeRetraitDefini: false`. **Pas testé sur téléphone.**
- Fait le 15/12 : push, Render déployé, migration sur Neon. Reste : Expo Go.
  L'ancienne APK ne marche plus (accepté par Pédro).

### Préoccupations de Pédro et questions ouvertes (rien codé)
1. **Retrait partiel avant les 31 jours.** Pédro pensait que le cycle se ferme ;
   le code le laisse continuer. Question A (fermer) ou B (continuer) **envoyée à
   M. Roland le 15/12**, réponse attendue. Complément proposé à Pédro (envoi non
   confirmé) : jours en retard payables seulement jusqu'à la fin du cycle ;
   si B, pénalité déjà payée gardée ou rendue ; choix du cycle (point 3).
2. **Pénalité trop faible**, exemple (mise 500) : cycle 1, 10 000 payés, retrait
   de 9 000 (pénalité 450), puis les 11 jours restants payés. Cycle 2, 10 000
   payés, tout retiré : pénalité sur 500 au lieu de 9 500 (25 au lieu de 475),
   car les 9 000 du cycle 1 restent déduits. Réglé par A, ou par le point 3.
3. **Idée de Pédro : choisir le cycle dont on retire l'argent.** Avis de Claude :
   bonne idée, suit « une tontine = un cycle ». Détails et changement de plan
   dans `CLAUDE.md`, « Questions encore sans réponse », n° 4.

### Expo Go
- L'app utilise Render (`EXPO_PUBLIC_API_URL`) : pousser la correction avant de
  tester le retrait total.
- `expo-notifications` affiche un avertissement « Push notifications…
  unavailable in Expo Go » sur Android : normal d'après le code du paquet (les
  rappels sont locaux). Pas encore vérifié sur téléphone.

### Reste à faire
1. Pédro : commiter `CLAUDE.md` et `PASSATION.md` (notes seulement).
2. Tests dans Expo Go (`npx expo start --tunnel --clear`) : jour de départ,
   paiement en avance, score, retrait total puis « Pas de cycle en cours ».
3. Réponse de M. Roland → un seul plan (A ou B + choix du cycle), accord de
   Pédro, puis code.
4. Nouvelle APK ensuite (l'ancienne appelle `/cycles/jours-rattrapables`,
   supprimée).

---

## Session du 14/12/2026 (suite 7) — fusion de `main` dans la PR #1

Pédro avait poussé 5 commits sur `main` (paiement intégré, intégrité et
annulation des dépôts, clé d'idempotence, code de retrait à l'inscription,
page Paramètres, `ETUDE_OTP.md`) pendant que la PR #1 (cycles + score) était
ouverte. Fusion de `origin/main` dans `feat/score-fiabilite` (accord de Pédro).

### Décisions de fusion
- **Le travail de Pédro est gardé partout** : annulation de dépôt (la note
  « abandonné » de `CLAUDE.md` est retirée), formulaire de paiement,
  `useSuiviPaiement`, `usePaiementDepot`, page Paramètres.
- **Migrations renumérotées** (même numéros que celles de Pédro) :
  `1796600000000-CyclesJourAuJour` et `1796700000000-ScoreFiabilite`
  (avant : 1796400000000 et 1796500000000). Base locale du PC : lignes de la
  table `migrations` renommées, puis `AnnulationDepot` et `CleIdempotenceDepot`
  exécutées.
- `cotiser.tsx` : version de Pédro (formulaire de paiement, suivi) + paiement
  en avance, « tout le reste du cycle », cycle bouclé, pas de cycle.
- `profil.tsx` supprimé (Pédro) : la carte du score est dans `parametres.tsx`.
- Notifications : `fin_cycle` (cycles) et `depot_confirme` (Pédro) ensemble.
- Fonds de caisse : la règle de Pédro (`fondsCaisseVerrouilles`, lié à un seul
  cycle) est gardée ; le faux QueryBuilder des tests de retrait a été adapté.

### Vérifications (sorties réelles)
- Backend : `tsc` → exit 0 ; `eslint src test` → exit 0 ; `npx jest` →
  **27 suites, 492 tests passés**. `npm run test:integrite` **non lancé** :
  Docker n'est pas disponible sur ce PC.
- Mobile : `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0.

### Sur Neon (à faire)
`npm run migration:run` exécutera `CyclesJourAuJour` puis `ScoreFiabilite`
(celles de Pédro y sont déjà), puis `npm run seed`.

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
## Session du 14/12/2026 (suite 6) — étude OTP, code de retrait, Paramètres (CODÉ, non commité)

- Étude OTP : `ETUDE_OTP.md`. Pédro veut WhatsApp, en commençant par le mode test.
- Dépôt 5 (FedaPay 561620) toujours `en_attente` sur Neon ; dépôt 2 passé à `echoue`.
- Règles à respecter : `CLAUDE.md`, section « Code de retrait à l'inscription ».

### Bugs corrigés
1. Mauvais code de retrait compté **deux fois** (401 → l'app renvoyait la requête)
   → 403.
2. Changer son mot de passe fermait aussi la session du téléphone utilisé.
3. Un membre pouvait changer son numéro par l'API, sans contrôle → admin seulement,
   format et unicité vérifiés.
4. Essais de mot de passe non limités sur « changer le code » et « changer le mot
   de passe » → même compteur que la connexion.
5. Inscription avec un numéro déjà pris : aucun message prévu → 409 clair.
Vus à la lecture ; les corrections sont vérifiées, les bugs d'origine n'ont pas été rejoués.

### Mobile
- Moyen de paiement préféré relu à chaque retour sur l'écran (`useFocusEffect`).
- « Masquer les soldes » règle l'état à l'ouverture ; l'œil reste disponible.
- `LigneMenu` supprimé (remplacé par `GroupeReglages`).

### Vérifications (sorties réelles)
- `npm test` → 25 suites, **449 passés** ; `npm run test:integrite` → **21 passés** ;
  eslint, tsc → OK. Mobile : tsc, lint, `expo export` Android → OK.
- 21 appels réels sur un serveur local et une base jetable : OK.
- Parcours dans un navigateur (base jetable) : inscription, code trop simple, codes
  différents, Paramètres, changement de nom et de code, membre sans code : OK.
- **Pas testé** : sur téléphone (vibrations, bouton retour d'Android).
- Pendant ces essais, une inscription fictive est partie par erreur vers Render
  (adresse du `.env`) : refusée (400), aucun compte créé.

### Par où reprendre
1. Commit + push, attendre Render, **puis** l'app : l'ancien serveur refuse
   `codeRetrait` (400), et l'ancienne APK ne peut plus inscrire de membre. Pas de migration.
2. Tester sur téléphone, puis nouvelle APK.
3. Pédro crée l'application Meta de test ; Claude présente le plan OTP.

---

## Session du 14/12/2026 (suite 5) — doublons à la création et fonds de caisse (CODÉ, commité `5741020`, déployé)

Pédro : « tous les cas sont-ils gérés ? ». Vérification → **non**, 2 bugs reproduits.

### 1. Dépôts en double à la création (réveil de Render, double appui)
- L'app abandonne après 20 s, Render met ~50 s à se réveiller : le membre
  réappuie, les demandes arrivent ensemble. Résultat reproduit : 3 demandes → 3
  dépôts, 3 demandes de paiement, 3 projets.
- Correction : création sous le verrou du membre + clé d'idempotence (migration
  `1796500000000-CleIdempotenceDepot`). La clé couvre aussi « payé, mais réponse
  perdue, puis réessai ». Elle est gardée sur erreur réseau ou 5xx, abandonnée sur
  réponse ou 4xx, au bout de 10 min, ou si la saisie change.
- **Changement** : annuler alors que FedaPay est injoignable est refusé (503).
- Vérifications automatiques élargies : 30 jours (en attente), 7 jours (fermés).

### 2. Fonds de caisse compté deux fois après un retrait total
- Mise 500, 3 jours payés, retrait total, 3 jours repayés : retirable 500 au lieu
  de 1 000. Corrigé par `fondsCaisseVerrouilles` (3 calculs remplacés par un).
- Retrait partiel : vérifié, était déjà juste.

### Vérifications (sorties réelles)
- `npm test` → 23 suites, **422 passés** ; `npm run test:integrite` → **21 passés**
  (4 fois de suite) ; eslint, tsc → exit 0. Mobile : tsc, lint, export → OK.
- **Pas testé** : vrai FedaPay, téléphone, migrations sur Neon.

### Reste possible (accepté)
- Le membre annule, relance, puis valide **les deux** demandes sur son téléphone :
  deux débits, tous deux crédités. Piste : `DELETE` chez FedaPay, à tester en sandbox.
- Projet : relancer un autre montant, ou le même après 10 min, crée un 2e dépôt.

### Par où reprendre
Vérifié le 14/12 à 12 h : commité et poussé, 2 migrations exécutées sur Neon,
Render fait tourner le nouveau code (route `annuler` et `cleIdempotence` présentes).
`npm test` → 422 passés ; eslint, tsc, lint mobile → OK.
**Reste : les tests sur téléphone** (voir suite 4, « Par où reprendre », point 2).

---

## Session du 14/12/2026 (suite 4) — intégrité des dépôts et annulation (CODÉ, commité `5741020`, déployé)

Pédro a laissé Claude décider (« fais ce que tu penses être juste », en
garantissant l'intégrité des dépôts).

### Bugs reproduits sur un vrai PostgreSQL 18, puis corrigés
1. Dépôt refusé puis payé au 2e essai : jamais crédité.
2. 3 dépôts de 500 confirmés en même temps : solde 1 000 au lieu de 1 500.
3. Projet, 1 000 + 2 000 + 3 000 en même temps : 1 000 au lieu de 6 000.
Cause de 2 et 3 : le verrou portait sur la transaction, pas sur le membre. Le
fonds de caisse pouvait aussi être prélevé deux fois.

### Backend
- `transaction.service.ts` : `confirmer` (dépôts `echoue`/`annule` acceptés,
  verrou du portefeuille, notification tardive dans un point de sauvegarde),
  `annuler`, `synchroniserAvecFedapay` (remplace `confirmerSiPaye`),
  `fermerDepot`, `verifierDepotsFermes`, `echouer` conditionnel, projet rouvert.
- Webhook : `transaction.expired` (refus) et `transaction.transferred` (payé).
- `depot.service.ts` : dépôt en attente sur les mêmes jours toujours renvoyé.
- Migration `1796400000000-AnnulationDepot` : `annule` et `depot_confirme`.
- Tests : `test/depots.integrite-spec.ts`, `test/jest-integrite.json`,
  `portefeuille/verrou-portefeuille.faux.ts`.

### Mobile
- `useSuiviPaiement` remplace le suivi copié dans `cotiser`, `projets/nouveau`,
  `projets/[id]/deposer`. Bouton « Annuler le dépôt » (avec confirmation) pendant
  l'attente et après le délai ; « Vérifier à nouveau » sur les 3 écrans.
- Nouveau projet annulé → écran « projet créé à 0 » + Déposer.
- Pas d'affichage « Annulé » dans un historique : aucun écran ne liste les
  transactions (le rapport lit le grand livre, sans les dépôts annulés).

### Vérifications (sorties réelles)
- `npm test` → 23 suites, **418 tests passés** ; `npm run test:integrite` →
  **13 passés** ; `npx eslint src test` et `tsc` → exit 0.
- Mobile : `npx tsc --noEmit`, `npm run lint` → exit 0 ; `npx expo export` OK.
- Serveur lancé sur la base jetable, route d'annulation : sans jeton 401, autre
  membre 404, propriétaire → `annule`, 2e appel → `annule`, retrait 409.
- **Pas testé** : avec le vrai FedaPay, ni sur téléphone. Migration pas lancée sur Neon.

### Par où reprendre
1. `npm run migration:run` (Neon), **puis** commit + push, Render, puis Expo.
2. Tests : annuler pendant l'attente ; annuler puis relancer ; dépôt refusé puis réussi.
3. Regarder le dépôt 5 (voir suite 3).

### Limites et points trouvés, non traités
- Dépôt en attente sur le jour A, puis sélection A + B : toujours 409. Il faut
  relancer A seul pour pouvoir l'annuler.

---

## Session du 14/12/2026 (suite 3) — vérification automatique des dépôts (CODÉ, commité `5f65770`)

- **Paiement direct testé par Pédro dans Expo Go : ça marche** (dépôts 9 à 12
  `reussi`, dépôt 8 refusé → `echoue`). `momo_test` est le bon mode en sandbox.
  Commité : `16b9858`.
- Problème : dépôts 4, 5 et 6 (faits pendant la panne du webhook) payés chez
  FedaPay d'après Pédro, mais toujours `en_attente`. `findOneAJour` ne joue que
  si l'app demande ce dépôt précis ; l'écran d'attente quitté, plus personne ne
  le demande.
- Correction : `TransactionService.verifierDepotsEnAttente`, toutes les
  5 minutes **et au démarrage du serveur** (Render s'endort : la tâche ne tourne
  pas pendant ce temps). Dépôts `en_attente` de 2 min à 7 jours, 100 au plus.
  Pas de migration.
- `npm test` → 23 suites, **402 tests passés** (3 nouveaux) ;
  `npx eslint src test` → exit 0 ; `npx tsc -p tsconfig.build.json --noEmit` → exit 0.
- Vérifié en base le 14/12 : 4 et 6 sont `reussi` ; **5 (FedaPay 561620) est
  toujours `en_attente`**, cause inconnue : regarder son statut chez FedaPay et
  les logs Render (« Vérification FedaPay impossible pour la transaction 5 »).
- Reste : dépôt expiré chez FedaPay (`expired`, ex. dépôt 2) → toujours
  `en_attente` ; à traiter avec « Annuler le dépôt ».

---

## Session du 14/12/2026 (suite 2) — paiement direct, serveur + app (CODÉ, commité `16b9858`, testé)

Plan accepté par Pédro : formulaire de paiement dans l'app, sans page FedaPay,
numéro modifiable (choix A). Serveur d'abord, essai sur Render, écrans ensuite.
Les secrets FedaPay ne sont que sur Render : tout essai réel passe par Render.

### Fonctionnement
- `POST /depots`, `POST /epargnes`, `POST /epargnes/:id/depots` acceptent
  `moyenPaiementId` et `telephonePaiement` (`common/dto/paiement-depot.dto.ts`).
  Avec un moyen : demande envoyée sur le téléphone, `urlPaiement` null,
  `transactions.moyen_paiement_id` rempli. Sans moyen : page FedaPay, inchangé.
- `src/fedapay/paiement-direct.ts` (vérifications, choix du mode de paiement) ;
  `envoyerDemandePaiement` dans le client FedaPay ; `PaysService.moyenDeCollecte`.
- Refus FedaPay (HTTP 400/422) → dépôt `echoue`, réponse 422. Réponse inconnue
  (délai, réseau, 5xx) → le dépôt **reste `en_attente`** : la demande est
  peut-être partie ; webhook ou `findOneAJour` trancheront.
- Sandbox : mode `momo_test` à la place de l'opérateur ; numéros de test de
  8 chiffres acceptés (refusés en réel).
- `normaliserPhone`/`estPhoneValide` déplacées dans `common/utils/telephone.util.ts`.
- Création de projet dont le paiement ne peut pas être lancé : le serveur
  renvoie le projet (à 0) et la transaction `echoue` au lieu d'une erreur, pour
  éviter un projet créé en double. (`creerTransaction` KO → toujours 503.)
- Pas de migration.

### App (ajoutée le même jour : Pédro préfère tester dans Expo, pas Swagger)
- `components/FormulairePaiement.tsx` (opérateur + numéro) et
  `hooks/usePaiementDepot.ts`, utilisés par `cotiser`, `projets/nouveau` et
  `projets/[id]/deposer`, au-dessus du bouton de paiement.
- Numéro du compte prérempli, modifiable. Contrôle local : 8 chiffres minimum
  (numéros de test FedaPay) ; le format exact est contrôlé par le serveur.
- Dernier moyen de dépôt gardé sur le téléphone (`tontine_moyen_depot_<id>`).
- Attente : « Validez le paiement sur votre téléphone », avec le numéro.
- Pays pas encore chargé → page FedaPay, comme avant.
- Nouveau projet : paiement échoué → écran « projet créé à 0 » avec bouton
  Déposer (avant : le formulaire revenait, risque de 2e projet).

### Vérifications (sorties réelles)
- Mobile : `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0.
- `npm test` → 23 suites, **399 tests passés** (25 nouveaux) ; `npx eslint src test`
  → exit 0 ; `npx tsc -p tsconfig.build.json --noEmit` → exit 0.
- **Pas encore essayé avec FedaPay** (à faire sur Render).

### Limites connues
- Anti double-clic : même dépôt relancé avant 10 min alors que le premier est
  `en_attente` → pas de nouvelle demande, même avec un autre numéro. Réglé par
  le futur bouton « Annuler ».
- Le bug de `confirmer` sur une transaction `echoue` n'est toujours pas corrigé.

### Par où reprendre
1. Commit + push, **Render déployé d'abord** (l'ancien serveur refuse les
   nouveaux champs avec une erreur 400), puis essai dans Expo Go : 64000001
   (réussite), puis un autre numéro (échec). En cas d'erreur : logs Render
   `FedaPay sendNow échoué`.
2. Si c'est bon : nouvelle APK, puis « Annuler le dépôt ».

---

## Session du 14/12/2026 (suite) — « vérification en cours » sans fin (CODÉ, commité `44d4720`, déployé)

Signalé par Pédro : après un paiement, l'app reste sur « vérification », et le
retour dans l'app ne marche pas, même avec le bouton.

### 1. Confirmation bloquée : cause trouvée, filet codé
- Base Neon : les dépôts 4 et 5 (FedaPay 561618 et 561620, 14/12 vers 9 h 40)
  sont `en_attente` et **aucun webhook** n'est enregistré pour eux, même pas
  `transaction.created`. Dernier webhook enregistré : 13/12 à 12 h 44.
- **Confirmé par Pédro** : le webhook était désactivé chez FedaPay (sa doc :
  désactivation automatique après 10 échecs). Réactivé, les paiements sont de
  nouveau confirmés.
- Correction : `TransactionService.findOneAJour`, utilisé par
  `GET /transactions/:id`. Dépôt `en_attente` → lecture du statut FedaPay ;
  `approved`/`transferred` → `confirmer`. Refus non traité (le client peut
  retenter). FedaPay injoignable → reste en attente. Pas de migration.
- Limite : ne joue que si quelqu'un demande le statut. Le webhook reste à réparer.
- `transaction.expired` est bien envoyé par FedaPay (reçu 2 fois) mais le
  serveur l'ignore : le dépôt reste `en_attente` (dépôt 2). À traiter avec
  l'annulation.
- `npm test` → 21 suites, **374 tests passés** (12 nouveaux) ;
  `npx eslint src test` → exit 0 ; `npx tsc -p tsconfig.build.json --noEmit` → exit 0.

### 2. Retour dans l'app : cause PAS encore confirmée
- La page de retour de Render est à jour et son lien est correct.
- Pédro teste dans Expo Go, APK supprimée : toucher « Revenir dans
  l'application » ne fait **rien**.
- Piste `exps://` **écartée** : le manifeste Android d'Expo Go (branche sdk-58)
  déclare bien `exp` et `exps`. Trace `[RETOUR PAIEMENT]` toujours pas reçue.
- **Proposition (changement de plan, accord de Pédro attendu)** : ouvrir la page
  FedaPay dans l'app (`react-native-webview`) et fermer l'écran dès que la page
  `/api/v1/paiement/retour` s'ouvre. Plus aucun lien profond ; même
  comportement dans Expo Go et l'APK. Nouveau module → nouvelle build EAS.

### 3. Idée de Pédro : payer par un formulaire dans l'app (PLAN, accord attendu)
Remplace la proposition WebView ; la redirection est laissée de côté.
- Possible d'après la doc FedaPay (« No-Redirect », lue le 14/12/2026) : créer
  la transaction, puis SDK `sendNow(mode, { phone_number })`. Le membre valide
  sur son téléphone ; statut par webhook + `findOneAJour`.
- Modes : BJ `mtn_open`, `moov`, `sbin` ; TG `moov_tg`, `togocel` ; CI `mtn_ci`
  seulement. Ce sont les codes déjà dans `moyens_paiement`. Pas de carte bancaire.
- Sandbox : mode unique `momo_test` ; réussite avec 64000001 ou 66000001, échec
  avec les autres numéros.
- Flou dans la doc : format du numéro, activation du compte, validation
  USSD/OTP, délai → **essai sandbox avant de coder les écrans**.
- À vérifier un jour : la doc liste maintenant des payouts `moov_ci`, `wave_ci`,
  `orange_ci`, `wave_sn`, `orange_sn` (notre note du 11/12 disait non).

### Par où reprendre
1. Commit + push, redéploiement Render, puis `GET /transactions/4` et
   `/transactions/5` dans Swagger (admin) : doivent passer à `reussi` si payés.
2. Vérifier le webhook dans le tableau de bord FedaPay sandbox + logs Render.
3. Trace de l'adresse de retour → corriger le lien.

---

## Session du 14/12/2026 — annulation d'un dépôt : vérifications (rien codé)

### État
- Tout ce qui est marqué « non commité » dans les sessions du 12/12 est
  **commité** (`2d03837`, `f5fca8d`).
- Backend : `npm test` → 20 suites, **362 tests passés** ; `npx eslint src test`
  → exit 0 ; `npx tsc -p tsconfig.build.json --noEmit` → exit 0.
- Mobile : `npx tsc --noEmit` → exit 0 ; `npm run lint` → exit 0.

### ⚠️ Bug existant trouvé (lecture du code, pas reproduit)
Le « filet » décrit plus bas (suite 4, backend point 3) **n'existe pas** :
`traiterEvenement` laisse bien passer une transaction `echoue`, mais
`TransactionService.confirmer` s'arrête si le statut n'est pas `en_attente`.
Le webhook est ensuite marqué traité : le paiement est ignoré sans erreur.
Or, d'après la doc FedaPay, `declined` et `canceled` **ne sont pas définitifs**
(le client peut retenter). Donc aujourd'hui : 1er essai refusé → `echoue` →
2e essai payé → **argent encaissé mais jamais crédité**.
Correction proposée : pour un **dépôt** seulement, `confirmer` accepte aussi
`echoue` (et `annule`) ; jamais pour un retrait. À faire avant l'annulation.

### Doc FedaPay (lue le 14/12/2026)
- `PUT /transactions/{id}` accepte un `status`, mais `canceled` n'empêche pas
  de payer ensuite → piste écartée.
- `DELETE /transactions/{id}` existe ; le tableau de bord ne permet la
  suppression que d'une collecte `pending`. La doc ne dit pas si le lien ou une
  demande Mobile Money déjà envoyée restent payables → à tester en sandbox.
- Une collecte `pending` expire après 24 h (statut `expired`) ; aucun événement
  webhook documenté pour cela.

### Point 2 : avis de Claude → b, puis a en complément
Jours déjà payés : `confirmerDepot` ne les marque pas deux fois et crédite
quand même le montant au solde. Pour b, il reste donc la correction ci-dessus,
une notification au membre et des tests. `a` (DELETE) seulement si le test
sandbox est bon. **En attente de l'accord de Pédro** (b, hook `useSuiviPaiement`).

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
3. ⚠️ FAUX, voir session du 14/12 (`confirmer` bloque) — Filet existant : un webhook `approved` arrivé après coup confirme quand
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
