import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Platform, StyleSheet, Text, View } from "react-native";
import { Stack, router, useGlobalSearchParams, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { QueryClient, QueryClientProvider, focusManager } from "@tanstack/react-query";
import { StatusBar } from "expo-status-bar";
import { theme } from "@/theme";
import {
  LIB_CHARGEMENT_LONG,
  LIB_ERREUR_RESEAU,
  LIB_REESSAYER,
  LIB_SE_DECONNECTER,
  LIB_SERVEUR_REVEIL,
} from "@/constants/libelles";
import { BandeauReveilServeur } from "@/components/BandeauReveilServeur";
import { useServeurEnReveil } from "@/hooks/useServeurEnReveil";
import { NOM_APP } from "@/constants/app";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { ToastProvider } from "@/components/Toast";
import { useChargementSouscription, useEtatSouscription } from "@/hooks/useRequetes";
import { useSuiviNotifications } from "@/hooks/useSuiviNotifications";
import { Bouton } from "@/components/Bouton";
import { useEtatPresentation } from "@/utils/presentation";
import { useEtatPropositionKyc } from "@/utils/propositionKyc";
import { restaurerPreferences } from "@/utils/preferencesAffichage";

SplashScreen.preventAutoHideAsync().catch(() => {});
void restaurerPreferences();

// Sur téléphone, React Query ne sait pas seul quand l'app revient au premier
// plan : sans ce branchement, `refetchOnWindowFocus` ne fait rien, et la
// vérification des notifications toutes les 30 s ne s'arrête pas en arrière-plan.
if (Platform.OS !== "web") {
  focusManager.setEventListener((auPremierPlan) => {
    const abonnement = AppState.addEventListener("change", (etat) => auPremierPlan(etat === "active"));
    return () => abonnement.remove();
  });
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: true,
    },
  },
});

