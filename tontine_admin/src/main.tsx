import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import { ErreurApi } from "./api/client";
import { App } from "./App";
import { FournisseurSession } from "./session/FournisseurSession";
import "./styles.css";

const clientRequetes = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Inutile de réessayer un refus (4xx) : seules les pannes le sont, une fois.
      retry: (essais, erreur) =>
        essais < 1 && erreur instanceof ErreurApi && (erreur.statut === 0 || erreur.statut >= 500),
    },
  },
});

createRoot(document.getElementById("racine")!).render(
  <StrictMode>
    <QueryClientProvider client={clientRequetes}>
      <BrowserRouter>
        <FournisseurSession>
          <App />
        </FournisseurSession>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
