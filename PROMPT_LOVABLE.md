# Prompt à coller dans Lovable (maquette UI)

> Copier tout le bloc ci-dessous (de « Crée une maquette » jusqu'à la fin).
> C'est une **maquette pour s'inspirer**, pas du code à reprendre : l'app
> réelle reste en React Native (Expo).

---

Crée une maquette cliquable d'application **mobile** (cadre de téléphone 390 × 844, une page qui montre les écrans les uns à côté des autres ou une navigation entre eux) pour **My Cash**, une application d'épargne de type **tontine** pour l'Afrique de l'Ouest (Bénin, Côte d'Ivoire, Togo). Tout le texte est **en français**, en **tutoiement**, simple et chaleureux. Montants en **FCFA**, sans décimales, avec espace pour les milliers (ex. « 15 500 FCFA »). Données fictives uniquement. Pas de backend : tout est simulé.

## Public
Commerçants, artisans, salariés, souvent sur des téléphones Android d'entrée de gamme, parfois peu à l'aise avec la lecture. Il faut : grands chiffres, gros boutons (48 px de haut minimum), peu de texte, icônes claires, une seule action principale par écran.

## Couleurs (règle 90 / 10)
- **90 %** de l'interface avec deux couleurs :
  - **Bleu nuit** `#10213F` : en-têtes, carte du solde, textes principaux, icônes, barre de navigation.
  - **Blanc cassé** `#F5F7FA` : fond des écrans ; cartes en blanc `#FFFFFF` avec bordure `#E3E8EF`.
  - Nuances autorisées pour le texte secondaire : `#5B6B82`.
- **10 %** : **orange** `#FF6B35`, **uniquement** pour les endroits de décision : bouton principal de chaque écran, case du jour à payer, interrupteurs ou choix actifs, badge « nouveau cycle ». Le texte sur l'orange est **bleu nuit** `#10213F` (bon contraste), pas blanc.
- Couleurs d'état, en petites touches seulement : succès `#1E9E6A`, alerte `#E0A100`, erreur `#D64545`.
- Contraste : respecter au minimum WCAG AA (4,5:1 pour le texte).

## Style
Moderne, épuré, rassurant (c'est de l'argent). Police Inter ou Manrope. Coins arrondis 16 px. Ombres très légères. Animations douces (pas de rebond). Pas de dégradés criards. Icônes au trait (Lucide).

## Écrans à dessiner
1. **Présentation** (4 pages défilantes avec points) : Bienvenue sur My Cash / Cotise chaque jour / Réalise tes projets / Simple et sécurisé. Boutons « Passer », « Suivant », « Commencer ».
2. **Bienvenue** : logo, 3 atouts courts, boutons « Créer un compte » (orange) et « J'ai déjà un compte ».
3. **Inscription** : nom, sélecteur de **pays** (drapeau + indicatif, ex. 🇧🇯 +229) collé au champ téléphone, mot de passe avec 3 règles cochées en direct (8 caractères, une lettre, un chiffre), **case à cocher « J'accepte les Conditions générales d'utilisation et la Politique de confidentialité »** avec les deux textes en liens qui ouvrent une feuille de lecture. Bouton « Créer mon compte » désactivé tant que la case n'est pas cochée.
4. **Vérification du numéro** : saisie d'un code à 6 chiffres reçu par WhatsApp ou SMS, compte à rebours « Renvoyer le code dans 0:45 ».
5. **Connexion** : pays + téléphone, mot de passe, « Mot de passe oublié ? ».
6. **Choisir ma mise** : grand montant au centre avec boutons − / +, puces rapides (500, 1 000, 2 500, 5 000, 10 000), mention « Minimum 500 FCFA », puis **choix du jour de départ du cycle** (calendrier ou liste de 1 à 28), résumé « Tu cotiseras 500 FCFA par jour, soit 15 500 FCFA par cycle ».
7. **Accueil** : carte du solde en bleu nuit (solde de cotisation, solde des projets, œil pour masquer les montants), avancement du cycle en cours (« Jour 12 sur 31 — du 15 déc. au 14 janv. »), gros bouton orange « Cotiser aujourd'hui », accès rapides (Cotiser, Retirer, Projets, Rapport), 3 dernières opérations.
8. **Cotiser (carnet)** : grille de 31 cases du cycle en cours (payé = plein, aujourd'hui = orange, à venir = vide, non payé passé = gris barré). Choix « Payer aujourd'hui », « Payer plusieurs jours en avance » (sélecteur du nombre de jours) ou « Payer tout le reste du cycle », avec le total affiché. Ligne grise « Des frais supplémentaires seront appliqués à la transaction ».
9. **Fin de cycle** (feuille basse) : « Ton cycle se termine dans 5 jours. Veux-tu commencer un nouveau cycle le 15 janvier ? » boutons « Oui, continuer » (orange) / « Pas maintenant ».
10. **Retirer** : montant retirable, détail clair (montant demandé, pénalité éventuelle, montant reçu en gros), choix du moyen de réception (MTN MoMo, Moov Money…), puis **clavier de code de retrait** à 4 chiffres, puis écran de succès sobre.
11. **Projets** : liste de cartes avec barre de progression vers l'objectif ; détail d'un projet ; création (nom, objectif, premier dépôt) ; dépôt.
12. **Score de fiabilité** (dans le profil) : jauge ou badge (ex. « Fiable — 82/100 ») avec 3 conseils pour l'améliorer. Ton encourageant, jamais culpabilisant.
13. **Tontine de groupe** (exploration) : liste de groupes (5, 10 ou 15 mains), détail d'un groupe (participants avec avatars, nombre de mains par personne, ordre de passage, prochain bénéficiaire, cagnotte), rejoindre un groupe en choisissant son nombre de mains.
14. **Rapport** : résumé du mois (cotisé, retiré, fonds de caisse verrouillé) avec un petit graphique en barres.
15. **Profil** : nom, numéro avec indicatif, pays, mise, sécurité (mot de passe, code de retrait), score de fiabilité, CGU et confidentialité, déconnexion.
16. **États** : chargement (squelettes), liste vide avec illustration simple, erreur réseau avec bouton « Réessayer », serveur qui se réveille (« Connexion au serveur… »).

## Navigation
Barre d'onglets en bas : Accueil, Cotiser, Projets, Rapport. Profil et notifications dans l'en-tête de l'accueil.

## À éviter
Aucun nom réel de banque ou de prestataire de paiement (sauf les noms d'opérateurs Mobile Money dans le choix du moyen), aucun taux d'intérêt, aucun texte en anglais.
