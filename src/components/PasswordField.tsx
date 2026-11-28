import { useId, useState } from "react";
import { fr } from "../i18n/fr";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "new-password" | "current-password";
  hint?: string | undefined;
  error?: string | undefined;
};

export function PasswordField({ label, value, onChange, autoComplete, hint, error }: Props) {
  const id = useId();
  const hintId = useId();
  const [visible, setVisible] = useState(false);

  return (
    <div className="champ">
      <label className="champ__label" htmlFor={id}>
        {label}
      </label>
      <div className="champ__mdp">
        <input
          id={id}
          className="champ__input"
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          aria-describedby={hint ? hintId : undefined}
          aria-invalid={error ? true : undefined}
        />
        <button
          type="button"
          className="champ__oeil"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? fr.champs.masquerMotDePasse : fr.champs.afficherMotDePasse}
          aria-pressed={visible}
        >
          <EyeIcon barre={visible} />
        </button>
      </div>
      {hint && !error && (
        <p className="champ__aide" id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className="champ__erreur" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function EyeIcon({ barre }: { barre: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
      <circle cx="12" cy="12" r="3" />
      {barre && <line x1="4" y1="20" x2="20" y2="4" />}
    </svg>
  );
}
