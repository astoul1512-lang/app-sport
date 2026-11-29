// Silhouette paramétrique (docs/SPEC-AJUSTEMENTS-1.md §2) : une seule forme
// SVG dont les épaisseurs varient avec les curseurs gras (0-4) et muscle (0-4),
// adaptée au sexe, de face, sans visage. 25 variantes par sexe sans aucune image.

type Sex = "male" | "female";

export type SilhouetteProps = {
  sex: Sex;
  fat: number; // 0 très faible … 4 très élevée
  muscle: number; // 0 très peu … 4 très développé
};

// Interpole une mesure entre son minimum (niveau 0) et son maximum (niveau 4).
function size(level: number, min: number, max: number): number {
  const clamped = Math.min(4, Math.max(0, level));
  return min + (clamped / 4) * (max - min);
}

type Measures = {
  neck: number;
  shoulder: number;
  chest: number;
  waist: number;
  belly: number;
  hip: number;
  armUpper: number;
  armLower: number;
  thigh: number;
  calf: number;
  definition: number; // opacité des contours musculaires
};

function measures(sex: Sex, fat: number, muscle: number): Measures {
  const female = sex === "female";
  const shoulder = female
    ? size(muscle, 15, 21) + size(fat, 0, 3)
    : size(muscle, 17, 27) + size(fat, 0, 3);
  return {
    neck: size(muscle, 4, 6) + size(fat, 0, 1.5),
    shoulder,
    chest: shoulder * (female ? 0.88 : 0.94),
    waist: (female ? size(fat, 8, 23) : size(fat, 10, 25)) + size(muscle, 1, 4),
    belly: size(fat, 0, 7),
    hip: female ? size(fat, 14, 27) + size(muscle, 0, 2) : size(fat, 11, 23) + size(muscle, 1, 3),
    armUpper: (female ? size(muscle, 3.2, 6.5) : size(muscle, 3.8, 8)) + size(fat, 0, 1.5),
    armLower: (female ? size(muscle, 2.4, 4.5) : size(muscle, 2.8, 5.5)) + size(fat, 0, 1),
    thigh: (female ? size(muscle, 7, 12) : size(muscle, 7, 13)) + size(fat, 0, 4),
    calf: size(muscle, 4, 7) + size(fat, 0, 1.5),
    definition: Math.max(0, Math.min(0.85, muscle * 0.22 - fat * 0.12)),
  };
}

// Membre effilé : trapèze arrondi entre deux points, rayons de départ et d'arrivée.
function limb(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const f = (n: number) => n.toFixed(1);
  return [
    `M ${f(x1 + px * r1)} ${f(y1 + py * r1)}`,
    `L ${f(x2 + px * r2)} ${f(y2 + py * r2)}`,
    `A ${f(r2)} ${f(r2)} 0 0 1 ${f(x2 - px * r2)} ${f(y2 - py * r2)}`,
    `L ${f(x1 - px * r1)} ${f(y1 - py * r1)}`,
    `A ${f(r1)} ${f(r1)} 0 0 1 ${f(x1 + px * r1)} ${f(y1 + py * r1)}`,
    "Z",
  ].join(" ");
}

