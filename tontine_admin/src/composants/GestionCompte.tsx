import { Ban, Check, Copy, KeyRound, LockOpen, Play, RectangleEllipsis, UserX } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  useChangerStatut,
  useDebloquer,
  useReinitialiserCode,
  useReinitialiserMotDePasse,
} from "../api/requetes";
import type { FicheMembre, Pays } from "../api/types";
import { formaterDateHeure } from "../utils/format";
import { Bouton } from "./Bouton";
import { Carte, Definitions } from "./Elements";
import { Fenetre } from "./Fenetre";

type Action = "debloquer" | "motDePasse" | "code" | "suspendre" | "reactiver" | "cloturer";

/** Date de fin si le blocage dure encore, sinon null. */
const encoreBloque = (iso: string | null) => (iso && new Date(iso) > new Date() ? iso : null);

/** État de sécurité du compte et actions de l'administrateur (toutes journalisées). */
export function GestionCompte({ fiche, pays }: { fiche: FicheMembre; pays?: Pays }) {
  const { membre, blocage } = fiche;
  const [action, setAction] = useState<Action | null>(null);
  const fermer = () => setAction(null);
  const estMembre = membre.role === "membre";
  const cloture = membre.statut === "cloture";

  const etat = (fin: string | null, essais: number) => {
    const bloque = encoreBloque(fin);
    if (bloque) return `Bloqué jusqu'au ${formaterDateHeure(bloque, pays?.fuseau)}`;
    return essais > 0 ? `${essais} essai${essais > 1 ? "s" : ""} raté${essais > 1 ? "s" : ""}` : "Normal";
  };
  const aDebloquer =
    blocage.tentativesConnexionEchouees > 0 ||
    blocage.tentativesCodeRetraitEchouees > 0 ||
    encoreBloque(blocage.connexionBloqueeJusqua) !== null ||
    encoreBloque(blocage.codeRetraitBloqueJusqua) !== null;

  return (
    <Carte titre="Gestion du compte">
      <Definitions
        lignes={[
          ["Connexion", etat(blocage.connexionBloqueeJusqua, blocage.tentativesConnexionEchouees)],
          [
            "Code de retrait",
            blocage.codeRetraitDefini
              ? etat(blocage.codeRetraitBloqueJusqua, blocage.tentativesCodeRetraitEchouees)
              : "Pas encore choisi",
          ],
        ]}
      />
      {cloture ? (
        <p className="texte-doux">Ce compte est clôturé : plus aucune action n'est utile.</p>
      ) : (
        <div className="actions">
          <Bouton icone={LockOpen} disabled={!aDebloquer} onClick={() => setAction("debloquer")}>
            Débloquer le compte
          </Bouton>
          {estMembre && (
            <>
              <Bouton icone={KeyRound} onClick={() => setAction("motDePasse")}>
                Réinitialiser le mot de passe
              </Bouton>
              <Bouton
                icone={RectangleEllipsis}
                disabled={!blocage.codeRetraitDefini}
                onClick={() => setAction("code")}
              >
                Effacer le code de retrait
              </Bouton>
              {membre.statut === "actif" ? (
                <Bouton icone={Ban} onClick={() => setAction("suspendre")}>
                  Suspendre le compte
                </Bouton>
              ) : (
                <Bouton icone={Play} onClick={() => setAction("reactiver")}>
                  Réactiver le compte
                </Bouton>
              )}
              <Bouton variante="danger" icone={UserX} onClick={() => setAction("cloturer")}>
                Clôturer le compte
              </Bouton>
            </>
          )}
        </div>
      )}
      {action === "debloquer" && <Debloquer id={membre.id} nom={membre.nom} surFermer={fermer} />}
      {action === "motDePasse" && <MotDePasse id={membre.id} nom={membre.nom} surFermer={fermer} />}
      {action === "code" && <CodeRetrait id={membre.id} nom={membre.nom} surFermer={fermer} />}
      {(action === "suspendre" || action === "reactiver" || action === "cloturer") && (
        <Statut id={membre.id} nom={membre.nom} action={action} surFermer={fermer} />
      )}
    </Carte>
  );
}

interface PropsAction {
  id: number;
  nom: string;
  surFermer: () => void;
}

/** Fenêtre de confirmation : explication, erreur éventuelle du serveur, deux boutons. */
function Confirmation({
  titre,
  texteAction,
  danger = false,
  bloquee = false,
  enCours,
  erreur,
  surConfirmer,
  surFermer,
  children,
}: {
  titre: string;
  texteAction: string;
  danger?: boolean;
  bloquee?: boolean;
  enCours: boolean;
  erreur: Error | null;
  surConfirmer: () => void;
  surFermer: () => void;
  children: ReactNode;
}) {
  return (
    <Fenetre titre={titre} surFermer={surFermer} verrouillee={enCours}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          surConfirmer();
        }}
      >
        {children}
        {erreur && (
          <p className="message message-erreur" role="alert">
            {erreur.message}
          </p>
        )}
        <div className="fenetre-boutons">
          <Bouton onClick={surFermer} disabled={enCours}>
            Annuler
          </Bouton>
          <Bouton
            type="submit"
            variante={danger ? "danger" : "principal"}
            enCours={enCours}
            disabled={bloquee}
          >
            {texteAction}
          </Bouton>
        </div>
      </form>
    </Fenetre>
  );
}

