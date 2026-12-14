# Étude OTP : WhatsApp, Wirepick ou SMS ?

Faite le 14/12/2026 pour les trois pays actifs : Bénin, Togo, Côte d'Ivoire.
Rien n'est codé. Un OTP est un code à usage unique envoyé au membre pour prouver
que le numéro de téléphone est bien le sien.

## 1. Recommandation

1. **Envoyer le code par WhatsApp en premier**, en passant directement par Meta.
   C'est de loin le moins cher.
2. **Proposer un bouton « Recevoir par SMS »** pour les membres sans WhatsApp.
3. **Demander un devis à Wirepick** pour ce SMS, et le comparer à eSMS Africa,
   dont les prix sont publics.
4. **Créer et vérifier le code sur notre serveur**, quel que soit le fournisseur.
   On pourra ainsi en changer sans toucher à l'application.

WhatsApp et Wirepick ne s'opposent pas : WhatsApp est un **canal**, Wirepick est
un **fournisseur** de SMS. On peut utiliser les deux.

## 2. À quoi servira l'OTP

| Usage | Priorité |
|---|---|
| Mot de passe oublié | 1 : aujourd'hui, seul un administrateur peut débloquer le membre |
| Code de retrait oublié | 1 : même problème |
| Vérifier le numéro à l'inscription | 2 : empêche de s'inscrire avec le numéro d'un autre |
| Changer de numéro | 3 |

**Risque à connaître** : une personne qui vole la carte SIM reçoit les codes. Un
OTP seul ne doit donc pas suffire pour retirer de l'argent. Proposition : après un
code de retrait réinitialisé par OTP, les retraits sont bloqués 24 h et le membre
est prévenu. Durée à valider par M. Roland.

## 3. Prix par message

Conversion à titre indicatif, avec une **hypothèse** de 1 USD = 600 FCFA.

| Solution | Bénin | Togo | Côte d'Ivoire | Fiabilité du prix |
|---|---|---|---|---|
| WhatsApp (Meta) | ~2,4 F | ~2,4 F | ~2,4 F | Moyenne : 0,0040 USD, repris par plusieurs sites, pas lu sur la grille de Meta |
| SMS eSMS Africa | 129 à 138 F | 151 à 171 F | 20 à 21 F | Bonne : lu sur leur site |
| SMS Twilio | ~179 F | ~297 F | ~296 F | Bonne : 0,2985 / 0,4946 / 0,4925 USD, frais d'opérateur possibles en plus |
| SMS Africa's Talking | 15 à 18 F ? | ? | ? | Faible : vu dans un résultat de recherche, site inaccessible |
| SMS Wirepick | ? | ? | ? | Aucun prix public trouvé |

Twilio Verify, qui gère le code à notre place, ajoute 0,05 USD (~30 F) par
vérification réussie.

**Exemple : 1 000 codes au Bénin.** Environ 2 400 F par WhatsApp, 129 000 à
138 000 F par SMS eSMS Africa, 179 000 F par Twilio. Si 8 membres sur 10 utilisent
WhatsApp et 2 le SMS (répartition supposée), environ 30 000 F.

## 4. WhatsApp (Meta)

**Pour**
- Prix très bas, facturé seulement si le message est **livré**.
- Modèle de message prévu pour les codes, avec un bouton « Copier le code ».
- Durée de validité affichée, réglable de 1 à 90 minutes.

**Contre**
- Il faut un portefeuille Meta Business au nom de l'entreprise de M. Roland.
- Un compte neuf est limité à **250 destinataires différents par 24 h**. La
  limite monte à 2 000, notamment en faisant vérifier l'entreprise, puis plus haut.
- Le membre doit avoir WhatsApp. Sinon Meta renvoie l'erreur 131026, peut-être
  seulement après coup : d'où le bouton « Recevoir par SMS ».

### Mode test (« sandbox »)

Meta fournit un **numéro de test** dès qu'on crée une application de développeur.
D'après plusieurs guides (pas confirmé dans la documentation de Meta) :
- on peut écrire à **5 numéros au maximum**, à enregistrer et confirmer d'abord ;
- le jeton d'accès affiché dans la console expire au bout de 24 h environ ;
- le message d'exemple `hello_world` permet un premier envoi tout de suite.

Pas besoin de l'entreprise de M. Roland à ce stade. **À vérifier** : si un modèle de
message « code de vérification » peut être créé sur ce compte de test.

Étapes pour Pédro :
1. Aller sur `developers.facebook.com`, se connecter avec un compte Facebook,
   accepter de devenir développeur.
2. **Créer une application** de type Entreprise, puis ajouter le produit **WhatsApp**.
3. Dans **WhatsApp → Configuration de l'API** : ajouter son propre numéro WhatsApp
   comme destinataire et saisir le code de confirmation reçu.
4. Cliquer sur **Envoyer un message** : `hello_world` doit arriver sur WhatsApp.
5. Noter l'identifiant du numéro de test et le jeton, **dans le `.env` seulement**.