export default function RootLayout() {
  const [policesChargees] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  if (!policesChargees) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <StatusBar style="dark" />
          <RacineApp />
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

/**
 * RacineApp : le Stack est rendu UNE SEULE FOIS et ne se démonte plus jamais.
 * Le splash est caché quand la session ET la souscription sont connues (ou
 * après 6 s de délai maximum). Pendant l'attente, un écran opaque en JS
 * recouvre le Stack pour masquer les transitions intermédiaires — c'est un
 * overlay positionné en absolu, pas un démontage du Stack.
 */
function RacineApp() {
  const { etatSession } = useAuth();
  // Nouvelles notifications : message en haut de l'écran et données rechargées.
  useSuiviNotifications();
  const etatSouscription = useEtatSouscription();
  const { jamaisRecue } = useChargementSouscription();
  const etatPresentation = useEtatPresentation();

  // "prêt" : vrai dès qu'on sait où rediriger l'utilisateur.
  //   - Déconnecté : dès que etatSession est connu (pas besoin de la souscription).
  //   - Connecté   : quand la souscription est aussi connue (oui / non).
  // Une fois passé à true, ne repasse JAMAIS à false.
  const [splashCaché, setSplashCaché] = useState(false);
  const [depasse, setDepasse] = useState(false);
  // Ref pour s'assurer qu'on n'appelle hideAsync qu'une seule fois.
  const hideCalledRef = useRef(false);

  // Délai de 6 s : déblocage de secours si la souscription ne répond pas.
  useEffect(() => {
    if (etatSession !== "connecte") return;
    const t = setTimeout(() => setDepasse(true), 6000);
    // À la déconnexion, on repart de zéro pour la prochaine connexion.
    return () => {
      clearTimeout(t);
      setDepasse(false);
    };
  }, [etatSession]);

  const sessionConnue = etatSession !== "chargement";
  const presentationConnue = etatPresentation !== "chargement";
  // Si la présentation est à voir, on l'affiche sans attendre la souscription.
  const souscriptionConnue =
    etatSession === "deconnecte" ||
    etatPresentation === "a_voir" ||
    etatSouscription !== "inconnu" ||
    depasse;
  const pret = sessionConnue && presentationConnue && souscriptionConnue;
  const attenteBloquante =
    splashCaché && depasse && etatSession === "connecte" && etatPresentation !== "a_voir" && jamaisRecue && etatSouscription === "inconnu";

  useEffect(() => {
    if (pret && !hideCalledRef.current) {
      hideCalledRef.current = true;
      SplashScreen.hideAsync().catch(() => {});
      setSplashCaché(true);
    }
  }, [pret]);

  return (
    <>
      {/* Le Stack est toujours monté, GateNavigation gère les redirections. */}
      <GateNavigation />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="presentation" options={{ animation: "fade" }} />
        <Stack.Screen name="parametres" options={{ presentation: "card" }} />
        <Stack.Screen name="mon-score" options={{ presentation: "card" }} />
        <Stack.Screen name="notifications" options={{ presentation: "card" }} />
        <Stack.Screen name="nouveau-cycle" options={{ presentation: "card" }} />
        <Stack.Screen name="outils-test" options={{ presentation: "card" }} />
        <Stack.Screen name="documents-legaux/[type]" options={{ presentation: "card" }} />
        <Stack.Screen name="accepter-conditions" options={{ animation: "fade", gestureEnabled: false }} />
        <Stack.Screen name="definir-code-retrait" options={{ animation: "fade", gestureEnabled: false }} />
        <Stack.Screen name="verifier-identite" options={{ presentation: "card" }} />
        <Stack.Screen name="paiement-retour" options={{ animation: "none" }} />
      </Stack>

      {/*
       * Overlay opaque : recouvre le Stack pendant que le splash est encore
       * visible (session ou souscription pas encore connues). Disparaît dès
       * que splashCaché = true. Toujours monté mais invisible après, donc
       * aucun démontage de Stack.
       */}
      {!splashCaché && (
        <View style={stylesOverlay.fond} pointerEvents="none" />
      )}

      {/*
       * Écran d'attente : affiché seulement si la souscription n'a JAMAIS été
       * reçue après 6 s (ex. serveur qui se réveille). Les rechargements en
       * arrière-plan ne l'affichent pas : les écrans gardent leurs données.
       * Positionné en absolu par-dessus le Stack — le Stack reste intact.
       */}
      {attenteBloquante && <EcranChargementBloque />}

      {/* Serveur qui se réveille : bandeau en haut (l'écran d'attente le dit déjà lui-même). */}
      <BandeauReveilServeur masque={attenteBloquante} />
    </>
  );
}

/**
 * Deux états : « chargement long » (requête encore en cours, indicateur) ou
 * « erreur » (échec définitif : Réessayer relance la requête, sans déconnecter).
 */
function EcranChargementBloque() {
  const { seDeconnecter } = useAuth();
  const { enErreur, relancer } = useChargementSouscription();
  const enReveil = useServeurEnReveil();

  return (
    <View style={stylesAttente.fond}>
      <Text style={[theme.typographie.titre, stylesAttente.nom]}>{NOM_APP}</Text>
      {!enErreur && (
        <ActivityIndicator color={theme.couleurs.primaire} style={stylesAttente.indicateur} />
      )}
      <Text style={[theme.typographie.corps2, stylesAttente.message]}>
        {enErreur ? LIB_ERREUR_RESEAU : enReveil ? LIB_SERVEUR_REVEIL : LIB_CHARGEMENT_LONG}
      </Text>
      {enErreur && (
        <>
          <Bouton
            libelle={LIB_REESSAYER}
            variante="secondaire"
            iconeGauche="refresh-outline"
            onPress={relancer}
            style={stylesAttente.bouton}
          />
          <Bouton
            libelle={LIB_SE_DECONNECTER}
            variante="fantome"
            onPress={() => void seDeconnecter()}
          />
        </>
      )}
    </View>
  );
}

const stylesOverlay = StyleSheet.create({
  fond: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: theme.couleurs.fond,
    zIndex: 100,
  },
});

const stylesAttente = StyleSheet.create({
  fond: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: theme.couleurs.fond,
    zIndex: 100,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.espacements.contenu,
    gap: 16,
  },
  nom: {
    color: theme.couleurs.textePrimaire,
  },
  indicateur: {
    marginVertical: 8,
  },
  message: {
    color: theme.couleurs.texteSecondaire,
    textAlign: "center",
  },
  bouton: {
    minWidth: 160,
    marginTop: 8,
  },
});