// Tronc fermé, symétrique autour de x = 60 : cou, épaules, taille, ventre, hanches.
function torso(m: Measures): string {
  const C = 60;
  const f = (n: number) => n.toFixed(1);
  const shoulderY = 44;
  const chestY = 62;
  const waistY = 88;
  const bellyY = 100;
  const hipY = 114;
  const crotchY = 128;
  const waistHalf = m.waist;
  const bellyHalf = m.waist + m.belly;
  return [
    `M ${f(C - m.neck)} 30`,
    `L ${f(C - m.neck - 1)} 38`,
    `Q ${f(C - m.shoulder * 0.75)} 39 ${f(C - m.shoulder)} ${f(shoulderY + 3)}`,
    `C ${f(C - m.shoulder)} ${f(chestY - 6)} ${f(C - m.chest)} ${f(chestY - 2)} ${f(C - m.chest)} ${f(chestY)}`,
    `C ${f(C - m.chest)} ${f(chestY + 10)} ${f(C - waistHalf)} ${f(waistY - 8)} ${f(C - waistHalf)} ${f(waistY)}`,
    `C ${f(C - waistHalf)} ${f(waistY + 4)} ${f(C - bellyHalf)} ${f(bellyY - 4)} ${f(C - bellyHalf)} ${f(bellyY)}`,
    `C ${f(C - bellyHalf)} ${f(bellyY + 5)} ${f(C - m.hip)} ${f(hipY - 5)} ${f(C - m.hip)} ${f(hipY)}`,
    `Q ${f(C - m.hip * 0.7)} ${f(crotchY)} ${f(C)} ${f(crotchY)}`,
    `Q ${f(C + m.hip * 0.7)} ${f(crotchY)} ${f(C + m.hip)} ${f(hipY)}`,
    `C ${f(C + m.hip)} ${f(hipY - 5)} ${f(C + bellyHalf)} ${f(bellyY + 5)} ${f(C + bellyHalf)} ${f(bellyY)}`,
    `C ${f(C + bellyHalf)} ${f(bellyY - 4)} ${f(C + waistHalf)} ${f(waistY + 4)} ${f(C + waistHalf)} ${f(waistY)}`,
    `C ${f(C + waistHalf)} ${f(waistY - 8)} ${f(C + m.chest)} ${f(chestY + 10)} ${f(C + m.chest)} ${f(chestY)}`,
    `C ${f(C + m.chest)} ${f(chestY - 2)} ${f(C + m.shoulder)} ${f(chestY - 6)} ${f(C + m.shoulder)} ${f(shoulderY + 3)}`,
    `Q ${f(C + m.shoulder * 0.75)} 39 ${f(C + m.neck + 1)} 38`,
    `L ${f(C + m.neck)} 30`,
    "Z",
  ].join(" ");
}