Guides : [theautomate.ai](https://theautomate.ai/blog/whatsapp-api-test-number/),
[Activepieces](https://www.activepieces.com/blog/whatsapp-api-setup-pricing-and-limits-for-developers),
[documentation Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started)

## 5. Wirepick

**Ce qu'on sait** (témoignage publié par Orange en décembre 2019)
- Fournisseur de SMS pour entreprises, relié directement à des opérateurs africains.
- Présent au Togo (un directeur y est cité) et a travaillé avec Orange Mali.
- Transporte des OTP.

**Ce qu'on n'a pas trouvé** : prix, documentation de l'API, couverture du Bénin et
de la Côte d'Ivoire, offre WhatsApp, environnement de test. Le contenu de leur site
n'a pas pu être lu automatiquement. Le module PHP public à leur nom n'a pas évolué
depuis 2019 et ne nous sert pas (notre serveur est en Node.js).

**Conclusion** : impossible de le choisir ou de l'écarter sans réponse de leur part.

### Message à envoyer à Wirepick

> Bonjour,
>
> Nous développons une application mobile de tontine pour le Bénin, le Togo et la
> Côte d'Ivoire. Nous cherchons un fournisseur pour envoyer des codes de
> vérification (OTP) à nos membres. Pouvez-vous nous indiquer :
>
> 1. le prix par SMS pour chaque opérateur de ces trois pays ;
> 2. si un SMS non livré est facturé ;
> 3. si vous envoyez aussi des codes par WhatsApp, et à quel prix ;
> 4. la documentation de votre API et un accès de test ;
> 5. les documents, le coût et le délai pour enregistrer notre nom d'expéditeur ;
> 6. le délai de livraison habituel et l'accusé de réception ;
> 7. le montant minimum de recharge ou d'engagement.
>
> Merci d'avance.

## 6. SMS : le nom d'expéditeur

Au Bénin, d'après eSMS Africa, il n'existe pas de nom d'expéditeur par défaut : il
faut enregistrer le nôtre. Documents demandés : certificat d'immatriculation,
licence commerciale, attestation fiscale, pièce d'identité du signataire et bon de
commande signé. Délai : de quelques jours à plus, selon l'opérateur. **À lancer tôt.**

## 7. Comment on le coderait

- Une table pour les codes : numéro, usage, code **haché**, expiration, essais.
- Code à 6 chiffres, valable 5 minutes, 5 essais, un nouvel envoi toutes les 60 s.
- Limites par numéro, par adresse IP et **par jour au total** : sans elles, un
  robot peut faire envoyer des milliers de SMS à nos frais.
- Même réponse que le numéro existe ou non, pour ne pas révéler qui est membre.
- Un fournisseur interchangeable : WhatsApp, SMS, et un faux pour les tests.
- Toutes ces valeurs dans les paramètres système, sans rien écrire en dur.

On peut coder et tester tout cela avec le faux fournisseur, **sans attendre** Meta
ni Wirepick.

## 8. Ce qu'il faut demander à M. Roland

1. L'entreprise est-elle immatriculée, et qui fournit les documents ?
2. Quel numéro dédié utiliser pour WhatsApp ?
3. Quel nom afficher comme expéditeur (11 caractères maximum en général) ?
4. Faut-il vérifier le numéro dès l'inscription, ou seulement en cas d'oubli ?
5. Accepte-t-il le blocage des retraits pendant 24 h après une réinitialisation ?
6. Accepte-t-il le coût des SMS de secours ?

## 9. À vérifier avant de signer

- Le prix WhatsApp sur la grille officielle de Meta. Une nouvelle grille entre en
  vigueur le **1er janvier 2027**.
- Si Meta exige une entreprise vérifiée pour envoyer des codes : rien trouvé.
- Les prix d'Africa's Talking, beaucoup plus bas que les autres, donc à confirmer.

## Sources

- Meta : [modèles d'authentification](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/authentication-templates/authentication-templates/), [tarification](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing), [limites d'envoi](https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits), [codes d'erreur](https://developers.facebook.com/documentation/business-messaging/whatsapp/support/error-codes)
- Prix WhatsApp (sites tiers) : [StartMessaging](https://startmessaging.com/whatsapp/meta-pricing), [SleekFlow](https://sleekflow.io/blog/whatsapp-business-price)
- Wirepick : [témoignage Orange](https://developer.orange.com/customer-stories/wirepick-sms-api/), [module PHP](https://packagist.org/packages/wirepick/smsapi)
- eSMS Africa : [Bénin](https://esmsafrica.io/bulk-sms/benin), [Togo](https://esmsafrica.io/bulk-sms/togo), [Côte d'Ivoire](https://esmsafrica.io/bulk-sms/ivory-coast), [nom d'expéditeur](https://esmsafrica.io/sender-id/benin), [OTP](https://esmsafrica.io/otp/benin)
- Twilio : [Bénin](https://www.twilio.com/en-us/sms/pricing/bj), [Togo](https://www.twilio.com/en-us/sms/pricing/tg), [Côte d'Ivoire](https://www.twilio.com/en-us/sms/pricing/ci), [Verify](https://www.twilio.com/en-us/verify/pricing)
- Africa's Talking : [SMS](https://africastalking.com/sms/bulksms) (page inaccessible lors de l'étude)
