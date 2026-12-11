# Étude : moyens de paiement pour plusieurs pays d'Afrique

Rédigé le 11/12/2026 pour préparer la discussion entre Pédro et M. Roland.
Décision actuelle : **on reste sur FedaPay** pendant cette discussion.

> Les informations viennent des sites officiels lorsqu'ils étaient lisibles (voir
> « Sources » en bas). Plusieurs sites (CinetPay, PayDunya, Flutterwave) ont
> refusé la lecture automatique : leurs lignes sont marquées **« à vérifier »**.
> Avant toute décision, contacter le service commercial de chaque fournisseur.

## 1. Pourquoi chercher autre chose que FedaPay ?

Pour une tontine, il faut **encaisser** (dépôts) **et décaisser** (retraits) dans
chaque pays. Sans décaissement, un membre peut déposer mais pas retirer son argent.

D'après la documentation officielle de FedaPay (lue le 11/12/2026) :

| Pays | Encaissement | Décaissement (retrait) |
|---|---|---|
| Bénin | ✅ MTN, Moov, Celtiis | ✅ MTN, Moov, Celtiis |
| Côte d'Ivoire | ✅ MTN | ✅ MTN |
| Togo | ✅ Mixx By Yas, Moov | ✅ Mixx By Yas |
| Sénégal | ✅ Free | ❌ non mentionné |
| Niger | ✅ Airtel | ❌ non mentionné |

- Une seule devise : **XOF** (pas de XAF, donc pas d'Afrique centrale).
- Limites des décaissements : **3 par numéro et par 24 h**, **1 000 000 XOF au maximum** par décaissement.
- Le décaissement doit être activé en écrivant au support FedaPay.

**Conclusion : avec FedaPay, l'app peut fonctionner entièrement dans 3 pays** (Bénin, Côte d'Ivoire, Togo).

## 2. Les solutions étudiées

### pawaPay : la piste la plus sérieuse pour plusieurs pays

Agrégateur spécialisé dans le mobile money. Il annonce **24 marchés africains**,
avec **encaissement et décaissement dans une seule intégration**.

| Pays | Encaissement | Décaissement | Opérateurs |
|---|---|---|---|
| Bénin | ✅ | ✅ | MTN, Moov |
| Côte d'Ivoire | ✅ | ✅ | MTN, Orange, Moov, Wave |
| Sénégal | ✅ | ✅ | Orange, Wave, Yas |
| Burkina Faso | ✅ | ✅ Moov seulement (Orange : non) | Orange, Moov |
| Cameroun (XAF) | ✅ | ✅ | MTN, Orange |
| Congo-Brazzaville (XAF) | ✅ | ✅ | MTN, Airtel |
| Gabon (XAF) | ✅ | ✅ | Airtel (Moov à vérifier) |
| RD Congo (hors CFA) | ✅ | ✅ | Airtel, Orange, Vodacom M-Pesa |
| Mali | à négocier (« Contact sales ») | à négocier | Orange, Moov, Wave |

- **Absents** : Togo, Niger, Guinée.
- **Frais publics**, par pays et par opérateur. Exemples :

  | Pays / opérateur | Encaissement | Décaissement |
  |---|---|---|
  | Bénin MTN | 2,2 % | 1,5 % |
  | Côte d'Ivoire MTN | 1,8 % | 1,3 % |
  | Sénégal Orange | 2 % | 1,8 % |
  | Cameroun MTN | 1,75 % | 1,3 % |

  Les frais affichés sont hors taxes.
- **Sandbox gratuit**, ouvert dès l'inscription, sans dossier préalable.
- Pas de SDK Node.js officiel : l'API REST suffit, nous en avons l'habitude.
- **À vérifier** : la devise exacte par pays, le préfinancement des décaissements, les limites et les délais de versement.

### Flutterwave : grand acteur panafricain (à vérifier)