/** Portail de redirection selon l'authentification et la souscription active. */
function GateNavigation() {
  const { etatSession, membre } = useAuth();
  const etatSouscription = useEtatSouscription();
  const etatPresentation = useEtatPresentation();
  const segments = useSegments();
  const { proposition } = useGlobalSearchParams<{ proposition?: string }>();

  const estAuthentifie = etatSession === "connecte";
  const estAdmin = membre?.role === "admin";
  // Textes légaux dont la nouvelle version n'est pas encore acceptée (GET /auth/moi).
  const doitAccepterConditions = (membre?.documentsAAccepter?.length ?? 0) > 0;

  // Ancien membre, ou code effacé par un administrateur (GET /auth/moi).
  const doitDefinirCode = membre?.codeRetraitDefini === false;

  // Vérification d'identité proposée une fois (jamais imposée), avant le
  // choix de la mise. Lu sur le téléphone, pour ce membre.
  const kycAFaire = !estAdmin && membre?.kyc?.statut === "a_faire";
  const etatPropositionKyc = useEtatPropositionKyc(estAuthentifie && !estAdmin ? membre?.id : undefined);

  useEffect(() => {
    if (etatSession === "chargement") return;
    if (etatPresentation === "chargement") return;

    const segment0 = segments[0] as string | undefined;
    const dansAuth = segment0 === "(auth)";
    const dansPresentation = segment0 === "presentation";
    const dansConditions = segment0 === "accepter-conditions";
    const dansCode = segment0 === "definir-code-retrait";

    // Premier lancement : présentation pour tout le monde (connecté ou non).
    if (etatPresentation === "a_voir") {
      if (!dansPresentation) router.replace("/presentation");
      return;
    }

    // Lecture d'un texte légal : possible connecté ou non (inscription, acceptation).
    if (segment0 === "documents-legaux") return;

    if (estAuthentifie && etatSouscription === "inconnu") return;

    if (!estAuthentifie) {
      if (!dansAuth) router.replace("/bienvenue");
      return;
    }
    // L'admin n'a pas de souscription : on le laisse sur l'accueil
    // sans jamais le renvoyer vers choisir-mise.
    if (estAdmin) {
      if (dansAuth || dansPresentation || dansConditions || dansCode || segment0 === "(onboarding)") router.replace("/");
      return;
    }
    // Nouvelle version des CGU ou de la politique : rien d'autre tant qu'elle n'est pas acceptée.
    if (doitAccepterConditions) {
      if (!dansConditions) router.replace("/accepter-conditions");
      return;
    }
    if (doitDefinirCode) {
      if (!dansCode) router.replace("/definir-code-retrait");
      return;
    }
    if (kycAFaire && etatPropositionKyc === "chargement") return;
    if (kycAFaire && etatPropositionKyc === "a_voir") {
      if (segment0 !== "verifier-identite") {
        router.replace({ pathname: "/verifier-identite", params: { proposition: "1" } });
      }
      return;
    }
    if (etatSouscription === "non") {
      const dansOnboarding = segment0 === "(onboarding)";
      // Les groupes sont ouverts à tous, même sans tontine personnelle.
      if (!dansOnboarding && segment0 !== "groupes") router.replace("/choisir-mise");
    } else {
      // « Plus tard » ou « Continuer » sur la proposition KYC : elle est terminée.
      const propositionFinie =
        segment0 === "verifier-identite" && proposition === "1" && etatPropositionKyc === "vue";
      if (dansAuth || dansPresentation || dansConditions || dansCode || propositionFinie || segment0 === "(onboarding)") {
        router.replace("/");
      }
    }
  }, [
    estAuthentifie,
    estAdmin,
    doitAccepterConditions,
    doitDefinirCode,
    kycAFaire,
    etatPropositionKyc,
    etatSession,
    etatSouscription,
    etatPresentation,
    segments,
    proposition,
  ]);

  return null;
}
