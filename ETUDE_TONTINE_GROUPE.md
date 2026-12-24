# Étude : tontine de groupe (24/12/2026)

Proposition, **rien n'est codé**. Les règles marquées « proposé » attendent l'accord de Pédro et de M. Roland.
Demande de départ (12/12/2026) : groupes de 5, 10 ou 15 « mains », une personne peut avoir plusieurs mains.
Le cahier des charges ne parle pas des groupes.

## 0. Décisions de Pédro (24/12/2026) : elles passent avant les sections 3 et 7

- **Taille fixe**, choisie dans une liste décidée par le système (2, 5, 10, 15 : liste à confirmer).
- Un membre crée le groupe et envoie un **code d'invitation** aux personnes de confiance. Pas de groupe public.
- Une personne peut avoir plusieurs mains.
- **Impayé = affaire du groupe**, pas de l'application : ni caution, ni réserve, ni avance de l'application.
  Conséquence : la cagnotte versée = l'argent réellement reçu pour ce tour. À écrire dans les règles acceptées
  par chaque membre, et à faire relire par le juriste.
- **Ordre** : tirage au sort par le système, ou choisi par le groupe.
- Encore ouvert : commission, rythmes, cotisation min / max, et le lot 2 (membre en retard dont le tour arrive).

## 1. Le principe

- Chaque main verse la même somme à chaque tour. À chaque tour, **une seule main** reçoit toute la cagnotte.
- Il y a autant de tours que de mains. Une personne qui a 2 mains paie 2 fois à chaque tour et reçoit 2 fois.
- Exemple : 10 mains à 10 000 F par mois → cagnotte de 100 000 F, 10 mois. Chacun verse 100 000 F et reçoit
  100 000 F (moins la commission éventuelle). Le premier reçoit une avance, le dernier a épargné.
- Ordre de passage : tirage au sort, accord entre membres, critères comme l'âge, ou enchères.

## 2. Le vrai risque : celui qui reçoit puis ne paie plus

Dans l'exemple, le membre du tour 1 doit encore 90 000 F après avoir reçu la cagnotte.
Celui du dernier tour ne doit plus rien : **plus on passe tôt, plus on est risqué**.