// Groupe réutilisable (silhouette seule) : BodySilhouette l'emballe dans un <svg>,
// BodyMap le réutilise comme fond sous les zones touchables.
export function SilhouetteShape({ sex, fat, muscle }: SilhouetteProps) {
  const m = measures(sex, fat, muscle);
  const C = 60;
  const shoulderJointX = m.shoulder - m.armUpper * 0.3;
  const elbowX = m.shoulder + 3 + fat * 0.4;
  const wristX = m.shoulder + 5 + fat * 0.6;
  const kneeX = m.hip * 0.55;
  const ankleX = m.hip * 0.45;
  const female = sex === "female";

  const defLines: string[] = [];
  // Pectoraux / poitrine, abdos : visibles quand le muscle domine le gras.
  if (female) {
    defLines.push(`M ${C - m.chest * 0.7} 64 Q ${C - m.chest * 0.25} 70 ${C - 2} 64`);
    defLines.push(`M ${C + m.chest * 0.7} 64 Q ${C + m.chest * 0.25} 70 ${C + 2} 64`);
  } else {
    defLines.push(`M ${C - m.chest * 0.75} 62 Q ${C - m.chest * 0.3} 67 ${C - 1.5} 63`);
    defLines.push(`M ${C + m.chest * 0.75} 62 Q ${C + m.chest * 0.3} 67 ${C + 1.5} 63`);
  }
  defLines.push(`M ${C} 66 L ${C} 106`);
  defLines.push(`M ${C - m.waist * 0.55} 78 L ${C + m.waist * 0.55} 78`);
  defLines.push(`M ${C - m.waist * 0.55} 88 L ${C + m.waist * 0.55} 88`);
  defLines.push(`M ${C - m.waist * 0.5} 98 L ${C + m.waist * 0.5} 98`);
  // Épaules (deltoïdes) et cuisses (quadriceps).
  defLines.push(`M ${C - m.shoulder + 2} 50 Q ${C - m.shoulder * 0.7} 54 ${C - m.chest * 0.85} 58`);
  defLines.push(`M ${C + m.shoulder - 2} 50 Q ${C + m.shoulder * 0.7} 54 ${C + m.chest * 0.85} 58`);
  defLines.push(`M ${C - kneeX - 3} 140 Q ${C - kneeX - 1} 152 ${C - kneeX - 2} 164`);
  defLines.push(`M ${C + kneeX + 3} 140 Q ${C + kneeX + 1} 152 ${C + kneeX + 2} 164`);

  return (
    <g className="silhouette">
      {female && (
        <path
          className="silhouette__corps"
          d={`M ${C - 13} 14 Q ${C} 2 ${C + 13} 14 Q ${C + 16} 28 ${C + 12} 40 L ${C - 12} 40 Q ${C - 16} 28 ${C - 13} 14 Z`}
        />
      )}
      <circle className="silhouette__corps" cx={C} cy={19} r={12} />
      <path className="silhouette__corps" d={torso(m)} />
      {/* Bras : épaule → coude → poignet, mains en cercles. */}
      <path
        className="silhouette__corps"
        d={limb(C - shoulderJointX, 48, m.armUpper, C - elbowX, 84, m.armLower + 0.8)}
      />
      <path
        className="silhouette__corps"
        d={limb(C - elbowX, 84, m.armLower + 0.8, C - wristX, 116, m.armLower * 0.75)}
      />
      <path
        className="silhouette__corps"
        d={limb(C + shoulderJointX, 48, m.armUpper, C + elbowX, 84, m.armLower + 0.8)}
      />
      <path
        className="silhouette__corps"
        d={limb(C + elbowX, 84, m.armLower + 0.8, C + wristX, 116, m.armLower * 0.75)}
      />
      <circle
        className="silhouette__corps"
        cx={C - wristX - 0.5}
        cy={121}
        r={m.armLower * 0.9 + 1}
      />
      <circle
        className="silhouette__corps"
        cx={C + wristX + 0.5}
        cy={121}
        r={m.armLower * 0.9 + 1}
      />
      {/* Jambes : hanche → genou → cheville, pieds. */}
      <path
        className="silhouette__corps"
        d={limb(C - m.hip * 0.55, 118, m.thigh, C - kneeX, 170, m.calf + 1)}
      />
      <path
        className="silhouette__corps"
        d={limb(C - kneeX, 170, m.calf + 1, C - ankleX, 216, m.calf * 0.55)}
      />
      <path
        className="silhouette__corps"
        d={limb(C + m.hip * 0.55, 118, m.thigh, C + kneeX, 170, m.calf + 1)}
      />
      <path
        className="silhouette__corps"
        d={limb(C + kneeX, 170, m.calf + 1, C + ankleX, 216, m.calf * 0.55)}
      />
      <ellipse
        className="silhouette__corps"
        cx={C - ankleX - 2.5}
        cy={219}
        rx={m.calf * 0.55 + 3}
        ry={3.4}
      />
      <ellipse
        className="silhouette__corps"
        cx={C + ankleX + 2.5}
        cy={219}
        rx={m.calf * 0.55 + 3}
        ry={3.4}
      />
      {/* Contours musculaires : s'affirment avec le muscle, s'estompent avec le gras. */}
      <g className="silhouette__definition" style={{ opacity: m.definition }}>
        {defLines.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </g>
  );
}

export function BodySilhouette({
  sex,
  fat,
  muscle,
  label,
  width = 120,
}: SilhouetteProps & { label?: string; width?: number }) {
  return (
    <svg
      viewBox="0 0 120 240"
      width={width}
      height={width * 2}
      role="img"
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <SilhouetteShape sex={sex} fat={fat} muscle={muscle} />
    </svg>
  );
}
