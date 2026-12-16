import { NOM_APP } from "../constants/libelles";

export function Marque() {
  return (
    <span className="marque">
      <img src="/icone.svg" alt="" width={34} height={34} />
      <span>
        <strong>{NOM_APP}</strong>
        <small>Administration</small>
      </span>
    </span>
  );
}
