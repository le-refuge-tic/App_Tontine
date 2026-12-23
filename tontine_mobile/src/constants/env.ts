// Variables d'environnement dérivées en constantes simples.

/** URL de base de l'API, sans barre oblique finale. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
