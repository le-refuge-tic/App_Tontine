/**
 * Essai d'un retrait (payout) FedaPay, sans passer par l'app ni par la base.
 * SANDBOX SEULEMENT : l'adresse sandbox est écrite ici, une clé live y est refusée.
 *
 *   npm run essai:retrait
 *   npm run essai:retrait -- --mode auto --numero 66000001 --montant 500
 *
 * `--mode` : momo_test (défaut), auto (aucun mode envoyé) ou un code (mtn_open).
 * N'affiche jamais la clé. FedaPay limite à 3 retraits par numéro et par 24 h.
 */
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';

const BASE = 'https://sandbox-api.fedapay.com/v1';
const DUREE_SUIVI_MS = 45_000;
const PAUSE_MS = 3_000;

const { values: options } = parseArgs({
  options: {
    mode: { type: 'string', default: 'momo_test' },
    numero: { type: 'string', default: '64000001' },
    montant: { type: 'string', default: '500' },
    pays: { type: 'string', default: 'BJ' },
  },
});

if (existsSync('.env')) process.loadEnvFile('.env');
const cle = process.env.FEDAPAY_SECRET_KEY;
if (!cle) arreter('FEDAPAY_SECRET_KEY est vide dans le .env.');
if (cle.includes('live')) arreter('Clé LIVE détectée : essai refusé.');
const montant = Number(options.montant);
if (!Number.isInteger(montant) || montant <= 0) arreter('Montant invalide.');

function arreter(message) {
  console.error(`ARRÊT : ${message}`);
  process.exit(1);
}

async function appeler(methode, chemin, corps) {
  const reponse = await fetch(`${BASE}${chemin}`, {
    method: methode,
    headers: {
      Authorization: `Bearer ${cle}`,
      'Content-Type': 'application/json',
    },
    body: corps ? JSON.stringify(corps) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const texte = await reponse.text();
  let donnees;
  try {
    donnees = JSON.parse(texte);
  } catch {
    donnees = texte.slice(0, 500);
  }
  return { ok: reponse.ok, statut: reponse.status, donnees };
}

/** FedaPay emballe ses objets : { "v1/payout": { … } }. */
const deballer = (donnees) => donnees?.['v1/payout'] ?? donnees;

const resumer = (p) => ({
  id: p?.id,
  status: p?.status,
  mode: p?.mode,
  last_error_code: p?.last_error_code,
  last_error_message: p?.last_error_message,
});

const soldes = await appeler('GET', '/balances');
console.log(`\n1. Soldes du compte sandbox (HTTP ${soldes.statut})`);
const liste = soldes.donnees?.['v1/balances'];
console.log(
  Array.isArray(liste)
    ? liste.map((b) => `   ${b.mode} : ${b.amount}`).join('\n')
    : soldes.donnees,
);
if (soldes.statut === 401) arreter('clé refusée (clé sandbox attendue).');

console.log(`\n2. Création : ${montant}, mode « ${options.mode} »`);
const creation = await appeler('POST', '/payouts', {
  amount: montant,
  currency: { iso: 'XOF' },
  description: 'Essai de retrait (sandbox)',
  ...(options.mode === 'auto' ? {} : { mode: options.mode }),
  customer: {
    firstname: 'Essai',
    lastname: 'Retrait',
    phone_number: { number: options.numero, country: options.pays },
  },
});
console.log(`   HTTP ${creation.statut}`);
if (!creation.ok) {
  console.log(creation.donnees);
  arreter('création refusée, voir le message ci-dessus.');
}
const { id } = deballer(creation.donnees);
console.log('  ', resumer(deballer(creation.donnees)));

console.log(`\n3. Envoi vers ${options.numero}`);
const envoi = await appeler('PUT', '/payouts/start', {
  payouts: [
    {
      id,
      phone_number: { number: options.numero, country: options.pays },
    },
  ],
});
console.log(`   HTTP ${envoi.statut}`);
if (!envoi.ok) {
  console.log(JSON.stringify(envoi.donnees, null, 2));
  arreter('envoi refusé, voir le message ci-dessus.');
}

console.log('\n4. Suivi du statut');
const debut = Date.now();
let dernier;
while (Date.now() - debut < DUREE_SUIVI_MS) {
  const lecture = await appeler('GET', `/payouts/${id}`);
  dernier = deballer(lecture.donnees);
  console.log(`   ${dernier?.status ?? `HTTP ${lecture.statut}`}`);
  if (['sent', 'failed'].includes(dernier?.status)) break;
  await new Promise((r) => setTimeout(r, PAUSE_MS));
}
console.log('\nRÉSULTAT :', resumer(dernier));