function Debloquer({ id, nom, surFermer }: PropsAction) {
  const action = useDebloquer(id);
  return (
    <Confirmation
      titre="Débloquer le compte"
      texteAction="Débloquer"
      enCours={action.isPending}
      erreur={action.error}
      surConfirmer={() => action.mutate(undefined, { onSuccess: surFermer })}
      surFermer={surFermer}
    >
      <p>
        Les essais ratés de <strong>{nom}</strong> seront remis à zéro, pour la connexion et pour le
        code de retrait.
      </p>
    </Confirmation>
  );
}

function CodeRetrait({ id, nom, surFermer }: PropsAction) {
  const action = useReinitialiserCode(id);
  return (
    <Confirmation
      titre="Effacer le code de retrait"
      texteAction="Effacer le code"
      enCours={action.isPending}
      erreur={action.error}
      surConfirmer={() => action.mutate(undefined, { onSuccess: surFermer })}
      surFermer={surFermer}
    >
      <p>
        <strong>{nom}</strong> devra choisir un nouveau code dans l'application avant de pouvoir
        retirer. Vérifiez d'abord son identité.
      </p>
    </Confirmation>
  );
}

function MotDePasse({ id, nom, surFermer }: PropsAction) {
  const action = useReinitialiserMotDePasse(id);
  const [copie, setCopie] = useState<"oui" | "echec" | null>(null);
  const motDePasse = action.data?.motDePasseTemporaire;

  if (motDePasse) {
    return (
      <Fenetre titre="Mot de passe temporaire" surFermer={surFermer} verrouillee>
        <p>
          Transmettez ce mot de passe à <strong>{nom}</strong>. Il ne sera{" "}
          <strong>plus jamais affiché</strong>.
        </p>
        <p className="secret">
          <code>{motDePasse}</code>
          <Bouton
            icone={copie === "oui" ? Check : Copy}
            onClick={() =>
              navigator.clipboard.writeText(motDePasse).then(
                () => setCopie("oui"),
                () => setCopie("echec"),
              )
            }
          >
            {copie === "oui" ? "Copié" : "Copier"}
          </Bouton>
        </p>
        {copie === "echec" && (
          <p className="message message-erreur" role="alert">
            Copie impossible : notez le mot de passe à la main.
          </p>
        )}
        <div className="fenetre-boutons">
          <Bouton variante="principal" onClick={surFermer}>
            J'ai transmis le mot de passe
          </Bouton>
        </div>
      </Fenetre>
    );
  }
  return (
    <Confirmation
      titre="Réinitialiser le mot de passe"
      texteAction="Créer un mot de passe"
      enCours={action.isPending}
      erreur={action.error}
      surConfirmer={() => action.mutate()}
      surFermer={surFermer}
    >
      <p>
        Un mot de passe temporaire remplacera celui de <strong>{nom}</strong>, qui sera déconnecté
        de tous ses appareils. Vérifiez d'abord son identité.
      </p>
    </Confirmation>
  );
}

const TEXTES_STATUT = {
  suspendre: {
    statut: "suspendu",
    titre: "Suspendre le compte",
    bouton: "Suspendre",
    texte:
      "sera déconnecté et ne pourra plus utiliser l'application. Son argent est conservé. Vous pourrez réactiver le compte à tout moment.",
  },
  reactiver: {
    statut: "actif",
    titre: "Réactiver le compte",
    bouton: "Réactiver",
    texte: "pourra de nouveau se connecter et utiliser l'application.",
  },
  cloturer: {
    statut: "cloture",
    titre: "Clôturer le compte",
    bouton: "Clôturer définitivement",
    texte:
      "ne pourra plus jamais utiliser ce compte. C'est possible seulement si ses soldes sont à zéro et si aucune transaction n'est en attente.",
  },
} as const;

function Statut({
  id,
  nom,
  action,
  surFermer,
}: PropsAction & { action: keyof typeof TEXTES_STATUT }) {
  const t = TEXTES_STATUT[action];
  const changement = useChangerStatut(id);
  const [motif, setMotif] = useState("");
  const [compris, setCompris] = useState(false);
  const definitif = action === "cloturer";
  return (
    <Confirmation
      titre={t.titre}
      texteAction={t.bouton}
      danger={definitif}
      bloquee={definitif && !compris}
      enCours={changement.isPending}
      erreur={changement.error}
      surConfirmer={() =>
        changement.mutate(
          { statut: t.statut, motif: motif.trim() || undefined },
          { onSuccess: surFermer },
        )
      }
      surFermer={surFermer}
    >
      <p>
        <strong>{nom}</strong> {t.texte}
      </p>
      <label htmlFor="motif">Motif (gardé dans le journal)</label>
      <textarea
        id="motif"
        rows={2}
        maxLength={255}
        value={motif}
        onChange={(e) => setMotif(e.target.value)}
      />
      {definitif && (
        <label className="case">
          <input type="checkbox" checked={compris} onChange={(e) => setCompris(e.target.checked)} />
          Je comprends que la clôture est définitive.
        </label>
      )}
    </Confirmation>
  );
}
