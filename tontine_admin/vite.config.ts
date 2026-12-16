import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// Le site appelle toujours « /api/v1 » sur sa propre adresse. En développement,
// Vite relaie vers le serveur ; en ligne, c'est Vercel (vercel.json). Le
// navigateur ne voit qu'un seul site : le cookie de session reste accepté.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "API_");
  const relais = {
    "/api/v1": {
      target: env.API_CIBLE || "http://localhost:3000",
      changeOrigin: true,
    },
  };
  return {
    plugins: [react()],
    // Aucun fichier intégré en « data: » : la CSP (vercel.json) bloquerait les polices.
    build: { assetsInlineLimit: 0 },
    server: { port: 5173, proxy: relais, allowedHosts: [".app.github.dev"] },
    preview: { port: 4173, proxy: relais, allowedHosts: [".app.github.dev"] },
  };
});
