import { ArrowLeft, Check, X, ZoomIn } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  useDossierKyc,
  usePays,
  usePhotoKyc,
  useRefuserKyc,
  useValiderKyc,
} from "../api/requetes";
import type { DetailDossierKyc, Pays, TypePhotoKyc } from "../api/types";
import { Bouton } from "../composants/Bouton";
import { Confirmation } from "../composants/Confirmation";
import { Fenetre } from "../composants/Fenetre";
import {
  Carte,
  Definitions,
  Entete,
  Erreur,
  PastilleKyc,
  Squelette,
} from "../composants/Elements";
import { PHOTOS_KYC, TYPES_PIECE } from "../constants/libelles";
import { formaterDate, formaterDateHeure, trouverPays } from "../utils/format";

const MOTIF_MIN = 5;
const MOTIF_MAX = 500;

/** Une clé par dossier : les fenêtres repartent de zéro d'un dossier à l'autre. */
export function DossierKyc() {
  const id = Number(useParams().id);
  return <Contenu key={id} id={id} />;
}

function Contenu({ id }: { id: number }) {
  const detail = useDossierKyc(id);
  const { data: pays } = usePays();
  const [action, setAction] = useState<"valider" | "refuser" | null>(null);

  const retour = (
    <Link to="/verifications" className="retour">
      <ArrowLeft size={18} aria-hidden /> Vérifications
    </Link>
  );

  if (!detail.data) {
    return (
      <>
        {retour}
        <Entete titre="Dossier d'identité" />
        <Carte>
          {detail.isError ? (
            <Erreur erreur={detail.error} surReessayer={() => void detail.refetch()} />
          ) : (
            <Squelette lignes={8} />
          )}
        </Carte>
      </>
    );
  }

  const { dossier, historique } = detail.data;
  const p = trouverPays(pays, dossier.membre.codePays);
  const enAttente = dossier.statut === "en_attente";

  return (
    <>
      {retour}
      <Entete
        titre={dossier.nomComplet}
        texte={`Dossier n° ${dossier.id} · envoyé le ${formaterDateHeure(dossier.soumisLe, p?.fuseau)}`}
      >
        <PastilleKyc statut={dossier.statut} />
      </Entete>

      <div className="colonnes">
        <div>
          <Carte titre="Photos">
            <p className="texte-doux">
              Chaque photo ouverte est inscrite au journal. Vérifiez qu'elles sont nettes, que le
              visage du selfie est celui de la pièce, et que la pièce n'est pas expirée.
            </p>
            <div className="photos-kyc">
              {dossier.pieces
                .map((piece) => piece.type)
                .sort((a, b) => ORDRE_PHOTOS.indexOf(a) - ORDRE_PHOTOS.indexOf(b))
                .map((type) => (
                  <Photo key={type} id={dossier.id} type={type} />
                ))}
            </div>
          </Carte>
          {historique.length > 0 && <Historique historique={historique} pays={p} />}
        </div>
        <div>
          <Carte titre="Informations">
            <Definitions
              lignes={[
                [
                  "Compte",
                  <Link key="compte" to={`/membres/${dossier.membre.id}`}>
                    {dossier.membre.nom}
                  </Link>,
                ],
                ["Nom sur la pièce", dossier.nomComplet],
                ["Date de naissance", formaterDate(dossier.dateNaissance)],
                ["Adresse", dossier.adresse],
                ["Pièce", TYPES_PIECE[dossier.typePiece]],
                ["Numéro", <span key="numero" className="chiffres">{dossier.numeroPiece}</span>],
              ]}
            />
          </Carte>
          {enAttente ? (
            <Carte titre="Décision">
              <p className="texte-doux">
                Le membre reçoit une notification. Une fois l'identité validée, ses retraits ne
                sont plus plafonnés.
              </p>
              <div className="actions">
                <Bouton variante="principal" icone={Check} onClick={() => setAction("valider")}>
                  Valider l'identité
                </Bouton>
                <Bouton icone={X} onClick={() => setAction("refuser")}>
                  Refuser le dossier
                </Bouton>
              </div>
            </Carte>
          ) : (
            <Carte titre="Décision">
              <Definitions
                lignes={[
                  ["Décision", <PastilleKyc key="statut" statut={dossier.statut} />],
                  ["Par", dossier.decidePar?.nom ?? "—"],
                  ["Le", dossier.decideLe ? formaterDateHeure(dossier.decideLe, p?.fuseau) : "—"],
                  ...(dossier.motifRefus
                    ? ([["Motif", dossier.motifRefus]] as [string, string][])
                    : []),
                ]}
              />
            </Carte>
          )}
        </div>
      </div>

      {action === "valider" && (
        <Valider id={dossier.id} nom={dossier.membre.nom} surFermer={() => setAction(null)} />
      )}
      {action === "refuser" && (
        <Refuser id={dossier.id} nom={dossier.membre.nom} surFermer={() => setAction(null)} />
      )}
    </>
  );
}

