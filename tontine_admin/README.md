# Site administrateur (My Cash)

Site web réservé aux administrateurs : tableau de bord, membres, transactions, journal.
React, Vite, TypeScript, React Query.

## Lancer en local

```bash
cd tontine_admin
npm install
cp .env.example .env   # API_CIBLE = serveur à utiliser
npm run dev            # http://localhost:5173
```

Le serveur visé doit contenir les routes `/admin/auth/...`. Connexion avec le compte admin
(`ADMIN_PHONE`, `ADMIN_PASSWORD` du `.env` du backend).

## Vérifier

```bash
npm run lint
npm test
npm run build
```

## Mettre en ligne (Vercel)

1. **D'abord** pousser le backend et attendre la fin du déploiement sur Render.
2. Vercel → **Add New… → Project** → choisir le dépôt.
3. **Root Directory** : `tontine_admin`. Vite est détecté tout seul. Aucune variable à ajouter.
4. **Deploy**, puis se connecter sur l'adresse donnée.
5. Render → **Environment** → `CORS_ORIGIN` = cette adresse, sans `/` à la fin.

Si l'adresse du backend change, la changer aussi dans `vercel.json`.

## Sécurité

- Le jeton long est dans un cookie `HttpOnly`, `Secure`, `SameSite=Strict` (8 h sans activité).
  Le jeton d'accès reste en mémoire. Ne jamais les écrire dans `localStorage`.
- Le site appelle toujours `/api/v1` sur sa propre adresse ; Vite (local) ou Vercel (en ligne)
  relaie vers le serveur. Ne pas appeler Render directement : le cookie serait refusé.
- La politique CSP de `vercel.json` bloque tout script, style ou police venant d'un autre site.
