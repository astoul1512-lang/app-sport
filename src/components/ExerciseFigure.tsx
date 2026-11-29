// Silhouette animée d'un exercice : deux poses en traits qui alternent en
// fondu (SPEC.md : « SVG en traits, sans visage »). Chaque groupe de
// progression partage sa figure (pompes inclinées/standard/déclinées…).

import { exerciseById } from "../domain/catalog";

type Pose = { head: [number, number]; lines: string[] };

// Coordonnées dans un viewBox 0 0 120 80, sol vers y = 70.
const SOL = "M8 72 L112 72";

const FIGURES: Record<string, [Pose, Pose]> = {
  pompes: [
    { head: [16, 36], lines: ["M22 40 L94 56", "M32 44 L32 68", "M94 56 L100 66", SOL] },
    { head: [14, 50], lines: ["M20 54 L94 60", "M28 56 L20 62 L30 68", "M94 60 L100 68", SOL] },
  ],
  "pompes-piquees": [
    { head: [32, 56], lines: ["M26 66 L60 24 L96 66", "M26 66 L32 60", SOL] },
    { head: [28, 62], lines: ["M22 70 L60 34 L96 66", "M22 70 L30 62", SOL] },
  ],
  rowing: [
    { head: [26, 50], lines: ["M18 34 L102 34", "M32 54 L94 66", "M36 52 L34 36", SOL] },
    { head: [26, 42], lines: ["M18 34 L102 34", "M32 46 L94 64", "M36 44 L34 36", SOL] },
  ],
  squats: [
    {
      head: [60, 14],
      lines: [
        "M60 20 L60 44",
        "M60 44 L54 68",
        "M60 44 L66 68",
        "M60 26 L48 36",
        "M60 26 L72 36",
        SOL,
      ],
    },
    {
      head: [60, 28],
      lines: [
        "M60 34 L58 48",
        "M58 48 L48 58 L50 68",
        "M58 48 L68 58 L66 68",
        "M60 38 L76 34",
        "M60 38 L74 42",
        SOL,
      ],
    },
  ],
  fentes: [
    {
      head: [60, 14],
      lines: [
        "M60 20 L60 44",
        "M60 44 L54 68",
        "M60 44 L66 68",
        "M60 26 L48 36",
        "M60 26 L72 36",
        SOL,
      ],
    },
    {
      head: [58, 22],
      lines: [
        "M58 28 L58 46",
        "M58 46 L72 56 L72 68",
        "M58 46 L44 60 L38 68",
        "M58 32 L70 40",
        SOL,
      ],
    },
  ],
  pont: [
    { head: [14, 60], lines: ["M20 63 L64 64", "M64 64 L78 50 L90 68", SOL] },
    { head: [14, 60], lines: ["M20 63 L60 46", "M60 46 L78 46 L90 68", SOL] },
  ],
  planche: [
    { head: [18, 42], lines: ["M24 46 L94 58", "M30 48 L30 64 L42 64", "M94 58 L100 68", SOL] },
    { head: [18, 44], lines: ["M24 48 L94 59", "M30 50 L30 64 L42 64", "M94 59 L100 68", SOL] },
  ],
  "gainage-lateral": [
    { head: [24, 32], lines: ["M30 38 L94 60", "M34 42 L28 62", "M60 48 L66 36", SOL] },
    { head: [24, 34], lines: ["M30 40 L94 60", "M34 44 L28 62", "M60 50 L66 38", SOL] },
  ],
  "cardio-sauts": [
    {
      head: [60, 16],
      lines: [
        "M60 22 L60 46",
        "M60 46 L54 68",
        "M60 46 L66 68",
        "M60 26 L48 42",
        "M60 26 L72 42",
        SOL,
      ],
    },
    {
      head: [60, 12],
      lines: [
        "M60 18 L60 44",
        "M60 44 L46 68",
        "M60 44 L74 68",
        "M60 24 L44 8",
        "M60 24 L76 8",
        SOL,
      ],
    },
  ],
  "cardio-sol": [
    {
      head: [20, 40],
      lines: ["M26 44 L90 58", "M30 46 L30 64", "M90 58 L100 68", "M90 58 L72 50 L74 62", SOL],
    },
    {
      head: [20, 40],
      lines: ["M26 44 L90 58", "M30 46 L30 64", "M90 58 L100 66", "M90 58 L70 52 L68 64", SOL],
    },
  ],
  defaut: [
    {
      head: [60, 14],
      lines: [
        "M60 20 L60 46",
        "M60 46 L52 68",
        "M60 46 L68 68",
        "M60 26 L46 38",
        "M60 26 L74 38",
        SOL,
      ],
    },
    {
      head: [60, 16],
      lines: [
        "M60 22 L60 46",
        "M60 46 L52 68",
        "M60 46 L68 68",
        "M60 28 L46 20",
        "M60 28 L74 20",
        SOL,
      ],
    },
  ],
};

function PoseGroup({ pose, className }: { pose: Pose; className: string }) {
  return (
    <g className={className}>
      <circle cx={pose.head[0]} cy={pose.head[1]} r={6} />
      {pose.lines.map((d) => (
        <path key={d} d={d} />
      ))}
    </g>
  );
}

export function ExerciseFigure({
  exerciseId,
  label,
}: {
  exerciseId: string;
  label?: string | undefined;
}) {
  const group = exerciseById(exerciseId)?.group ?? "defaut";
  const [poseA, poseB] = FIGURES[group] ?? FIGURES.defaut ?? [];
  if (!poseA || !poseB) return null;
  return (
    <svg
      className="figure-exo"
      viewBox="0 0 120 80"
      role="img"
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <PoseGroup pose={poseA} className="figure-exo__pose figure-exo__pose--a" />
      <PoseGroup pose={poseB} className="figure-exo__pose figure-exo__pose--b" />
    </svg>
  );
}
