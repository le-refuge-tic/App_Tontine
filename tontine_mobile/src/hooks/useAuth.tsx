import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { auth, getRefreshToken, effacerJetons, definirRappelSessionPerdue } from "@/api";
import { EST_MODE_DEMO } from "@/constants/env";
import {
  DELAI_MIN_RECHARGE_MEMBRE_MS,
  DELAI_PROFIL_COMPLET_MS,
  DELAI_RELANCE_MOI_INITIAL_MS,
  DELAI_RELANCE_MOI_MAX_MS,
} from "@/constants/app";
import { membreDemo } from "@/api/fixtures";
import type { Membre, Pays, VersionsAcceptees } from "@/api/types";
import { definirPaysCourant, restaurerPaysCourant } from "@/utils/paysCourant";
import { enregistrerDernierPays } from "@/utils/preferencesLocales";

/** Identifiants de connexion, avec le pays choisi (voir GET /pays). */
export interface ParamsConnexion {
  phone: string;
  password: string;
  pays: Pays;
}

/** Inscription : identifiants, nom et versions des textes légaux acceptés. */
export interface ParamsInscription extends ParamsConnexion {
  nom: string;
  codeRetrait: string;
  versions: VersionsAcceptees;
}

/**
 * État de la session :
 * - "chargement" : lecture locale des jetons en cours (expo-secure-store).
 *   Aucune redirection ni rendu d'écran tant que cet état persiste.
 * - "connecte"   : un membre est authentifié (jetons locaux présents ou
 *   connexion/inscription réussie). La validation réseau peut encore être
 *   en cours en arrière-plan.
 * - "deconnecte" : pas de jeton local valide, ou session révoquée.
 */
export type EtatSession = "chargement" | "connecte" | "deconnecte";

interface AuthContextType {
  membre: Membre | null;
  etatSession: EtatSession;
  /** @deprecated Utiliser etatSession === "connecte" */
  estAuthentifie: boolean;
  /** @deprecated Utiliser etatSession === "chargement" */
  estEnChargement: boolean;
  seConnecter: (params: ParamsConnexion) => Promise<void>;
  sInscrire: (params: ParamsInscription) => Promise<void>;
  seDeconnecter: () => Promise<void>;
  rafraichirMembre: () => Promise<void>;
  /** Reporte tout de suite à l'écran un changement que le serveur vient d'accepter. */
  modifierMembreLocal: (champs: Partial<Membre>) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [membre, setMembre] = useState<Membre | null>(null);
  const [etatSession, setEtatSession] = useState<EtatSession>("chargement");
  const queryClient = useQueryClient();

  /** Garde le membre et applique la devise et le fuseau de son pays. */
  const appliquerMembre = useCallback((m: Membre) => {
    if (m.pays) definirPaysCourant(m.pays);
    setMembre(m);
  }, []);

  const perdreSession = useCallback(() => {
    setMembre(null);
    setEtatSession("deconnecte");
    // Vide le cache : le prochain compte connecté ne voit rien de l'ancien.
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    definirRappelSessionPerdue(perdreSession);
  }, [perdreSession]);

  // Restauration de session au montage.
  useEffect(() => {
    let actif = true;

    void (async () => {
      // Mode démo : connecté immédiatement, pas de réseau.
      if (EST_MODE_DEMO) {
        if (actif) {
          appliquerMembre(membreDemo);
          setEtatSession("connecte");
        }
        return;
      }

      // Devise et fuseau du dernier pays connu, en attendant le serveur.
      await restaurerPaysCourant();

      // 1. Lecture locale des jetons (expo-secure-store, synchrone via getItem
      //    ou rapide via getItemAsync).
      const refreshToken = await getRefreshToken();

      if (!refreshToken) {
        // Aucun jeton stocké : déconnecté, pas besoin de réseau.
        if (actif) setEtatSession("deconnecte");
        return;
      }

      // 2. Jeton présent : on déclare l'utilisateur "connecté" immédiatement
      //    pour éviter le flash de l'écran de connexion. Le Stack s'affiche
      //    avec les squelettes pendant que la validation réseau se fait.
      if (actif) setEtatSession("connecte");

      // 3. Le membre (GET /auth/moi) est chargé par l'effet ci-dessous, qui
      //    réessaie tant qu'il n'a pas réussi.
    })();

    return () => {
      actif = false;
    };
  }, [appliquerMembre]);

  // Connecté mais membre inconnu (serveur endormi, pas de réseau au démarrage) :
  // on redemande GET /auth/moi avec un délai croissant, et tout de suite quand
  // l'application revient au premier plan. S'arrête dès que le membre est
  // chargé ou que la session est perdue (jetons invalides → perdreSession).
  // On ne déconnecte pas sur une simple coupure réseau.
  const membreManquant = etatSession === "connecte" && membre === null && !EST_MODE_DEMO;
  useEffect(() => {
    if (!membreManquant) return;
    let actif = true;
    let enCours = false;
    let delai = DELAI_RELANCE_MOI_INITIAL_MS;
    let minuteur: ReturnType<typeof setTimeout> | null = null;

    const essayer = async () => {
      if (!actif || enCours) return;
      enCours = true;
      if (minuteur) clearTimeout(minuteur);
      minuteur = null;
      try {
        const moi = await auth.obtenirMoi();
        if (actif) appliquerMembre(moi);
      } catch {
        if (actif) {
          minuteur = setTimeout(() => void essayer(), delai);
          delai = Math.min(delai * 2, DELAI_RELANCE_MOI_MAX_MS);
        }
      } finally {
        enCours = false;
      }
    };

    void essayer();
    const abonnement = AppState.addEventListener("change", (etat) => {
      if (etat === "active") {
        delai = DELAI_RELANCE_MOI_INITIAL_MS;
        void essayer();
      }
    });

    return () => {
      actif = false;
      if (minuteur) clearTimeout(minuteur);
      abonnement.remove();
    };
  }, [membreManquant, appliquerMembre]);

