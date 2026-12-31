# Étude : FeexPay (31/12/2026)

Sources lues : documentation v2, page des tarifs, conditions générales. **Aucun appel réel n'a été fait à FeexPay.**

## Ce que dit FeexPay
- Agrément BCEAO d'établissement de paiement : EP.CI.006/2025.
- Tarifs affichés (dépôt / retrait) : Bénin 1,7 % / 1 % (retrait Celtiis : pas de tarif affiché) ; Côte d'Ivoire 1,5 % / 1,5 % ;
  Togo 3 % / 2,4 % ; Sénégal 2 % / 2 % ; Burkina Faso 3,2 % / 2,2 %.
- Retrait par API : `POST https://api-v2.feexpay.me/api/payouts/public/...`, répond `PENDING` ; statut à relire
  (`/api/payouts/status/public/<reference>`) : `SUCCESSFUL` ou `FAILED`.
- En-tête `Idempotency-Key` (UUID) sur dépôts et retraits : rejouer une demande sans payer deux fois.
- Webhook signé (HMAC SHA-256, à activer dans leur tableau de bord).
- Sandbox avec retraits simulés (`sandbox-api.feexpay.me`) ; retrait Orange Côte d'Ivoire annoncé « pas encore disponible ».
- Montants : 100 à 2 000 000 XOF selon la page des erreurs (minimum 50 pour un retrait MTN / Moov au Bénin).

## Points de blocage possibles
1. **Retraits à faire activer** par leur support (erreur `ERR_PAYOUT_NOT_ENABLED`).
2. **Adresse IP du serveur à déclarer**, sinon retrait refusé. Render utilise des plages d'adresses partagées ; une adresse
   dédiée est une option de Render.
3. **Solde séparé par réseau** : un dépôt MTN ne finance pas un retrait Moov (`Low Balance`).
4. Frais de retrait ajoutés au montant envoyé : notre solde est débité des deux.
5. Conditions générales : prêts sans agrément interdits ; fonds blocables en cas de soupçon.

## Questions à poser à FeexPay (avant le passage en réel ; Pédro préfère tester d'abord)
1. Activez-vous les retraits par API pour une application de tontine ? Avec quels documents et quel délai ?
2. Acceptez-vous une plage d'adresses IP (CIDR), ou seulement des adresses uniques ?
3. Peut-on déplacer de l'argent d'un réseau à un autre, ou retirer sur un réseau avec le solde d'un autre ? À quel prix ?
4. Nombre et montant maximum de retraits par numéro et par jour ?
5. Pour un dépôt de 1 000 F : combien paie le membre, combien arrive sur notre solde, et quand est-il utilisable ?
6. Tarif d'un retrait Celtiis ? Retrait Orange Côte d'Ivoire disponible en réel ? Taxes comprises ?

## Mode test (sandbox), lu en détail le 31/12/2026
- Compte de test créé seul sur `https://sandbox-app.feexpay.me` : clés `test_key_…` et boutique immédiates, « aucune configuration
  préalable ». Dépôts **et retraits** simulés, API `https://sandbox-api.feexpay.me`.
- Le résultat dépend des 2 derniers chiffres du numéro : `00` réussi, `01` à `04` échec, `05` en attente puis réussi (~20 s), `06` en
  attente puis refusé. Tout autre numéro est refusé.
- Le solde de test est séparé par réseau, comme en réel : faire un dépôt MTN avant un retrait MTN. Solde : `GET /api/balance/public/getByShop/<boutique>`.
- Wave et Orange (Côte d'Ivoire) renvoient une adresse de page, fictive en test.
- Activation des retraits et adresse IP : ne concernent, d'après la doc, que le passage en réel.

## Points techniques pour le code
- En-têtes : `Authorization: Bearer <clé>`, `Idempotency-Key: <UUID>`. Corps d'un dépôt : `shop`, `amount`, `phoneNumber`, `description`
  (40 caractères), `callback_info`. Corps d'un retrait : pareil avec `motif` (30 caractères, sans caractère spécial) et `network` au
  Bénin (MTN, Moov) et au Togo.
- Dépôt : `/api/transactions/public/requesttopay/<réseau>` (`mtn`, `moov`, `celtiis_bj`, `mtn_ci`, `moov_ci`, `wave_ci`, `orange_ci`,
  `togocom_tg`, `moov_tg`). Statut : `/api/transactions/public/single/status/<reference>`.
- Retrait : `/api/payouts/public/transfer/global` (Bénin MTN / Moov), `celtiis_bj`, `mtn_ci`, `moov_ci`, `wave_ci`, `togo`.
- `IN PENDING STATE` = `PENDING`. En test : montant de 10 à 1 000 000.
- Webhook : HMAC-SHA256 de `{x-feexpay-timestamp}.{x-feexpay-delivery-id}.{corps brut}`, en-tête `x-feexpay-signature: v1=…`, refus au-delà
  de 5 minutes. Événements `transaction.successful` / `.failed`, `payout.successful` / `.failed`.
- Le SDK Node officiel n'est pas nécessaire : appels directs avec `fetch`.
- Sources : https://docs.feexpay.me (sections `sandbox`, `services-payout`, `webhook`, `idempotency`), https://feexpay.me/pricing,
  https://render.com/docs/outbound-ip-addresses ; copie lisible non officielle : https://github.com/misterkante/feexpay-docs-mcp