- Encaissement par mobile money en XOF et XAF (Côte d'Ivoire, Sénégal, Burkina Faso, Cameroun…).
- Les pages de tarifs citent aussi des décaissements vers le Cameroun, la Centrafrique, le Tchad, le Congo, la Guinée-Bissau, la Côte d'Ivoire et le Sénégal.
- Licence au Sénégal annoncée sur leur blog.
- **Les sources se contredisent** (devises, limites) : demander une liste officielle à jour.

### CinetPay : agrégateur ivoirien, très utilisé en zone CFA (à vérifier)

- API d'encaissement et de **transfert vers mobile money**.
- SDK officiels en Go et en Python, mis à jour en 2026.
- Leur documentation précise que le retrait par mobile money ne se fait que dans le pays où l'argent a été encaissé.
- Site illisible automatiquement : **pays et frais à demander directement**.

### PayDunya, Hub2, Kkiapay, Bizao (à vérifier)

- **PayDunya** (Sénégal) : décaissement de masse avec « PayDunya Push ». Les comparatifs citent 2 à 6 pays de l'UEMOA. Frais annoncés entre 2 et 3,5 %.
- **Hub2** (Côte d'Ivoire) : API d'encaissement et de décaissement pour les entreprises, tarifs sur devis.
- **Kkiapay** (Bénin) : proche de FedaPay. Aucune information trouvée sur le décaissement.
- **Bizao** : hub mobile money et carte. Les pays cités varient selon les sources.

## 3. Recommandation

1. **Court terme** : rester sur FedaPay pour le Bénin, la Côte d'Ivoire et le Togo.
2. **Pour aller plus loin** : ouvrir un **compte sandbox pawaPay** (gratuit) et
   tester un encaissement et un décaissement. C'est lui qui ouvre le plus de pays,
   y compris en Afrique centrale (XAF).
3. **À terme, combiner deux fournisseurs** est possible : par exemple FedaPay au
   Bénin et au Togo, pawaPay ailleurs. L'application est préparée pour ça : chaque
   moyen de paiement indique son fournisseur dans la base. Ajouter un fournisseur
   demandera d'écrire son connecteur, sans toucher aux règles métier.

## 4. Questions à poser à chaque fournisseur avant de signer

1. Liste officielle des pays et opérateurs, **en encaissement ET en décaissement**.
2. Frais exacts, taxes comprises, et qui les paie (le membre ou la tontine).
3. Faut-il **préfinancer** un solde pour faire des décaissements ? Quel délai de reversement des fonds encaissés ?
4. Limites par transaction, par jour et par numéro.
5. Une **tontine / épargne collective** est-elle une activité acceptée ? Quels documents (KYC, agrément) ?
6. Environnement de test (sandbox), webhooks signés, numéros de test.
7. Support en français, délais de réponse.

## Sources

- FedaPay, moyens de paiement : https://docs.fedapay.com/fr/payment-methods.md
- FedaPay, décaissements : https://docs.fedapay.com/fr/integration-api/payouts-management.md
- FedaPay, limites des décaissements : https://docs.fedapay.com/fr/dashboard/payout.md
- FedaPay, site : https://fedapay.com/
- pawaPay, marchés : https://www.pawapay.io/markets
- pawaPay, frais : https://www.pawapay.io/fees
- pawaPay, documentation et sandbox : https://docs.pawapay.io/v2/docs/how_to_start
- Flutterwave, mobile money francophone : https://developer.flutterwave.com/v2.0/reference/mobile-money-francophone
- Flutterwave, tarifs des transferts (Sénégal) : https://flutterwave.com/sn/support/pricing/pricing-for-transfers-and-payouts
- Flutterwave, licence au Sénégal : https://flutterwave.com/ng/blog/bonjour-senegal-flutterwave-is-now-licensed-to-power-payments-for-senegalese-businesses
- CinetPay, API directe : https://cinetpay.com/products/api-direct
- CinetPay, transfert de fonds : https://docs.cinetpay.com/api/1.0-en/BO/virer-fond
- CinetPay, SDK : https://github.com/cinetpay
- Comparatif 2026 (blog, non officiel) : https://sinedev.com/comparatif-agregateurs-paiement-afrique/
- Comparatif payouts mobile money (blog, non officiel) : https://fintechspecs.com/blog/africa-mobile-money-payout-api-providers/
