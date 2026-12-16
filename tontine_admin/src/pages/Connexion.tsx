import { useMutation, useQuery } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { requetePublique } from "../api/client";
import type { Pays } from "../api/types";
import { useAttenteLongue } from "../composants/Attente";
import { Bouton } from "../composants/Bouton";
import { Marque } from "../composants/Marque";
import { NOM_APP } from "../constants/libelles";
import { useSession } from "../session/contexte";

export function Connexion({ message }: { message?: string }) {
  const { connecter } = useSession();
  const pays = useQuery({
    queryKey: ["pays-publics"],
    queryFn: () => requetePublique<Pays[]>("/pays"),
    staleTime: Infinity,
  });
  const [codeChoisi, setCodeChoisi] = useState<string>();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const connexion = useMutation({ mutationFn: connecter });
  const longue = useAttenteLongue(connexion.isPending);

  useEffect(() => {
    document.title = `Connexion · ${NOM_APP}`;
  }, []);

  const liste = pays.data ?? [];
  const codePays = codeChoisi ?? liste[0]?.code;

  const envoyer = (e: FormEvent) => {
    e.preventDefault();
    connexion.mutate({ phone: phone.replace(/\D/g, ""), password, codePays });
  };

  return (
    <main className="connexion">
      <div className="connexion-carte">
        <Marque />
        <h1>Connexion</h1>
        <p className="texte-doux">Espace réservé aux administrateurs.</p>
        {message && !connexion.isError && (
          <p className="message message-info" role="status">
            {message}
          </p>
        )}
        <form onSubmit={envoyer}>
          <label htmlFor="phone">Numéro de téléphone</label>
          <div className="champ-telephone">
            {liste.length > 0 && (
              <select
                aria-label="Pays"
                value={codePays}
                onChange={(e) => setCodeChoisi(e.target.value)}
              >
                {liste.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.code} +{p.indicatif}
                  </option>
                ))}
              </select>
            )}
            <input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="username"
              required
              autoFocus
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <label htmlFor="password">Mot de passe</label>
          <div className="champ-secret">
            <input
              id="password"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="bouton-icone"
              onClick={() => setVisible(!visible)}
              aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            >
              {visible ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}
            </button>
          </div>
          {connexion.isError && (
            <p className="message message-erreur" role="alert">
              {connexion.error.message}
            </p>
          )}
          <Bouton type="submit" variante="principal" enCours={connexion.isPending}>
            Se connecter
          </Bouton>
          {longue && (
            <p className="texte-doux" role="status">
              Le serveur se réveille, cela peut prendre une minute…
            </p>
          )}
        </form>
      </div>
    </main>
  );
}
