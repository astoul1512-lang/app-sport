import type { Volume } from "../domain/types";
import { useCover } from "../lib/pageCache";

/** Avancement : bleu en cours, vert une fois terminé. */
export function Tone({ value, label }: { value: number; label: string }) {
  return (
    <div
      className={value >= 1 ? "tone done" : "tone"}
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: `${value * 100}%` }} />
    </div>
  );
}

export function Cover({ volume, title }: { volume: Volume | undefined; title: string }) {
  const url = useCover(volume);
  return (
    <div className="cover">
      {url ? (
        <img src={url} alt="" draggable={false} />
      ) : (
        <span className="cover-title">{title}</span>
      )}
    </div>
  );
}

export function Segmented<T extends string>(props: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="field">
      <legend>{props.label}</legend>
      <div className="segmented">
        {props.options.map(([value, text]) => (
          <label key={value}>
            <input
              type="radio"
              name={props.label}
              checked={props.value === value}
              onChange={() => props.onChange(value)}
            />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Toggle(props: {
  label: string;
  hint?: string | undefined;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="toggle">
      <span>
        {props.label}
        {props.hint && <small>{props.hint}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={props.value}
        onChange={(e) => props.onChange(e.target.checked)}
      />
    </label>
  );
}

export function Range(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="range">
      <span>
        {props.label}
        <output>
          {props.value}
          {props.unit}
        </output>
      </span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
      />
    </label>
  );
}