const ORDRE_PHOTOS: TypePhotoKyc[] = ["recto", "verso", "selfie"];

/** Photo lue par le serveur (jamais d'adresse publique), affichée depuis la mémoire. */
function Photo({ id, type }: { id: number; type: TypePhotoKyc }) {
  const photo = usePhotoKyc(id, type);
  const [agrandie, setAgrandie] = useState(false);

  return (
    <figure className="photo-kyc">
      {photo.isError ? (
        <Erreur erreur={photo.error} surReessayer={() => void photo.refetch()} />
      ) : photo.data ? (
        <button
          type="button"
          className="photo-kyc-bouton"
          onClick={() => setAgrandie(true)}
          aria-label={`Agrandir : ${PHOTOS_KYC[type]}`}
        >
          <img src={photo.data} alt={PHOTOS_KYC[type]} />
          <ZoomIn size={18} aria-hidden className="photo-kyc-loupe" />
        </button>
      ) : (
        <Squelette lignes={3} />
      )}
      <figcaption>{PHOTOS_KYC[type]}</figcaption>
      {agrandie && photo.data && (
        <Fenetre titre={PHOTOS_KYC[type]} surFermer={() => setAgrandie(false)}>
          <img className="photo-kyc-grande" src={photo.data} alt={PHOTOS_KYC[type]} />
        </Fenetre>
      )}
    </figure>
  );
}

function Historique({
  historique,
  pays,
}: {
  historique: DetailDossierKyc["historique"];
  pays?: Pays;
}) {
  return (
    <Carte titre="Dossiers précédents">
      <ol className="journal">
        {historique.map((h) => (
          <li key={h.id}>
            <div>
              <Link to={`/verifications/${h.id}`}>Dossier n° {h.id}</Link>{" "}
              <PastilleKyc statut={h.statut} />
            </div>
            <span className="texte-doux">
              Envoyé le {formaterDateHeure(h.soumisLe, pays?.fuseau)}
              {h.motifRefus && ` · Motif : ${h.motifRefus}`}
            </span>
          </li>
        ))}
      </ol>
    </Carte>
  );
}

interface PropsDecision {
  id: number;
  nom: string;
  surFermer: () => void;
}

function Valider({ id, nom, surFermer }: PropsDecision) {
  const action = useValiderKyc(id);
  return (
    <Confirmation
      titre="Valider l'identité"
      texteAction="Valider"
      enCours={action.isPending}
      erreur={action.error}
      surConfirmer={() => action.mutate(undefined, { onSuccess: surFermer })}
      surFermer={surFermer}
    >
      <p>
        Les retraits de <strong>{nom}</strong> ne seront plus plafonnés. Validez seulement si les
        photos et les informations correspondent.
      </p>
    </Confirmation>
  );
}

function Refuser({ id, nom, surFermer }: PropsDecision) {
  const action = useRefuserKyc(id);
  const [motif, setMotif] = useState("");
  const motifValide = motif.trim().length >= MOTIF_MIN;
  return (
    <Confirmation
      titre="Refuser le dossier"
      texteAction="Refuser"
      danger
      bloquee={!motifValide}
      enCours={action.isPending}
      erreur={action.error}
      surConfirmer={() => action.mutate(motif.trim(), { onSuccess: surFermer })}
      surFermer={surFermer}
    >
      <p>
        <strong>{nom}</strong> pourra envoyer un nouveau dossier. Ses retraits restent plafonnés
        d'ici là.
      </p>
      <label htmlFor="motif-kyc">Motif (montré au membre)</label>
      <textarea
        id="motif-kyc"
        rows={3}
        minLength={MOTIF_MIN}
        maxLength={MOTIF_MAX}
        placeholder="Ex. : la photo du recto est floue."
        value={motif}
        onChange={(e) => setMotif(e.target.value)}
      />
    </Confirmation>
  );
}
