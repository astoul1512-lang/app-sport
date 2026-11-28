export type PasswordError = "too-short" | "needs-letter" | "needs-digit";

export type ValidationResult<E extends string> = {
  valid: boolean;
  errors: E[];
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@.]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export function validatePassword(password: string): ValidationResult<PasswordError> {
  const errors: PasswordError[] = [];
  if (password.length < 8) errors.push("too-short");
  if (!/\p{L}/u.test(password)) errors.push("needs-letter");
  if (!/\d/.test(password)) errors.push("needs-digit");
  return { valid: errors.length === 0, errors };
}

export type ProfileBasicsError =
  "display-name-required" | "birth-year-range" | "height-range" | "weight-range" | "waist-range";

export type ProfileBasics = {
  displayName: string;
  sex: "male" | "female";
  birthYear: number;
  heightCm: number;
  weightKg: number;
  waistCm: number;
};

// Bornes alignées sur les contraintes SQL de supabase/migrations/0001_init.sql.
const BOUNDS = {
  birthYear: [1920, 2020],
  heightCm: [100, 250],
  weightKg: [30, 300],
  waistCm: [40, 200],
} as const;

function inRange(value: number, [min, max]: readonly [number, number]): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

export function validateProfileBasics(
  profile: ProfileBasics,
): ValidationResult<ProfileBasicsError> {
  const errors: ProfileBasicsError[] = [];
  if (profile.displayName.trim() === "") errors.push("display-name-required");
  if (!inRange(profile.birthYear, BOUNDS.birthYear)) errors.push("birth-year-range");
  if (!inRange(profile.heightCm, BOUNDS.heightCm)) errors.push("height-range");
  if (!inRange(profile.weightKg, BOUNDS.weightKg)) errors.push("weight-range");
  if (!inRange(profile.waistCm, BOUNDS.waistCm)) errors.push("waist-range");
  return { valid: errors.length === 0, errors };
}