  // Retour au premier plan avec un membre chargé : on le recharge (statut KYC,
  // documents à accepter… ont pu changer pendant que l'app était cachée), au
  // plus une fois par DELAI_MIN_RECHARGE_MEMBRE_MS. Échec ignoré.
  const membreCharge = etatSession === "connecte" && membre !== null && !EST_MODE_DEMO;
  const dernierRechargement = useRef(0);
  useEffect(() => {
    if (!membreCharge) return;
    let actif = true;
    dernierRechargement.current = Date.now();
    const abonnement = AppState.addEventListener("change", (etat) => {
      if (etat !== "active") return;
      if (Date.now() - dernierRechargement.current < DELAI_MIN_RECHARGE_MEMBRE_MS) return;
      dernierRechargement.current = Date.now();
      auth
        .obtenirMoi()
        .then((m) => {
          if (actif) appliquerMembre(m);
        })
        .catch(() => undefined);
    });
    return () => {
      actif = false;
      abonnement.remove();
    };
  }, [membreCharge, appliquerMembre]);

  /**
   * Après connexion ou inscription. La réponse du serveur est incomplète (ni
   * pays, ni statut KYC, ni textes à accepter, ni « code défini ») : on attend
   * le membre complet (GET /auth/moi) **avant** d'ouvrir la session, pour que
   * GateNavigation aille tout de suite au bon écran (sinon : choix de la mise
   * affiché un instant avant la proposition KYC). Le bouton de l'écran tourne
   * pendant ce temps. Échec ou plus de DELAI_PROFIL_COMPLET_MS : session ouverte
   * avec le membre incomplet (+ pays choisi), complétée dès la réponse.
   */
  const ouvrirSession = useCallback(
    async (m: Membre, pays: Pays) => {
      enregistrerDernierPays(pays.code);
      const partiel: Membre = { ...m, codePays: m.codePays ?? pays.code, pays: m.pays ?? pays };
      if (EST_MODE_DEMO) {
        appliquerMembre(partiel);
        setEtatSession("connecte");
        return;
      }

      const demande = auth.obtenirMoi();
      let minuteur: ReturnType<typeof setTimeout> | undefined;
      const delaiDepasse = new Promise<null>((resoudre) => {
        minuteur = setTimeout(() => resoudre(null), DELAI_PROFIL_COMPLET_MS);
      });
      const complet = await Promise.race([demande, delaiDepasse]).catch(() => null);
      clearTimeout(minuteur);

      if (complet) {
        appliquerMembre(complet);
      } else {
        appliquerMembre(partiel);
        demande.then(appliquerMembre).catch(() => {});
      }
      setEtatSession("connecte");
    },
    [appliquerMembre],
  );

  const seConnecter = useCallback(
    async ({ phone, password, pays }: ParamsConnexion) => {
      const res = await auth.connecter({ phone, password, codePays: pays.code });
      await ouvrirSession(res.membre, pays);
    },
    [ouvrirSession],
  );

  const sInscrire = useCallback(
    async ({ nom, phone, password, codeRetrait, pays, versions }: ParamsInscription) => {
      const res = await auth.inscrire({ nom, phone, password, codeRetrait, codePays: pays.code, ...versions });
      await ouvrirSession(res.membre, pays);
    },
    [ouvrirSession],
  );

  const seDeconnecter = useCallback(async () => {
    if (!EST_MODE_DEMO) {
      const refresh = await getRefreshToken();
      if (refresh) {
        await auth.deconnecter(refresh).catch(() => {});
      } else {
        await effacerJetons();
      }
    }
    setMembre(null);
    setEtatSession("deconnecte");
    queryClient.clear();
  }, [queryClient]);

  const rafraichirMembre = useCallback(async () => {
    const moi = await auth.obtenirMoi();
    appliquerMembre(moi);
  }, [appliquerMembre]);

  const modifierMembreLocal = useCallback((champs: Partial<Membre>) => {
    setMembre((m) => (m ? { ...m, ...champs } : m));
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({
      membre,
      etatSession,
      estAuthentifie: etatSession === "connecte",
      estEnChargement: etatSession === "chargement",
      seConnecter,
      sInscrire,
      seDeconnecter,
      rafraichirMembre,
      modifierMembreLocal,
    }),
    [membre, etatSession, seConnecter, sInscrire, seDeconnecter, rafraichirMembre, modifierMembreLocal],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans un AuthProvider");
  return ctx;
}
