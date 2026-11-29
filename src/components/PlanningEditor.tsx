// Planning par jour (docs/SPEC-AJUSTEMENTS-1.md §3) : pour chaque jour coché,
// le type de séance (maison, course, au choix) et la durée.

import { PLANNING_MINUTES, type DaySlot, type SessionType } from "../domain/planning";
import { fr } from "../i18n/fr";

const TYPES: SessionType[] = ["strength", "run", "any"];
const DEFAULT_SLOT: Omit<DaySlot, "day"> = { type: "any", minutes: 30 };

export function PlanningEditor({
  slots,
  onChange,
}: {
  slots: DaySlot[];
  onChange: (slots: DaySlot[]) => void;
}) {
  function toggleDay(day: number) {
    const existing = slots.find((s) => s.day === day);
    onChange(
      existing
        ? slots.filter((s) => s.day !== day)
        : [...slots, { day, ...DEFAULT_SLOT }].sort((a, b) => a.day - b.day),
    );
  }

  function update(day: number, patch: Partial<DaySlot>) {
    onChange(slots.map((s) => (s.day === day ? { ...s, ...patch } : s)));
  }

  return (
    <div className="planning">
      <fieldset className="champ champ--fieldset">
        <legend className="champ__label">{fr.onboarding.etape4.jours}</legend>
        <div className="chips">
          {fr.onboarding.etape4.joursListe.map((jour, index) => {
            const day = index + 1;
            const checked = slots.some((s) => s.day === day);
            return (
              <button
                key={jour}
                type="button"
                className={`chip${checked ? " chip--actif" : ""}`}
                aria-pressed={checked}
                onClick={() => toggleDay(day)}
              >
                {jour}
              </button>
            );
          })}
        </div>
      </fieldset>

      {slots.map((slot) => (
        <fieldset key={slot.day} className="champ champ--fieldset planning__jour">
          <legend className="champ__label">{fr.onboarding.etape4.joursListe[slot.day - 1]}</legend>
          <div
            className="chips"
            role="radiogroup"
            aria-label={`${fr.onboarding.etape4.joursListe[slot.day - 1]} : type de séance`}
          >
            {TYPES.map((type) => (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={slot.type === type}
                className={`chip${slot.type === type ? " chip--actif" : ""}`}
                onClick={() => update(slot.day, { type })}
              >
                {fr.planning.types[type]}
              </button>
            ))}
          </div>
          <div
            className="chips"
            role="radiogroup"
            aria-label={`${fr.onboarding.etape4.joursListe[slot.day - 1]} : ${fr.planning.duree}`}
          >
            {PLANNING_MINUTES.map((minutes) => (
              <button
                key={minutes}
                type="button"
                role="radio"
                aria-checked={slot.minutes === minutes}
                className={`chip${slot.minutes === minutes ? " chip--actif" : ""}`}
                onClick={() => update(slot.day, { minutes })}
              >
                {minutes} min
              </button>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