Money Fellows (Égypte), qui fait la même chose :
- évalue chaque membre et limite les places accessibles selon le risque ;
- fait payer les premières places (environ 6 % en 2022 ; « à partir de 16 % » jusqu'à 0 % sur son site) ;
- garde une réserve pour couvrir les impayés, et fait signer un contrat ;
- 1 % de pénalité par semaine de retard.
(Conditions et site lus à travers un résumé de recherche, pas directement : à relire avant de s'en servir.)

## 3. Règles proposées pour une première version

| Sujet | Proposé |
|---|---|
| Création | Par un membre, **sur invitation** (code à partager) : les gens se connaissent. Pas de groupe public au début |
| Mains | 5, 10 ou 15 par groupe ; maximum de mains par personne = paramètre |
| Rythme | Semaine ou mois |
| Départ | Quand toutes les mains sont prises et que chacun a accepté les règles |
| Ordre | Tirage au sort **par le serveur** au départ, gardé et visible par tous |
| Identité | KYC vérifié obligatoire (de toute façon, le plafond sans KYC est de 100 000 F sur 30 jours) |
| Pays | Un groupe = un pays (même devise, même fuseau, mêmes moyens de paiement) |
| Caution | 1 cotisation par main, versée avant le départ, rendue à la fin |
| Retard | Délai de quelques jours, puis la caution du membre est utilisée ; il doit la reconstituer |
| Caution insuffisante | Réserve du groupe, puis cagnotte versée **en partie** ; le reste suit quand le membre paie |
| Départ en cours de route | Impossible, sauf remplaçant accepté par le groupe |
| Commission | Pourcentage de la cagnotte, paramètre système |

**Règle de sécurité : l'application ne verse jamais plus que l'argent reçu pour ce groupe.**

Limite à dire clairement : une caution d'une cotisation ne couvre pas tout. Exemple précédent, avec une réserve de
2 % par cagnotte : si le membre du tour 1 disparaît, 90 000 F manquent et 30 000 F sont couverts
(10 000 de caution + 20 000 de réserve). **60 000 F restent perdus pour les autres membres.** Pour réduire ce trou :
retenir une partie de la cagnotte des premiers tours jusqu'à la fin, ou réserver ces tours aux membres bien notés.

## 4. Contraintes techniques

- **Pas de prélèvement automatique** : avec notre paiement FedaPay, le membre valide chaque versement sur son
  téléphone. Les rappels sont donc essentiels → les notifications push deviennent importantes.
- **Payout FedaPay : 1 000 000 F au plus**, 3 par numéro et par 24 h. À 15 mains, la cotisation ne peut pas
  dépasser 66 666 F sans couper le versement. Proposé : cagnotte limitée par un paramètre.
- **Retraits FedaPay bloqués (403)** : on peut coder, mais pas verser une cagnotte tant que ce n'est pas activé.
- **Render qui s'endort** : la clôture d'un tour attendrait le réveil. Le calcul doit donc rattraper les tours échus.
- **Score** : sans cycle terminé, un membre n'a pas de score. Il ne peut pas être le seul filtre au lancement.
- **Loi** : depuis le 01/05/2025, les services de paiement dans l'UEMOA demandent un agrément BCEAO. Je n'ai pas pu
  vérifier si une tontine en ligne est concernée (texte inaccessible). À demander à un juriste **avant l'argent réel**.

## 5. Dans notre code

**Nouveau module `src/groupe/`**, tables :
- `groupes` : nom, créateur, pays, cotisation, nombre de mains, rythme, date de départ, statut, code d'invitation ;
- `adhesions_groupe` : membre, date d'acceptation des règles, état de la caution ;
- `mains_groupe` : adhésion, rang de passage (unique dans le groupe) ;
- `tours_groupe` : numéro, date limite, main bénéficiaire, statut ;
- `echeances_groupe` : une ligne par tour et par main (montant dû, payé, statut).
Les règles (commission, caution, délai) sont **copiées dans le groupe au départ** : un changement de paramètre ne
touche pas un groupe en cours.

**Argent**, sans toucher aux cotisations ni aux projets :
- `transactions` et `ecritures_comptables` reçoivent un `groupe_id` ; `confirmer` a une 3e branche « groupe » ;
- nouveaux types d'écriture : cotisation de groupe, caution (versée, utilisée, rendue), cagnotte, commission, retrait
  de groupe. Ne pas réutiliser `COTISATION` ni `RETRAIT` : ils comptent dans `soldeCotisation` ;
- nouveau `soldeGroupe` : la cagnotte y arrive, puis le membre la retire avec son code et son moyen de paiement. Un
  payout refusé ne bloque donc pas le tour ;
- verrous dans l'ordre transaction → **groupe → portefeuilles** (par identifiant croissant ; corrigé le 24/12 :
  une cagnotte touche plusieurs membres, l'ordre inverse pourrait bloquer) ; une cagnotte ne s'attribue qu'une fois ;
- un dépôt payé en retard reste crédité une seule fois, comme aujourd'hui ;
- plafond KYC, tableau de bord et revenus de l'admin à compléter avec ces nouveaux montants.

**Mobile** : liste de mes groupes, création, rejoindre avec un code, détail (tour en cours, qui a payé, ordre),
paiement avec les écrans existants, retrait de la cagnotte.
**Site admin** : liste et détail des groupes, retards, suspension.

## 6. Découpage

1. Serveur : créer, inviter, rejoindre, tirer au sort, calendrier (sans argent).
2. Serveur : caution, versements, cagnotte, retards, retrait + tests d'intégrité.
3. Mobile.
4. Site admin (le « lot 3 » déjà prévu).
5. Ensuite : score lié aux groupes, échange de tours, groupes publics.

## 7. Questions pour M. Roland

1. Qui supporte la perte si un membre reçoit puis ne paie plus : le groupe, l'application, ou une réserve ?
2. Caution d'une cotisation par main : d'accord ? Faut-il aussi retenir une partie des premières cagnottes ?
3. Ordre : tirage au sort, choix, ou premiers tours réservés aux membres fiables ?
4. Commission de l'application : combien, et prise sur la cagnotte ?
5. Qui crée les groupes : les membres, l'administrateur, ou les deux ?
6. Rythme : jour, semaine, mois ? Cotisation minimale et maximale ?
7. Combien de mains au plus par personne ?
8. Un juriste ou la BCEAO a-t-il été consulté ?

## Sources

- Principe et ordre : https://www.atlas-mag.net/fr/articles/fonctionnement-des-tontines-en-afrique-en-asie-et-dans-les-pays-industrialises
- Côte d'Ivoire : https://www.memoireonline.com/02/14/8726/m_Epargne-et-depenses-de-consommation-des-menages-en-milieu-rural-cas-du-village-d-Adjame-Bingervi39.html
- Money Fellows : https://techcrunch.com/2022/10/31/money-fellows-an-egyptian-fintech-digitizing-money-circles-raises-31m-funding ,
  https://moneyfellows.com/en-us/terms-and-conditions , https://www.moneyfellows.com/en-us/how-it-works/
- BCEAO : https://www.bceao.int/fr/content/fintech-et-digitalisation-des-services-financiers-dans-luemoa ,
  https://www.osiris.sn/dans-l-uemoa-l-agrement-devient-un-argument-commercial-pour-les-fintechs.html
- FedaPay, limites : `ETUDE_PAIEMENTS_AFRIQUE.md`
